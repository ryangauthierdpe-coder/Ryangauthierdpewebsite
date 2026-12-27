import type { Context, Hono } from 'npm:hono';
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as kv from './kv_store.tsx';
import { CalendarTitleError, inspectLinkedEvent, stableCalendarId, synchronizeCalendar, updateLinkedCalendarTitle } from './appointment-calendar.ts';
import { calendarIssue, calendarReviewSignature } from './calendar-review.ts';
import { ADMIN_OFFICE, AWAITING_RESCHEDULE, boundedText, EMAIL_SKIPPED, GON_NAME, latestNotificationRevision, locationReady, parseEasternDeadline, postponedCalendarRemoval, postponementReasons, PROPOSAL_VALIDITY_MS, serviceFeeCents, serviceLabel, usesAdministrativeLocation as adminService, WST_NAME, WST_TERMINAL, ZOOM_LOCATION, type ApprovedLocation, type Communication, type GonMeeting, type MessageType, type Postponement, type ProposalTerms, type ProposalView } from './appointment-policy.ts';
import { fallbackEnvelope, mailbox, mailTerms, renderAppointmentMail, renderScenarioDigest, renderWebsiteMessage, requestPreference, sendEnvelope } from './appointment-mail.ts';
import { resolvePracticalRating } from './applicant-resources.ts';
import { busyForDay, confirmationProblem } from './live-availability.ts';
import { bookingRange, easternDate, FOLLOW_UP_TIME, getService, isAdministrative, isDate, MAX_BOOKING_WINDOW, overlaps } from './scheduling.ts';
import { activeNotice, getOperationsSettings, SETTINGS_KEY } from './operations-settings.ts';
import { bookingPage, moveBooking } from './booking-storage.ts';
import { addCivilDays, dayPolicy, examinerDay, manualDateHasCapacity, policyAllowsAppointment, publicDateInWindow, publicDay, validatePolicy, type AvailabilityPolicy, type PublishedDay } from './availability-policy.ts';
import { getAvailabilityPolicy, saveAvailabilityPolicy } from './availability-storage.ts';
import { parseScenario, ScenarioValidationError, scenarioBasis, scenarioDigestReason, scenarioMessages, scenarioTask, type ScenarioDraft, type ScenarioPresets } from './scenario-policy.ts';

const timestamp = () => new Date().toISOString();
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const validId = /^booking_[a-zA-Z0-9_-]{4,100}$/;
const tokenPattern = /^[a-f0-9]{64}$/;
const availabilityLease = 'booking_availability_policy';
const trim = boundedText;
const legacyLocation = (b: any) => !b.approvedLocation && !b.requestedLocationChoice && !b.requestedAppointmentMode;
const publicOrigin = () => {
  const configured = Deno.env.get('BOOKING_SITE_ORIGIN');
  if (!configured) return 'https://dperyan.com';
  const url = new URL(configured);
  if (url.protocol !== 'https:' || url.origin !== configured) throw new Error('Invalid booking site origin');
  return url.origin;
};
const digest = async (input: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))), byte => byte.toString(16).padStart(2, '0')).join('');
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');

class Problem extends Error {
  constructor(message: string, readonly status: 400 | 404 | 409 | 410 | 503 = 400) { super(message); }
}
function scenarioInput(value: unknown, complete = false): ScenarioDraft {
  try { return parseScenario(value, complete); }
  catch (error) { throw new Problem(error instanceof ScenarioValidationError || error instanceof Error ? error.message : 'Check the scenario details.'); }
}
function guarded(run: (c: Context) => Promise<Response>) {
  return async (c: Context) => {
    c.header('Cache-Control', 'private, no-store');
    c.header('X-Robots-Tag', 'noindex, nofollow');
    try { return await run(c); }
    catch (e) {
      if (e instanceof Problem) return c.json({ error: e.message }, e.status);
      if (String(e).includes('DPE_BOOKING_OVERLAP')) return c.json({ error: 'Another booking has already been confirmed for that time.' }, 409);
      if (String(e).includes('DPE_BOOKING_INVALID_TIME')) return c.json({ error: 'Enter an explicit start and end time.' }, 400);
      return c.json({ error: 'The booking operation could not be verified. Refresh the record before retrying.' }, 503);
    }
  };
}
async function body(c: Context, optional = false, maxLength = 16000) {
  const raw = await c.req.text();
  if (optional && !raw) return {};
  if (raw.length > maxLength) throw new Problem('Request is too long.');
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed as Record<string, any>;
  } catch { throw new Problem('Enter valid booking details.'); }
}
async function lease<T>(id: string, run: () => Promise<T>) {
  if (!validId.test(id)) throw new Problem('Booking not found.', 404);
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Problem('Booking storage is not configured.', 503);
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const owner = crypto.randomUUID();
  const args = { p_booking: id, p_owner: owner };
  const { data, error } = await client.rpc('dpe_booking_lease', { ...args, p_release: false });
  if (error) {
    const unchanged = 'This attempt did not change the booking, send email, or update Google Calendar.';
    if (['PGRST202', '42883'].includes(error.code)) {
      throw new Problem(`The booking lock is not available in Supabase. Ask the site operator to verify the booking-lock migration and API schema cache. ${unchanged}`, 503);
    }
    if (error.code === '42501') {
      throw new Problem(`The booking service cannot access its Supabase lock. Ask the site operator to verify service-role permissions. ${unchanged}`, 503);
    }
    throw new Problem(`The booking service could not verify its lock. Refresh the dashboard before retrying. ${unchanged}`, 503);
  }
  if (!data) throw new Problem('Another action is in progress for this booking. Refresh before retrying.', 409);
  try { return await run(); }
  finally { await client.rpc('dpe_booking_lease', { ...args, p_release: true }).then(() => {}, () => {}); }
}

type StoredProposal = ProposalView & { tokenHash: string; serviceType: string; recipient: string; applied?: boolean; customDeadline?: boolean;
  correction?: { from: string; originalTestDate?: string; retestCertificationType?: string; portionsRemaining?: string } };
async function getBooking(id: string, allowTrash = false) {
  const active = await kv.get(id);
  const deleted = !active && allowTrash ? await kv.get(`deleted_${id}`) : null;
  const booking = active || deleted;
  if (!booking) throw new Problem('Booking not found.', 404);
  return { booking: { ...booking, bookingId: id, ...(!active && !booking.deletedAt && { deletedAt: 'legacy-trash' }) }, key: active ? id : `deleted_${id}` };
}
function logHistory(b: any, action: string, details: string) {
  b.history = [...(b.history || []), { timestamp: timestamp(), action, details }];
}
const versionOf = (b: any) => b.recordVersion ?? `legacy:${b.updatedAt ?? b.createdAt ?? ''}:${b.revision ?? 0}`;
function checkVersion(b: any, expected: unknown) {
  if (expected !== undefined && expected !== versionOf(b)) {
    throw new Problem('This booking changed after you opened it. Review the latest record before saving again.', 409);
  }
}
async function persist(key: string, b: any) {
  b.recordVersion = crypto.randomUUID();
  await kv.set(key, b);
}
function safeBooking(b: any) {
  const summarize = (proposal: StoredProposal) => {
    const { tokenHash: _secret, recipient: _recipient, serviceType, correction, ...view } = proposal;
    return { ...view, ...(correction && { correctedService: serviceLabel(serviceType) }) };
  };
  const { proposal, proposalHistory, ...rest } = b;
  return { ...rest, recordVersion: versionOf(b), ...(proposal && { proposal: summarize(proposal) }), ...(proposalHistory && { proposalHistory: proposalHistory.map(summarize) }) };
}
function lastMessage(b: any, type: MessageType): Communication | undefined {
  return b.communications?.findLast((entry: Communication) => entry.type === type);
}
function notificationRequested(input: Record<string, any>) {
  if (input.sendEmail !== undefined && typeof input.sendEmail !== 'boolean') throw new Problem('Choose whether to notify the applicant.');
  return input.sendEmail !== false;
}
function recordSkippedEmail(b: any, type: MessageType, revision: string): Communication {
  const entry: Communication = { id: `${b.bookingId}/${type}/${revision}`, type, recipient: b.email, at: timestamp(), status: 'not-sent', reason: EMAIL_SKIPPED };
  (b.communications ??= []).push(entry);
  logHistory(b, 'Applicant Notification Skipped', 'The appointment was saved without emailing the applicant.');
  return entry;
}
async function dispatch(b: any, storageKey: string, type: MessageType, key: string, options: Parameters<typeof renderAppointmentMail>[2] = {}) {
  const entries: Communication[] = b.communications ??= [];
  const id = `${b.bookingId}/${type}/${key}`;
  const existing = entries.find(entry => entry.id === id);
  if (existing) return existing;
  const linkedOriginal = b.originalBookingId && validId.test(b.originalBookingId) && !resolvePracticalRating(b.retestCertificationType, b.retestCertType)
    ? await kv.get(b.originalBookingId).catch(() => undefined) : undefined;
  const mail = renderAppointmentMail(type, { ...b, linkedOriginalService: linkedOriginal?.serviceType }, options);
  const hold = ['confirmation', 'reschedule', 'reminder', 'zoom'].includes(type) && !locationReady(b);
  const entry: Communication = { id, type, recipient: mail.to[0], at: timestamp(), status: hold ? 'not-sent' : 'unverified' };
  if (type === 'scenario' && options.scenario) {
    entry.reason = 'Send claimed; provider outcome has not been verified.';
    entry.scenario = { basis: scenarioBasis(b), draft: options.scenario, subject: mail.subject, html: mail.html,
      from: mail.from, cc: mail.cc, replyTo: mail.reply_to };
  }
  if (hold) entry.reason = 'Verify the saved meeting location or format before notifying the applicant.';
  entries.push(entry);
  // Write the claim before making any provider call; never auto-repeat a claim
  // after a crash or lost response. Ryan can verify and intentionally resend.
  await persist(storageKey, b);
  if (hold) return entry;
  const result = mailbox(entry.recipient)
    ? await sendEnvelope(mail, id)
    : { ok: false as const, reason: 'The recipient address is not valid.', uncertain: false, domainRejected: false };
  if (result.ok) {
    entry.status = 'accepted';
    if (type === 'scenario') delete entry.reason;
    entry.providerId = result.id;
    if (type === 'receipt') logHistory(b, 'Auto-Reply Email Sent', 'Request acknowledgment accepted by email provider.');
  } else {
    entry.status = result.uncertain ? 'unverified' : 'failed';
    entry.reason = result.reason;
    if (result.domainRejected) {
      const fallback = fallbackEnvelope(mail, type, b.bookingId);
      if (fallback) {
        const attempt = await sendEnvelope(fallback, `${id}/fallback`);
        if (attempt.ok) {
          entry.fallbackToRyan = true;
          entry.status = type === 'request-alert' ? 'accepted' : 'fallback';
        }
      }
    }
  }
  await persist(storageKey, b);
  return entry;
}
function warning(entry?: Communication) {
  if (!entry || entry.status === 'accepted' || entry.status === 'external') return undefined;
  if (entry.status === 'not-sent' && entry.reason === EMAIL_SKIPPED) return undefined;
  return entry.fallbackToRyan ? 'The applicant email was rejected. The provider accepted a Ryan-only fallback notice.' : entry.reason || 'The applicant notification could not be verified.';
}
function result(c: Context, b: any, entry?: Communication) {
  return c.json({ success: true, booking: safeBooking(b), notification: entry, warning: warning(entry),
    calendarWarning: b.calendarSync?.status === 'failed' ? b.calendarSync.reason : undefined });
}
async function sync(b: any, key: string, remove: boolean) {
  if (remove && !b.calendarEventId && !b.calendarSync) return;
  if (!remove && !b.calendarEventId && locationReady(b)) b.calendarEventId = await stableCalendarId(b.bookingId, b.calendarGeneration);
  b.calendarSync = { status: 'failed', at: timestamp(), reason: 'Calendar change has not been verified. Retry synchronization.' };
  await persist(key, b);
  try { await synchronizeCalendar(b, remove); }
  catch { b.calendarSync.reason = postponedCalendarRemoval(b)
    ? 'The previous Calendar event could not be removed. The old slot is still held. Retry Calendar removal from this record.'
    : 'Google Calendar could not be synchronized. Retry from the booking record.'; }
  await persist(key, b);
}

function approvedLocation(input: any, gonMeeting?: GonMeeting): ApprovedLocation {
  const kind = input?.kind;
  if (!['WST', 'GON', 'other'].includes(kind)) throw new Problem('Select an examiner-approved practical test location.');
  if (kind === 'WST') return { kind, airport: WST_NAME, address: WST_TERMINAL, instructions: 'Meet in the Westerly State Airport terminal, not at Ryan’s office.' };
  if (kind === 'GON') {
    if (!gonMeeting || (!gonMeeting.address && !gonMeeting.instructions)) throw new Problem('Set the verified GON meeting location in Operational Settings before selecting GON.');
    const additionalInstructions = trim(input.additionalInstructions, 600);
    return { kind, airport: GON_NAME, address: gonMeeting.address, additionalInstructions,
      instructions: [gonMeeting.instructions, additionalInstructions].filter(Boolean).join('\n') };
  }
  const airport = trim(input.airport);
  const address = trim(input.address, 280);
  const instructions = trim(input.instructions, 1200);
  if (!airport || (!address && !instructions)) throw new Problem('Enter the airport and its meeting address or instructions.');
  if (kind === 'other' && /\b(?:K?WST|K?GON|Westerly State Airport|Groton[– -]+New London)\b/i.test(airport)) {
    throw new Problem('Use the Westerly or Groton option for this airport.');
  }
  return { kind, airport, address, instructions };
}
const approvedLabel = (location: ApprovedLocation) => location.kind === 'WST' ? WST_TERMINAL : [location.airport, location.address].filter(Boolean).join(', ');
const isFuture = (b: any) => Date.parse(bookingRange(b.selectedDate, b.selectedTime)?.start ?? '') > Date.now();
const canNotifyClosure = (b: any) => b.status === 'pending' ? isDate(b.selectedDate) && b.selectedDate >= easternDate() :
  b.status === AWAITING_RESCHEDULE || (b.status === 'confirmed' && isFuture(b));
const canReviewProposal = (b: any) => ['pending', 'confirmed', AWAITING_RESCHEDULE].includes(b?.status);
function requireUpcoming(b: any) {
  if (b.status !== 'confirmed' || !isFuture(b) || b.deletedAt) throw new Problem('This action is only available for confirmed, upcoming appointments.', 409);
}
function requiresProposal(b: any) { return b.approvedLocation?.kind === 'other' && !adminService(b.serviceType); }
function termsSignature(b: ProposalTerms) {
  return JSON.stringify([b.selectedDate, b.selectedTime, approvedLabel(b.approvedLocation), b.approvedLocation.instructions,
    serviceFeeCents(b.examFee), b.travelFeeCents]);
}
function matchingProposal(b: any, p: StoredProposal | undefined) {
  return Boolean(b.approvedLocation && p?.status === 'accepted' && p.serviceType === b.serviceType &&
    p.recipient === b.email && termsSignature(p) === termsSignature(b));
}
function archiveProposal(b: any, status: 'withdrawn' | 'superseded') {
  if (!b.proposal || ['withdrawn', 'superseded'].includes(b.proposal.status)) return;
  const old = b.proposal;
  b.proposalHistory = [...(b.proposalHistory || []), old];
  b.proposal = { ...old, status };
}
function applyFields(b: any, input: Record<string, any>, gonMeeting?: GonMeeting) {
  const next = { ...b };
  for (const key of ['name', 'phone', 'iacraFtn', 'aircraftMakeModel', 'notes', 'originalTestDate', 'portionsRemaining', 'retestCertificationType'] as const) {
    if (input[key] !== undefined) next[key] = trim(input[key], key === 'notes' ? 2000 : key === 'portionsRemaining' ? 600 : 180);
  }
  if (input.email !== undefined) {
    const email = mailbox(input.email);
    if (!email) throw new Problem('Enter a valid applicant email address.');
    next.email = email;
  }
  if (input.serviceType !== undefined && input.serviceType !== b.serviceType) {
    const service = getService(input.serviceType);
    if (!service || !['pending', 'confirmed', AWAITING_RESCHEDULE].includes(b.status) || (b.status === 'confirmed' && !isFuture(b))) {
      throw new Problem('Select a valid service for a pending, upcoming confirmed, or postponed appointment.');
    }
    next.serviceType = service.id;
    if (serviceFeeCents(input.examFee) === undefined) throw new Problem('Enter the booking-specific service fee, including $0 when applicable.');
    if (service.hours === undefined && (!isDate(next.originalTestDate) || next.originalTestDate > easternDate() ||
      !getService(next.retestCertificationType)?.hours || adminService(next.retestCertificationType) || !next.portionsRemaining)) {
      throw new Problem('Enter the original practical test date, certificate or rating, and portions remaining.');
    }
    if (!service.remote || next.appointmentMode === 'remote') next.rtEligibilityVerified = false;
    if (adminService(b.serviceType) && !adminService(service.id)) {
      delete next.location; delete next.approvedLocation; delete next.verifiedLegacyLocation;
    }
  }
  if (input.selectedDate !== undefined) {
    if (!isDate(input.selectedDate)) throw new Problem('Enter a valid appointment date.');
    next.selectedDate = input.selectedDate;
  }
  if (input.selectedTime !== undefined) next.selectedTime = trim(input.selectedTime, 60);
  if (input.examFee !== undefined && input.examFee !== b.examFee) {
    const cents = serviceFeeCents(input.examFee);
    if (cents === undefined && String(input.examFee).trim()) throw new Problem('Enter the service fee as a non-negative dollar amount.');
    next.examFee = cents === undefined ? undefined : String(cents / 100);
  }
  if (input.appointmentMode !== undefined) {
    if (!['remote', 'in-person'].includes(input.appointmentMode)) throw new Problem('Select an eligible appointment format.');
    next.appointmentMode = input.appointmentMode;
  }
  const formatChanged = next.appointmentMode !== b.appointmentMode || next.serviceType !== b.serviceType;
  if (formatChanged && next.appointmentMode === 'remote' && (!getService(next.serviceType)?.remote ||
    (!next.remoteIacraAcknowledged && !next.rtEligibilityVerified && input.rtEligibilityVerified !== true))) throw new Problem('Remote Technology is not available or eligibility has not been verified.');
  if (input.rtEligibilityVerified === true) next.rtEligibilityVerified = true;
  if (!getService(next.serviceType)?.remote && next.serviceType !== b.serviceType) next.rtEligibilityVerified = false;
  else if (input.rtEligibilityVerified === false && b.status === AWAITING_RESCHEDULE) next.rtEligibilityVerified = false;
  if (input.location && input.location !== b.location && input.approvedLocation === undefined) {
    // Legacy text is read-only; require explicit fields when approving a new location.
    throw new Problem('Use Examiner-Approved Testing Location to change the location.');
  }
  if (adminService(next.serviceType)) {
    if (input.approvedLocation !== undefined) throw new Problem('Administrative appointment locations are assigned by format.');
    if (next.appointmentMode !== b.appointmentMode || !adminService(b.serviceType)) {
      next.location = next.appointmentMode === 'remote' ? ZOOM_LOCATION : ADMIN_OFFICE;
      delete next.verifiedLegacyLocation;
      delete next.approvedLocation;
      next.travelFeeCents = 0;
    }
  } else {
    if (input.approvedLocation !== undefined) {
      next.approvedLocation = approvedLocation(input.approvedLocation, gonMeeting);
      next.location = approvedLabel(next.approvedLocation);
      delete next.verifiedLegacyLocation;
      if (next.approvedLocation.kind !== 'other') next.travelFeeCents = 0;
    }
    if (next.approvedLocation?.kind === 'other' && input.travelFeeCents !== undefined) {
      if (!Number.isSafeInteger(input.travelFeeCents) || input.travelFeeCents < 1 || input.travelFeeCents > 100000000) throw new Problem('Enter a positive travel fee.');
      next.travelFeeCents = input.travelFeeCents;
    }
  }
  if (input.legacyMeetingLocation !== undefined) {
    if (!legacyLocation(b) || formatChanged || input.approvedLocation !== undefined) throw new Problem('This booking does not have a legacy location to verify.');
    const location = trim(input.legacyMeetingLocation, 500);
    if (!location || (next.appointmentMode === 'remote' && location !== ZOOM_LOCATION)) throw new Problem('Enter the verified meeting location or use Remote Technology — Zoom for a remote appointment.');
    next.location = location;
    next.verifiedLegacyLocation = true;
  }
  if (next.appointmentMode !== 'remote') {
    delete next.zoomLink; delete next.zoomInstructions; delete next.zoomSentRevision;
  }
  return next;
}
function appointmentSignature(b: any) {
  return JSON.stringify([b.serviceType, b.selectedDate, b.selectedTime, b.location, b.approvedLocation?.instructions,
    b.appointmentMode, Boolean(b.verifiedLegacyLocation), serviceFeeCents(b.examFee), b.travelFeeCents ?? 0]);
}

async function update(c: Context, id: string, b: any, input: Record<string, any>) {
  if (typeof input.expectedVersion !== 'string') throw new Problem('Refresh the dashboard to load the record version before saving.', 409);
  checkVersion(b, input.expectedVersion);
  const sendEmail = notificationRequested(input);
  const status = input.status ?? b.status;
  const awaiting = b.status === AWAITING_RESCHEDULE;
  if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status) && !(awaiting && status === AWAITING_RESCHEDULE)) throw new Problem('Choose a valid booking status.');
  if (awaiting && status !== 'confirmed' && (['pending', 'completed'].includes(status) || input.selectedDate !== undefined || input.selectedTime !== undefined || input.applyProposal)) {
    throw new Problem('Confirm a new date or cancel this postponed appointment. An unconfirmed date cannot be saved as its active slot.', 409);
  }
  if (awaiting && status === 'confirmed' && postponedCalendarRemoval(b)) {
    throw new Problem('Retry removal of the previous Calendar event before confirming a new date.', 409);
  }
  if (b.status === 'cancelled' && b.postponement && !b.selectedDate &&
    (status !== 'cancelled' || input.selectedDate !== undefined || input.selectedTime !== undefined || input.applyProposal)) {
    throw new Problem('This postponed appointment was permanently cancelled.', 409);
  }
  if ((b.status === 'confirmed' && status === 'pending') || (b.status === 'pending' && status === 'completed')) {
    throw new Problem('Use cancellation for a confirmed appointment, or decline a pending request.');
  }
  if (input.applyProposal === true) {
    const p: StoredProposal | undefined = b.proposal;
    if (!p || p.status !== 'accepted' || p.applied || input.proposalVersion !== p.version) throw new Problem('This proposal has not been accepted or is no longer current.', 409);
    if (p.correction && (p.correction.from !== b.serviceType || b.email !== p.recipient)) throw new Problem('The service correction proposal is no longer current.', 409);
    input = { ...input, ...(p.correction && {
      serviceType: p.serviceType, originalTestDate: p.correction.originalTestDate,
      retestCertificationType: p.correction.retestCertificationType, portionsRemaining: p.correction.portionsRemaining,
      approveServiceCorrection: true,
    }), selectedDate: p.selectedDate, selectedTime: p.selectedTime, approvedLocation: p.approvedLocation,
      examFee: p.examFee, travelFeeCents: p.travelFeeCents };
  }
  const settings = input.approvedLocation?.kind === 'GON' ? await getOperationsSettings() : undefined;
  if (settings && input.gonSettingsVersion !== undefined && input.gonSettingsVersion !== settings.version) {
    throw new Problem('The GON meeting settings changed. Reload them before saving.', 409);
  }
  const next = applyFields(b, input, settings?.gonMeeting);
  const serviceChanged = next.serviceType !== b.serviceType;
  if (serviceChanged) {
    if (input.approveServiceCorrection !== true || status !== b.status && !input.applyProposal) throw new Problem('Review and approve the service correction before saving.', 409);
    if ((requiresProposal(b) && b.status === 'confirmed' || b.proposal?.status === 'accepted' && !b.proposal.applied) && !input.applyProposal) {
      throw new Problem('An accepted proposal for the corrected service is required before changing these agreed alternate-airport terms.', 409);
    }
    if (b.status === 'confirmed' && !locationReady(next)) throw new Problem('Verify an eligible meeting location for the corrected service.');
    if (next.appointmentMode === 'remote' && (!next.rtEligibilityVerified || !next.iacraFtn)) throw new Problem('Verify IACRA and Remote Technology eligibility for the corrected service.');
    next.originalSubmittedServiceType = b.originalSubmittedServiceType ?? b.serviceType;
    next.serviceCorrections = [...(b.serviceCorrections || []), {
      at: timestamp(), previousService: b.serviceType, updatedService: next.serviceType,
      previousFee: b.examFee, updatedFee: next.examFee, previousTravelFeeCents: b.travelFeeCents, updatedTravelFeeCents: next.travelFeeCents,
    }];
    logHistory(next, 'Appointment Service Corrected', `${serviceLabel(b.serviceType)} → ${serviceLabel(next.serviceType)}. Service fee: ${b.examFee ?? 'not recorded'} → ${next.examFee}.`);
    if (b.scenario?.draft || scenarioMessages(b).length) {
      logHistory(next, 'Scenario Needs Review', 'Service changed. The existing scenario and communications were retained; no scenario was resent.');
    }
  }
  if (input.name !== undefined && !next.name) throw new Problem('Enter the applicant’s name.');
  if (input.phone !== undefined && !next.phone) throw new Problem('Enter the applicant’s phone number.');
  if (input.selectedTime !== undefined && next.selectedTime !== b.selectedTime && next.selectedTime !== FOLLOW_UP_TIME && !bookingRange(next.selectedDate, next.selectedTime)) throw new Problem('Enter a valid Eastern Time range.');
  if ((input.iacraFtn !== undefined || input.appointmentMode === 'remote') && (!adminService(next.serviceType) || next.appointmentMode === 'remote') && !next.iacraFtn) throw new Problem('Enter the applicant’s IACRA FTN for this service.');
  if (input.aircraftMakeModel !== undefined && !adminService(next.serviceType) && !next.aircraftMakeModel) throw new Problem('Enter the aircraft make and model.');
  next.status = status;
  const statusChanged = status !== b.status;
  const contactChanged = b.email !== next.email || b.serviceType !== next.serviceType;
  if ((b.email !== next.email || serviceChanged && !b.proposal?.correction) && input.applyProposal) throw new Problem('Correct applicant contact information separately before applying a proposal.');
  const confirm = statusChanged && status === 'confirmed';
  const cancel = statusChanged && status === 'cancelled';
  if (confirm && !next.location && next.requestedLocationChoice === 'wst') {
    next.approvedLocation = approvedLocation({ kind: 'WST' });
    next.location = approvedLabel(next.approvedLocation);
  }
  if (confirm && next.travelFeeCents === undefined && (adminService(next.serviceType) || ['WST', 'GON'].includes(next.approvedLocation?.kind))) next.travelFeeCents = 0;
  const changed = appointmentSignature(next) !== appointmentSignature(b);
  const slotChanged = next.selectedDate !== b.selectedDate || next.selectedTime !== b.selectedTime;
  // An accepted reschedule offer never affects the active slot until the examiner applies it.
  if (status === 'confirmed' && (confirm || changed)) {
    if (next.appointmentMode === 'remote' && (!getService(next.serviceType)?.remote || !next.rtEligibilityVerified || !next.iacraFtn) && (confirm || next.appointmentMode !== b.appointmentMode)) {
      throw new Problem('Verify the applicant’s IACRA and Remote Technology eligibility in Edit Booking before confirming.');
    }
    if (confirm && !locationReady(next)) throw new Problem('Verify the meeting location or format before confirming.');
    if ((confirm || requiresProposal(next)) && serviceFeeCents(next.examFee) === undefined) throw new Problem('Set the booking-specific service fee before confirming.');
    if (requiresProposal(next) && !matchingProposal(next, next.proposal)) throw new Problem('An accepted proposal matching this location, date, time, and fees is required.', 409);
  }
  if (next.proposal && !input.applyProposal && (cancel || contactChanged || (changed && !matchingProposal(next, next.proposal)))) {
    if (contactChanged || status !== 'confirmed' || !requiresProposal(next)) archiveProposal(next, cancel ? 'withdrawn' : 'superseded');
  }
  if (next.approvedLocation && matchingProposal(next, next.proposal) && status === 'confirmed' && (confirm || changed || input.applyProposal)) {
    next.proposal = { ...next.proposal, applied: true };
  }
  if (changed || statusChanged || contactChanged) {
    next.revision = (b.revision ?? 0) + 1;
    logHistory(next, 'Booking Updated', statusChanged ? `Status changed from ${b.status} to ${status}.` : 'Appointment details updated.');
  }
  if (['name', 'email', 'phone', 'iacraFtn', 'aircraftMakeModel', 'notes'].some(key => b[key] !== next[key])) {
    logHistory(next, 'Booking Record Corrected', 'Applicant details or booking notes updated.');
  }
  if (status === 'cancelled' && cancel) next.closeType = awaiting || b.status === 'confirmed' || b.status === 'completed' ? 'cancellation' : 'decline';
  else if (status !== 'cancelled') delete next.closeType;
  next.updatedAt = timestamp();
  const notifyClosure = cancel && canNotifyClosure(b);
  if (notifyClosure) next.applicantCloseExplanation = trim(input.applicantCloseExplanation, 1200);
  else if (status !== 'cancelled') delete next.applicantCloseExplanation;
  const type: MessageType | undefined = confirm ? 'confirmation' : cancel ? (notifyClosure ? next.closeType : undefined) :
    changed && status === 'confirmed' && isFuture(next) ? 'reschedule' : changed && (status === 'pending' || serviceChanged && awaiting) && !statusChanged ? 'pending-update' : undefined;
  // Record a Not Sent state before external calls so a timeout does not hide pending work.
  const version = String(next.revision ?? 0);
  if (type) {
    next.latestNotificationType = type;
    next.latestNotificationRevision = next.revision ?? 0;
  }
  const skipped = type && !sendEmail ? recordSkippedEmail(next, type, version) : undefined;
  if (type === 'reschedule' || type === 'pending-update') {
    next.notificationChange = { type, revision: next.revision,
      ...(b.email === next.email && { previous: mailTerms(b) }) };
  } else if (confirm) delete next.notificationChange;
  if (status === 'confirmed' && (confirm || slotChanged)) {
    await lease(availabilityLease, async () => {
      const time = bookingRange(next.selectedDate, next.selectedTime), hours = getService(next.serviceType)?.hours;
      if (serviceChanged && slotChanged && hours && time && Date.parse(time.end) - Date.parse(time.start) < hours * 3600000) throw new Problem('The new time must accommodate the corrected service’s standard duration.');
      const problem = await confirmationProblem(next, b.calendarEventId);
      if (problem) throw new Problem(problem.error, problem.status);
      if (awaiting) logHistory(next, 'Appointment Confirmed', `New date after postponement: ${next.selectedDate} · ${next.selectedTime} Eastern Time.`);
      await persist(id, next);
    });
  } else await persist(id, next);
  if (status === 'confirmed' && (confirm || (changed && isFuture(next)))) await sync(next, id, false);
  else if (cancel && (awaiting ? postponedCalendarRemoval(next) : next.calendarEventId || next.calendarSync)) await sync(next, id, true);
  const entry = skipped ?? (type ? await dispatch(next, id, type, version,
    next.notificationChange?.revision === next.revision ? next.notificationChange : {}) : undefined);
  return result(c, next, entry);
}

function proposalPublic(p: StoredProposal) {
  return {
    version: p.version, status: p.status, service: serviceLabel(p.serviceType), selectedDate: p.selectedDate,
    selectedTime: p.selectedTime, approvedLocation: p.approvedLocation, examFee: p.examFee,
    travelFeeCents: p.travelFeeCents, remarks: p.remarks, expiresAt: p.expiresAt,
  };
}

async function availabilityImpact(before: AvailabilityPolicy, after: AvailabilityPolicy) {
  const now = new Date(), today = easternDate(now);
  const scan = async (status: 'confirmed' | 'pending') => {
    const affected: { id: string; day: string; time: string }[] = [];
    let cursor = '';
    do {
      const page = await bookingPage(false, cursor, { from: today, to: '9999-12-31', status });
      for (const row of page.values) {
        const day = row.selectedDate, time = row.selectedTime;
        if (!isDate(day)) continue;
        const range = bookingRange(day, time);
        if (range && Date.parse(range.end) <= +now) continue;
        const previous = dayPolicy(before, day), next = dayPolicy(after, day);
        const addedBlocks = next.blocks.filter(block => !previous.blocks.some(old => old.start === block.start && old.end === block.end));
        const noRecordedTime = !range && (addedBlocks.length > 0 ||
          (next.constrained && JSON.stringify(next.hours) !== JSON.stringify(previous.hours)));
        const closesSlot = range && (addedBlocks.some(block => overlaps(range, block)) ||
          (policyAllowsAppointment(before, day, range) && !policyAllowsAppointment(after, day, range)));
        const service = status === 'pending' && !row.manuallyCreated ? getService(row.serviceType) : undefined;
        const stopsPublishing = service && (() => {
          const was = publicDay(before, day, service.hours, [], now), will = publicDay(after, day, service.hours, [], now);
          return range ? was.slots.some(slot => slot.label === time) && !will.slots.some(slot => slot.label === time) : was.hasAvailability && !will.hasAvailability;
        })();
        if (noRecordedTime || closesSlot || stopsPublishing) affected.push({ id: row.bookingId, day, time: range ? time : 'Time to be arranged or not recorded' });
      }
      cursor = page.next ?? '';
    } while (cursor);
    return affected.sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
  };
  const [confirmed, pending] = await Promise.all([scan('confirmed'), scan('pending')]);
  return { confirmed, pending };
}

export function registerBookingOperations(app: Hono, api: string) {
  const root = `${api}/bookings`;
  const settingsRoute = `${api}/operations-settings`;
  const availabilityRoute = `${api}/availability-settings`;
  app.get(`${root}/examiner-slots`, guarded(async c => {
    const day = c.req.query('day') ?? '', service = getService(c.req.query('service'));
    const id = c.req.query('booking');
    if (!service || !isDate(day) || day < easternDate() || day > '2099-12-31' || (id && !validId.test(id))) {
      throw new Problem('Choose a service and a current or future date.');
    }
    const booking = id ? (await getBooking(id)).booking : undefined;
    try {
      const [policy, busy] = await Promise.all([getAvailabilityPolicy(), busyForDay(day, booking?.bookingId, booking?.calendarEventId)]);
      return c.json(examinerDay(policy, day, service.hours, busy, new Date()));
    } catch {
      throw new Problem('Live availability could not be verified.', 503);
    }
  }));
  const presetsKey = 'scenario_presets';
  const loadPresets = async (): Promise<ScenarioPresets> => await kv.get(presetsKey) ?? { version: '', items: [] };
  app.get(`${root}/scenario-presets`, guarded(async c => c.json(await loadPresets())));
  app.put(`${root}/scenario-presets`, guarded(async c => {
    const input = await body(c);
    return lease('booking_scenario_presets', async () => {
      const current = await loadPresets();
      if (input.version !== current.version) throw new Problem('Presets changed. Reopen the composer before saving again.', 409);
      const label = trim(input.label, 100), id = trim(input.id, 100);
      const fixed = ['private-pilot', 'instrument', 'commercial'].map(kind => `default:${kind}`);
      if (!label || (id && !fixed.includes(id) && !current.items.some(item => item.id === id))) throw new Problem('Choose a valid preset and name.');
      if (!id && current.items.length >= 100) throw new Problem('Update or remove an existing preset before adding another.');
      const items = current.items.filter(item => item.id !== id);
      if (input.remove !== true) items.push({ id: id || crypto.randomUUID(), label, draft: scenarioInput(input.draft) });
      const next = { version: crypto.randomUUID(), items };
      await kv.set(presetsKey, next);
      return c.json(next);
    });
  }));

  // The gateway validates the JWT. Require this project's legacy anon key
  // here too, then authenticate the scheduler with the route-only token.
  app.post(`${api}/internal/scenario-digest`, async c => {
    c.header('Cache-Control', 'private, no-store');
    c.header('X-Robots-Tag', 'noindex, nofollow');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    const expected = Deno.env.get('SCENARIO_DIGEST_TOKEN') ?? '';
    const supplied = c.req.header('X-DPE-Scenario-Digest-Token') ?? '';
    if (!anon || c.req.header('Authorization') !== `Bearer ${anon}`
      || expected.length !== 64 || !/^[a-f0-9]{64}$/.test(expected) || supplied.length !== 64) return c.json({ status: 'unauthorized' }, 401);
    let mismatch = 0;
    for (let i = 0; i < 64; i++) mismatch |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
    if (mismatch !== 0) return c.json({ status: 'unauthorized' }, 401);
    const now = Date.now(), day = easternDate(new Date(now));
    const key = `scenario_digest_${day}`;
    try {
      return await lease(`booking_scenario_digest_${day}`, async () => {
        if (await kv.get(key)) return c.json({ status: 'already-claimed' });
        let after = '', due = 0, overdue = 0;
        const items: Parameters<typeof renderScenarioDigest>[1] = [];
        do {
          const page = await bookingPage(false, after, { from: day });
          for (const b of page.values) {
            const task = scenarioTask(b, now);
            if (!task?.notify) continue;
            if (task.timing === 'Overdue') overdue++;
            if (task.timing === 'Due Today') due++;
            items.push({ id: b.bookingId, date: b.selectedDate, deadline: task.due, reason: scenarioDigestReason(b, task) });
          }
          after = page.next ?? '';
        } while (after);
        if (!items.length) return c.json({ status: 'nothing-due' });
        items.sort((a, b) => a.deadline.localeCompare(b.deadline) || a.id.localeCompare(b.id));
        const claim = { day, due, overdue, actionRequired: items.length, status: 'unverified', at: timestamp() };
        await kv.set(key, claim);
        const sent = await sendEnvelope(renderScenarioDigest(day, items), key);
        const status = sent.ok ? 'accepted' : sent.uncertain ? 'unverified' : 'failed';
        await kv.set(key, { ...claim, status });
        return c.json({ status });
      });
    } catch (error) {
      // pg_net retains response bodies. Never serialize errors, request headers,
      // booking details, counts, or provider metadata to that response.
      if (error instanceof Problem && error.status === 409) return c.json({ status: 'busy' }, 409);
      return c.json({ status: 'unavailable' }, 503);
    }
  });
  app.get(availabilityRoute, guarded(async c => c.json({ policy: await getAvailabilityPolicy() })));
  app.put(availabilityRoute, guarded(async c => {
    const input = await body(c, false, 420000);
    let changes;
    try { changes = validatePolicy(input); }
    catch (error) { throw new Problem(error instanceof Error ? error.message : 'Check the availability rules.'); }
    return lease(availabilityLease, async () => {
      const current = await getAvailabilityPolicy();
      if (input.version !== current.version) throw new Problem('Availability changed. Reload before saving again.', 409);
      const policy = { ...changes, version: crypto.randomUUID() };
      const impact = await availabilityImpact(current, policy);
      const review = impact.confirmed.length || impact.pending.length ? await digest(JSON.stringify(impact)) : '';
      if (review && input.review !== review) return c.json({ saved: false, impact, review });
      await saveAvailabilityPolicy(policy);
      return c.json({ saved: true, policy, impact });
    });
  }));
  app.get(settingsRoute, guarded(async c => c.json({ settings: await getOperationsSettings() })));
  app.put(settingsRoute, guarded(async c => {
    const input = await body(c);
    return lease('booking_operations_settings', async () => {
      const current = await getOperationsSettings();
      if (input.version !== current.version) throw new Problem('Settings changed. Reload before saving again.', 409);
      if (!Number.isInteger(input.bookingWindowDays) || input.bookingWindowDays < 7 || input.bookingWindowDays > MAX_BOOKING_WINDOW ||
        typeof input.noticeEnabled !== 'boolean') throw new Problem(`Enter a booking window of 7 to ${MAX_BOOKING_WINDOW} days.`);
      const noticeText = trim(input.noticeText, 1200);
      if (input.noticeEnabled && !noticeText) throw new Problem('Enter notice text before enabling the notice.');
      const optionalTime = (value: unknown) => {
        if (value === '') return '';
        if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) ||
          !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) throw new Problem('Enter valid notice dates and times.');
        return value;
      };
      const startsAt = optionalTime(input.startsAt), endsAt = optionalTime(input.endsAt);
      if (startsAt && endsAt && endsAt <= startsAt) throw new Problem('The notice must expire after it starts.');
      const gonMeeting = input.gonMeeting === undefined ? current.gonMeeting :
        { address: trim(input.gonMeeting?.address, 280), instructions: trim(input.gonMeeting?.instructions, 600) };
      const settings = { bookingWindowDays: input.bookingWindowDays, noticeEnabled: input.noticeEnabled, noticeText, startsAt, endsAt, gonMeeting, version: crypto.randomUUID() };
      await kv.set(SETTINGS_KEY, settings);
      return c.json({ settings });
    });
  }));
  app.post(root, guarded(async c => {
    const input = await body(c);
    const service = getService(input.serviceType);
    if (!service) throw new Problem('This service is not available for new bookings.');
    const admin = isAdministrative(service.id);
    const mode = trim(input.appointmentMode) || 'in-person';
    if (mode !== 'in-person' && !(mode === 'remote' && service.remote)) throw new Problem('RT is not available for this service.');
    const choice = trim(input.requestedLocationChoice) || 'wst';
    const requestedAirport = choice === 'alternate' ? trim(input.requestedAirport) : WST_NAME;
    if (!admin && (!['wst', 'alternate'].includes(choice) || !requestedAirport)) throw new Problem('Enter the preferred testing airport.');
    const followUp = service.hours === undefined;
    const selectedDate = trim(input.selectedDate);
    const name = trim(input.name);
    const email = mailbox(input.email);
    const phone = trim(input.phone);
    const iacraFtn = trim(input.iacraFtn);
    const aircraftMakeModel = admin ? '' : trim(input.aircraftMakeModel);
    const originalTestDate = trim(input.originalTestDate);
    const retestCertificationType = trim(input.retestCertificationType);
    const portionsRemaining = trim(input.portionsRemaining, 600);
    if (!name || !email || !phone || ((!admin || mode === 'remote') && !iacraFtn) || (!admin && !aircraftMakeModel)) throw new Problem('Complete the required contact and service information.');
    if (mode === 'remote' && input.remoteIacraAcknowledged !== true) throw new Problem('Acknowledge the IACRA and FAA requirements for Remote Technology.');
    if (followUp && (!isDate(originalTestDate) || originalTestDate > easternDate() || !getService(retestCertificationType)?.hours ||
      isAdministrative(retestCertificationType) || !portionsRemaining)) throw new Problem('Enter the original test date, certificate or rating, and portions remaining.');
    const draft = {
      serviceType: service.id, name, email, phone, iacraFtn, aircraftMakeModel, selectedDate, appointmentMode: mode,
      selectedTime: followUp ? FOLLOW_UP_TIME : trim(input.selectedTime), notes: trim(input.notes, 2000), requestedAppointmentMode: mode,
      ...(admin ? { location: mode === 'remote' ? ZOOM_LOCATION : ADMIN_OFFICE } : {
        requestedLocationChoice: choice, requestedAirport, requestedLocationNotes: choice === 'alternate' ? trim(input.requestedLocationNotes, 1000) : '',
      }),
      ...(mode === 'remote' && { remoteIacraAcknowledged: true }),
      ...(service.fee !== undefined && { examFee: String(service.fee) }),
      ...(followUp && { originalTestDate, retestCertificationType, portionsRemaining }),
    };
    // The browser reuses its request ID only when retrying that exact payload.
    // Separate requests, including two applicants asking for the same slot, stay independent.
    const supplied = typeof input.requestId === 'string' && uuid.test(input.requestId);
    const fingerprint = supplied ? await digest(JSON.stringify([input.requestId, { ...draft, examFee: undefined }])) : crypto.randomUUID();
    const id = `booking_${fingerprint}`;
    return await lease(id, async () => {
      if (supplied && (await kv.get(id) || await kv.get(`deleted_${id}`))) return c.json({ success: true, bookingId: id });
      const settings = await getOperationsSettings();
      const now = new Date();
      if (!publicDateInWindow(selectedDate, now, settings.bookingWindowDays)) throw new Problem('Choose a date within the displayed booking window.');
      let published: PublishedDay;
      try {
        const [policy, busy] = await Promise.all([getAvailabilityPolicy(), busyForDay(selectedDate)]);
        published = publicDay(policy, selectedDate, service.hours, busy, now);
      }
      catch { throw new Problem('Live availability could not be verified. Please try again.', 503); }
      const open = service.hours === undefined ? published.hasAvailability : published.slots.some(slot => slot.label === draft.selectedTime);
      if (!open) throw new Problem('That appointment is no longer available. Refresh availability and choose again.', 409);
      const booking = { ...draft, originalRequest: requestPreference(draft), bookingId: id, createdAt: timestamp(), status: 'pending', revision: 0, history: [], communications: [] };
      await persist(id, booking);
      await dispatch(booking, id, 'request-alert', 'intake');
      await dispatch(booking, id, 'receipt', 'intake', { notice: activeNotice(settings) ?? undefined });
      return c.json({ success: true, bookingId: id });
    });
  }));

  app.post(`${root}/manual`, guarded(async c => {
    const input = await body(c);
    const service = getService(input.serviceType);
    if (!service || !uuid.test(input.requestId ?? '') || !trim(input.name) || !mailbox(input.email) || !trim(input.phone) || !isDate(input.selectedDate)) throw new Problem('Enter the applicant, service, date, and phone number.');
    const admin = adminService(service.id), remote = input.appointmentMode === 'remote', followUp = service.hours === undefined;
    if ((remote && (!service.remote || input.rtEligibilityVerified !== true)) || ((!admin || remote) && !trim(input.iacraFtn)) ||
      (!admin && !trim(input.aircraftMakeModel))) throw new Problem('Complete the required aircraft, FTN and Remote Technology eligibility details.');
    if (followUp && (!isDate(input.originalTestDate) || input.originalTestDate > easternDate() || !getService(input.retestCertificationType)?.hours ||
      adminService(input.retestCertificationType) || !trim(input.portionsRemaining))) throw new Problem('Enter the original test date, rating and remaining portions.');
    const selectedTime = followUp && !trim(input.selectedTime) ? FOLLOW_UP_TIME : trim(input.selectedTime);
    if (!(followUp && selectedTime === FOLLOW_UP_TIME) && !bookingRange(input.selectedDate, selectedTime)) throw new Problem('Enter an explicit appointment start and end time.');
    const choice = input.requestedLocationChoice === 'alternate' ? 'alternate' : 'wst';
    const airport = choice === 'alternate' ? trim(input.requestedAirport) : WST_NAME;
    if (!admin && !airport) throw new Problem('Enter the requested alternate airport.');
    const bookingId = `booking_manual_${input.requestId.toLowerCase()}`;
    const fee = trim(input.examFee) || (service.fee === undefined ? '' : String(service.fee));
    const mode = remote ? 'remote' : 'in-person';
    const start = { bookingId, serviceType: service.id, status: 'pending', appointmentMode: mode, requestedAppointmentMode: mode,
      ...(admin ? { location: remote ? ZOOM_LOCATION : ADMIN_OFFICE } : { requestedLocationChoice: choice, requestedAirport: airport }),
      history: [], createdAt: timestamp(), revision: 0, manuallyCreated: true, isManualBooking: true };
    return lease(bookingId, async () => {
      const existing = await kv.get(bookingId) ?? await kv.get(`deleted_${bookingId}`);
      if (existing) return result(c, existing);
      const booking = applyFields(start, { ...input, selectedTime, aircraftMakeModel: admin ? '' : input.aircraftMakeModel, appointmentMode: mode,
        approvedLocation: undefined, travelFeeCents: undefined, legacyMeetingLocation: undefined, location: undefined, status: undefined, examFee: fee });
      if (selectedTime !== FOLLOW_UP_TIME) {
        const problem = await confirmationProblem(booking);
        if (problem) throw new Problem(problem.error, problem.status);
      } else {
        if (booking.selectedDate < easternDate()) throw new Problem('Choose a future request date.');
        const [policy, busy] = await Promise.all([getAvailabilityPolicy(), busyForDay(booking.selectedDate)]);
        if (!manualDateHasCapacity(policy, booking.selectedDate, busy, new Date())) {
          throw new Problem('No availability could be verified for that date. Choose another date.', 409);
        }
      }
      logHistory(booking, 'Manual Request Created', 'Examiner entered a pending request without reserving a slot or sending mail.');
      await persist(bookingId, booking);
      return c.json({ success: true, bookingId, booking: safeBooking(booking) });
    });
  }));

  const mutate = (run: (c: Context, id: string) => Promise<Response>) => guarded(c => {
    const id = c.req.param('id') || '';
    return lease(id, () => run(c, id));
  });
  const revise = mutate(async (c, id) => update(c, id, (await getBooking(id)).booking, await body(c)));
  app.get(`${root}/:id`, guarded(async c => {
    const id = c.req.param('id') || '';
    if (!validId.test(id)) throw new Problem('Booking not found.', 404);
    return result(c, (await getBooking(id, true)).booking);
  }));
  app.put(`${root}/:id`, revise);
  app.put(`${root}/:id/update-full`, revise);
  app.post(`${root}/:id/calendar-title`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    const input = await body(c);
    if (typeof input.expectedVersion !== 'string') throw new Problem('Refresh this appointment before updating its Calendar title.', 409);
    checkVersion(b, input.expectedVersion);
    requireUpcoming(b);
    if (!b.calendarEventId) throw new Problem('This appointment does not have a linked Google Calendar event.', 409);
    try { return c.json({ updated: await updateLinkedCalendarTitle(b) }); }
    catch (error) { throw new Problem(error instanceof CalendarTitleError ? error.message : 'The title update could not be verified.', 503); }
  }));
  app.post(`${root}/:id/postpone`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    const input = await body(c);
    if (typeof input.expectedVersion !== 'string') throw new Problem('Refresh this appointment before postponing it.', 409);
    checkVersion(b, input.expectedVersion);
    requireUpcoming(b);
    const sendEmail = notificationRequested(input);
    if (b.outcome) throw new Problem('An appointment with a recorded outcome cannot be postponed.', 409);
    if (typeof input.reason !== 'string' || !Object.hasOwn(postponementReasons, input.reason)) throw new Problem('Choose a postponement reason.');
    const at = timestamp();
    const revision = (b.revision ?? 0) + 1;
    const prior: Postponement = { at, revision, reason: input.reason as Postponement['reason'], notes: trim(input.notes, 1200), selectedDate: b.selectedDate, selectedTime: b.selectedTime, calendarEventId: b.calendarEventId };
    const remove = !!(b.calendarEventId || b.calendarSync);
    b.postponement = prior;
    b.status = AWAITING_RESCHEDULE;
    b.selectedDate = b.selectedTime = '';
    b.revision = revision;
    b.updatedAt = at;
    b.latestNotificationType = 'postponement';
    b.latestNotificationRevision = revision;
    delete b.notificationChange;
    delete b.zoomSentRevision;
    if (!b.proposal?.applied) archiveProposal(b, 'withdrawn');
    logHistory(b, 'Appointment Postponed', `${prior.selectedDate} · ${prior.selectedTime} Eastern Time. Reason: ${postponementReasons[prior.reason]}.${prior.notes ? `\n${prior.notes}` : ''}${prior.calendarEventId ? ` Prior Calendar link: ${prior.calendarEventId}.` : ''}`);
    const skipped = sendEmail ? undefined : recordSkippedEmail(b, 'postponement', String(revision));
    // Persist the incomplete removal before calling Google, including on a lost response.
    if (remove) await sync(b, id, true);
    else await persist(id, b);
    return result(c, b, skipped ?? await dispatch(b, id, 'postponement', String(revision)));
  }));
  app.post(`${root}/:id/outcome`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    const input = await body(c);
    const complete = input.complete === true;
    if (complete && (typeof input.expectedVersion !== 'string' || b.status !== 'confirmed')) {
      throw new Problem('Refresh and choose a concluded confirmed appointment to complete.', 409);
    }
    checkVersion(b, input.expectedVersion);
    const admin = adminService(b.serviceType);
    if (!['confirmed', 'completed'].includes(b.status) || (!admin && !getService(b.serviceType) && !/^checkride(?:-|$)/.test(b.serviceType)) ||
      (b.status !== 'completed' && !(Date.parse(bookingRange(b.selectedDate, b.selectedTime)?.end ?? '') <= Date.now()))) {
      throw new Problem('Record an outcome after the appointment.', 409);
    }
    if (!(admin ? ['', 'administrative-completed'] : ['', 'satisfactory', 'unsatisfactory', 'discontinued']).includes(input.outcome)) throw new Problem('Choose an eligible outcome.');
    if (input.outcome) b.outcome = input.outcome; else delete b.outcome;
    if (complete) {
      const reviewed = b.calendarReview?.signature === calendarReviewSignature(b);
      b.status = 'completed';
      if (reviewed) b.calendarReview.signature = calendarReviewSignature(b);
      logHistory(b, 'Appointment Completed', input.outcome ? 'Examiner recorded the verified outcome and closed scheduling.' : 'Examiner closed scheduling without recording an outcome.');
    } else logHistory(b, 'Outcome Updated', 'Examiner updated the separately recorded appointment outcome.');
    await persist(id, b);
    return result(c, b);
  }));
  app.post(`${root}/:id/historical-location`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    const input = await body(c);
    if (typeof input.expectedVersion !== 'string') throw new Problem('Refresh this record before verifying its location.', 409);
    checkVersion(b, input.expectedVersion);
    const ended = Date.parse(bookingRange(b.selectedDate, b.selectedTime)?.end ?? '') <= Date.now();
    if (!legacyLocation(b) || locationReady(b) || !['confirmed', 'completed'].includes(b.status) || !ended || b.appointmentMode === 'remote') {
      throw new Problem('Choose an unverified, concluded in-person legacy booking.', 409);
    }
    const location = trim(input.location, 500);
    if (!location || location === ZOOM_LOCATION) throw new Problem('Enter the verified in-person meeting location.');
    b.location = location;
    b.verifiedLegacyLocation = true;
    logHistory(b, 'Historical Meeting Location Verified', 'Examiner verified legacy metadata. No applicant email or Calendar change.');
    await persist(id, b);
    return result(c, b);
  }));
  app.post(`${root}/:id/original`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    const input = await body(c);
    checkVersion(b, input.expectedVersion);
    if (!['retest-flight-only', 'retest-ground-flight', 'continuation'].includes(b.serviceType)) throw new Problem('Only retests and continuations can link to an original test.');
    if (input.original === 'external') { b.originalOutsideSystem = true; delete b.originalBookingId; }
    else if (input.original === '') { delete b.originalOutsideSystem; delete b.originalBookingId; }
    else {
      if (!validId.test(input.original ?? '') || input.original === id) throw new Problem('Select a valid original appointment.');
      const original = (await getBooking(input.original)).booking;
      const service = getService(original.serviceType);
      const sameApplicant = b.iacraFtn && original.iacraFtn ? String(b.iacraFtn).trim() === String(original.iacraFtn).trim() :
        !!mailbox(b.email) && mailbox(b.email)?.toLowerCase() === mailbox(original.email)?.toLowerCase();
      if ((!service?.hours && !/^checkride(?:-|$)/.test(original.serviceType)) || !sameApplicant || adminService(original.serviceType) || !isDate(original.selectedDate) || original.selectedDate > (b.selectedDate || b.postponement?.selectedDate || '') ||
        !['confirmed', 'completed'].includes(original.status)) throw new Problem('Select an earlier practical test record.');
      b.originalBookingId = original.bookingId; delete b.originalOutsideSystem;
    }
    logHistory(b, 'Original Test Link Updated', 'Examiner reviewed the original appointment association.');
    await persist(id, b);
    return result(c, b);
  }));
  app.post(`${root}/:id/review-communication`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    const input = await body(c);
    checkVersion(b, input.expectedVersion);
    let entry: Communication | undefined = b.communications?.find((item: Communication) => item.id === input.messageId);
    const revision = latestNotificationRevision(b);
    if (input.missing === true && b.latestNotificationType &&
      !b.communications?.some((item: Communication) => item.type === b.latestNotificationType &&
        (item.id.endsWith(`/${revision}`) || item.id.includes(`/${revision}/resend-`)))) {
      entry = { id: `${id}/${b.latestNotificationType}/${revision}`, type: b.latestNotificationType, recipient: b.email, at: timestamp(),
        status: 'not-sent', reason: 'No attempt was recorded for this version. Examiner reviewed the outstanding issue.' };
      (b.communications ??= []).push(entry);
    }
    if (!entry || entry.status === 'accepted' || entry.status === 'external') throw new Problem('That communication does not require review.');
    b.reviewedCommunications = [...new Set([...(b.reviewedCommunications ?? []), entry.id])];
    logHistory(b, 'Communication Reviewed', 'Examiner reviewed the provider outcome; no message was sent.');
    await persist(key, b);
    return result(c, b);
  }));
  app.delete(`${root}/:id`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    if (key !== id) return result(c, b);
    checkVersion(b, c.req.query('version'));
    const before = b.status;
    if (postponedCalendarRemoval(b)) throw new Problem('Retry the previous Calendar event removal before moving this record to Trash.', 409);
    let entry: Communication | undefined;
    if (before !== 'cancelled' && before !== 'completed') {
      b.status = 'cancelled'; b.revision = (b.revision ?? 0) + 1;
      b.closeType = before === 'confirmed' || before === AWAITING_RESCHEDULE ? 'cancellation' : 'decline';
      const canNotify = canNotifyClosure({ ...b, status: before });
      const sendEmail = c.req.query('sendEmail') === 'true';
      if (canNotify) {
        b.latestNotificationType = b.closeType;
        b.latestNotificationRevision = b.revision;
        if (!sendEmail) entry = recordSkippedEmail(b, b.closeType, String(b.revision));
      }
      archiveProposal(b, 'withdrawn');
      await persist(id, b);
      if (canNotify && sendEmail) entry = await dispatch(b, id, b.closeType, String(b.revision));
    }
    if (b.calendarEventId || b.calendarSync?.status === 'failed') await sync(b, id, true);
    b.deletedAt = timestamp();
    logHistory(b, 'Moved to Trash', 'Appointment record moved to trash.');
    b.recordVersion = crypto.randomUUID();
    await moveBooking(id, true, b);
    return result(c, b, entry);
  }));
  app.post(`${root}/:id/restore`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    if (key === id) return result(c, b);
    checkVersion(b, (await body(c, true)).expectedVersion);
    if (b.calendarEventId || b.calendarSync?.status === 'failed') throw new Problem('Reconcile the calendar event before restoring this record.', 409);
    if (b.status === 'confirmed') b.status = 'pending';
    delete b.deletedAt;
    b.restoredAt = timestamp();
    logHistory(b, 'Booking Restored', 'Record restored without reactivating a calendar slot.');
    b.recordVersion = crypto.randomUUID();
    await moveBooking(id, false, b);
    return result(c, b);
  }));
  app.delete(`${root}/:id/permanent`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    const input = await body(c);
    checkVersion(b, input.expectedVersion);
    if (input.confirmation !== 'DELETE') throw new Problem('Explicit permanent deletion confirmation is required.');
    if (key === id) throw new Problem('Move the booking to trash first.', 409);
    if (b.calendarEventId || b.calendarSync?.status === 'failed') throw new Problem('Reconcile the calendar event before permanently deleting this record.', 409);
    await kv.del(key);
    return c.json({ success: true });
  }));
  app.post(`${root}/:id/calendar-review`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    const input = await body(c);
    checkVersion(b, input.expectedVersion);
    const issue = calendarIssue(b, Date.now());
    if (input.action === 'acknowledge' && issue && issue !== 'active') {
      if (issue !== 'reviewed') {
        if (issue === 'linked') {
          let state;
          try { state = await inspectLinkedEvent(b.calendarEventId, Date.now()); }
          catch { throw new Problem('Google Calendar could not verify the linked event. No event was changed.', 503); }
          if (state !== 'past') throw new Problem('Only an ended event can be acknowledged from the current queue. Check the linked event first.', 409);
        }
        b.calendarReview = { signature: calendarReviewSignature(b), at: timestamp(), ...(issue === 'linked' && { confirmedPast: true }) };
        await persist(key, b);
      }
      return c.json({ success: true, booking: safeBooking(b) });
    }
    if (input.action !== 'inspect' || !b.calendarEventId || !issue) throw new Problem('There is no linked Calendar discrepancy to review.', 409);
    let calendarInspection;
    try { calendarInspection = await inspectLinkedEvent(b.calendarEventId, Date.now()); }
    catch { throw new Problem('Google Calendar could not be checked. No Calendar event was changed.', 503); }
    return c.json({ success: true, booking: safeBooking(b), calendarInspection });
  }));
  app.post(`${root}/:id/calendar-sync`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    const input = await body(c, true);
    checkVersion(b, input.expectedVersion);
    const closed = key !== id || b.status === 'cancelled';
    if (key === id && postponedCalendarRemoval(b)) {
      if (typeof input.expectedVersion !== 'string') throw new Problem('Refresh the appointment before retrying Calendar removal.', 409);
      await sync(b, key, true);
    } else if (closed) {
      if (input.action !== 'remove-linked' || !b.calendarEventId) {
        throw new Problem('Check the linked Calendar event before requesting removal.', 409);
      }
      let state;
      try { state = await inspectLinkedEvent(b.calendarEventId, Date.now()); }
      catch { throw new Problem('Google Calendar could not be checked. No Calendar event was changed.', 503); }
      if (state !== 'current' && !(state === 'not-found' && calendarIssue(b, Date.now()) === 'linked')) {
        throw new Problem('No current event could be verified for removal. Historical Calendar entries are left unchanged.', 409);
      }
      if (state === 'current') await sync(b, key, true);
      else {
        delete b.calendarEventId;
        b.calendarSync = { status: 'synced', at: timestamp() };
        await persist(key, b);
      }
    } else if (b.status === 'confirmed' && calendarIssue(b, Date.now()) === 'active') {
      const problem = await confirmationProblem(b, b.calendarEventId, true);
      if (problem) throw new Problem(problem.error, problem.status);
      await sync(b, key, false);
    } else throw new Problem('Only current appointment synchronization failures can be retried.', 409);
    return result(c, b);
  }));
  app.post(`${root}/:id/send-reminder`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    checkVersion(b, (await body(c, true)).expectedVersion);
    requireUpcoming(b);
    return result(c, b, await dispatch(b, id, 'reminder', String(b.revision ?? 0)));
  }));
  app.post(`${root}/:id/scenario`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    const input = await body(c);
    const action = input.action;
    if (typeof input.expectedVersion !== 'string') throw new Problem('Refresh the appointment before continuing.', 409);
    const actionId = typeof input.actionId === 'string' && uuid.test(input.actionId) ? input.actionId : '';
    if ((action === 'send' || action === 'external') && actionId) {
      const existing = scenarioMessages(b).find(entry => entry.id === `${id}/scenario/${actionId}`);
      if (existing) return result(c, b, existing);
    }
    checkVersion(b, input.expectedVersion);
    if (!scenarioTask(b)) throw new Problem('Scenarios are available only for applicable, confirmed upcoming practical tests.', 409);
    const basis = scenarioBasis(b);
    if (action === 'not-required' || action === 'required') {
      b.scenario = { ...b.scenario, notRequired: action === 'not-required' };
      logHistory(b, action === 'not-required' ? 'Scenario Marked Not Required' : 'Scenario Requirement Restored', 'No email was sent.');
      await persist(id, b);
      return result(c, b);
    }
    if (action === 'external' && actionId) {
      const externalDate = trim(input.externalDate, 10);
      if (!isDate(externalDate) || externalDate > easternDate()) throw new Problem('Enter the actual external send date, no later than today.');
      const recipient = input.recipient === undefined || input.recipient === '' ? mailbox(b.email) : mailbox(input.recipient);
      if (!recipient) throw new Problem('Enter the email address used for the external send.');
      const entry: Communication = {
        id: `${id}/scenario/${actionId}`, type: 'scenario', recipient, at: timestamp(), status: 'external',
        scenario: { basis, externalDate, externalText: trim(input.externalText, 10000) || undefined },
      };
      (b.communications ??= []).push(entry);
      b.scenario = { ...b.scenario, notRequired: false };
      logHistory(b, 'Scenario Marked Sent Externally', `Examiner reported sending on ${externalDate}. No email was sent by this action.`);
      await persist(id, b);
      return result(c, b, entry);
    }
    if (!['draft', 'preview', 'send'].includes(action)) throw new Problem('Choose a valid scenario action.');
    const draft = scenarioInput(input.draft, action !== 'draft');
    if (action === 'draft') {
      b.scenario = { ...b.scenario, draft, basis };
      await persist(id, b);
      return result(c, b);
    }
    if (b.scenario?.notRequired) throw new Problem('Restore the scenario requirement before sending.');
    if (!locationReady(b) || serviceFeeCents(b.examFee) === undefined || !mailbox(b.email)) {
      throw new Problem('Verify the meeting location, recorded practical test fee, and applicant email before preparing a send.', 409);
    }
    const mail = renderAppointmentMail('scenario', b, { scenario: draft });
    const preview = await digest(JSON.stringify([versionOf(b), draft, mail]));
    if (action === 'preview') return c.json({ preview, mail });
    if (!actionId || input.preview !== preview) throw new Problem('Review a current email preview before sending.', 409);
    const entries = scenarioMessages(b), last = entries[entries.length - 1];
    if (last?.status === 'unverified' && !b.reviewedCommunications?.includes(last.id)) {
      throw new Problem('Check provider activity and mark the unverified attempt reviewed in Applicant Communications before sending another copy.', 409);
    }
    b.scenario = { draft, basis };
    return result(c, b, await dispatch(b, id, 'scenario', actionId, { scenario: draft }));
  }));
  app.post(`${root}/:id/proposal`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    if (!canReviewProposal(b)) throw new Problem('This booking cannot receive a new proposal.', 409);
    const input = await body(c);
    checkVersion(b, input.expectedVersion);
    if (input.action === 'withdraw') {
      if (!b.proposal || b.proposal.applied) throw new Problem('There is no outstanding proposal to withdraw.', 409);
      archiveProposal(b, 'withdrawn');
      logHistory(b, 'Proposal Withdrawn', `Version ${b.proposal.version}.`);
      await persist(id, b);
      return result(c, b);
    }
    if (input.action !== 'send' || !uuid.test(input.actionId ?? '')) throw new Problem('Select a valid proposal action.');
    if (!notificationRequested(input)) throw new Problem('An alternate-airport proposal must be sent to the applicant for acceptance. No appointment changes were saved.', 409);
    if (b.proposal?.actionId === input.actionId) return result(c, b, lastMessage(b, b.proposal.version > 1 ? 'revised-proposal' : 'proposal'));
    if (adminService(b.serviceType)) throw new Problem('Administrative appointments do not use travel proposals.');
    const correction = input.approveServiceCorrection === true && input.serviceType !== undefined && input.serviceType !== b.serviceType;
    if (correction && typeof input.expectedVersion !== 'string') throw new Problem('Refresh the booking before proposing a service correction.', 409);
    const priorLocation = b.approvedLocation ?? b.proposal?.approvedLocation;
    if (correction && (priorLocation?.kind !== 'other' || input.approvedLocation !== undefined)) {
      throw new Problem('A service correction proposal must use the recorded alternate airport.');
    }
    const draft = applyFields(b, correction ? {
      serviceType: input.serviceType, examFee: input.examFee, originalTestDate: input.originalTestDate,
      retestCertificationType: input.retestCertificationType, portionsRemaining: input.portionsRemaining,
      selectedDate: input.selectedDate, selectedTime: input.selectedTime,
      approvedLocation: priorLocation, travelFeeCents: b.travelFeeCents ?? b.proposal?.travelFeeCents,
    } : { ...input, serviceType: undefined, email: undefined, appointmentMode: undefined });
    if (!requiresProposal(draft) || !draft.travelFeeCents || serviceFeeCents(draft.examFee) === undefined) throw new Problem('Enter the alternate airport, service fee, and positive travel fee before proposing.');
    const proposedRange = bookingRange(draft.selectedDate, draft.selectedTime);
    const appointmentStart = Date.parse(proposedRange?.start ?? '');
    if (!(appointmentStart > Date.now())) throw new Problem('Enter a future date and an explicit start and end time.');
    const hours = getService(draft.serviceType)?.hours;
    if (correction && hours && proposedRange && (draft.selectedDate !== b.selectedDate || draft.selectedTime !== b.selectedTime) &&
      Date.parse(proposedRange.end) - appointmentStart < hours * 3600000) throw new Problem('The new time must accommodate the corrected service’s standard duration.');
    const customDeadline = input.expirationEastern !== undefined && input.expirationEastern !== '';
    const deadline = customDeadline ? parseEasternDeadline(input.expirationEastern) : Math.min(Date.now() + PROPOSAL_VALIDITY_MS, appointmentStart);
    if (!(deadline > Date.now() && deadline <= appointmentStart)) throw new Problem('Enter a valid, unambiguous Eastern expiration after now and no later than the proposed start time.');
    if (!mailbox(b.email)) throw new Problem('Enter a valid applicant email before sending a proposal.');
    const previousOffer: StoredProposal | undefined = b.proposal;
    const remarks = trim(input.remarks, 1200);
    if (previousOffer?.status === 'awaiting' && Date.parse(previousOffer.expiresAt) > Date.now() &&
      previousOffer.serviceType === draft.serviceType &&
      (!correction || previousOffer.correction?.originalTestDate === draft.originalTestDate &&
        previousOffer.correction?.retestCertificationType === draft.retestCertificationType &&
        previousOffer.correction?.portionsRemaining === draft.portionsRemaining) &&
      termsSignature(previousOffer) === termsSignature(draft) && remarks === previousOffer.remarks &&
      (customDeadline ? Date.parse(previousOffer.expiresAt) === deadline : !previousOffer.customDeadline)) {
      const prior = lastMessage(b, previousOffer.version > 1 ? 'revised-proposal' : 'proposal');
      if (prior?.status === 'unverified' && !b.reviewedCommunications?.includes(prior.id)) {
        throw new Problem('Review the unverified proposal send before requesting another copy.', 409);
      }
      if (prior?.status === 'accepted' || (prior && Date.now() - Date.parse(prior.at) < 30000)) return result(c, b, prior);
    }
    const problem = await confirmationProblem(draft, b.status === AWAITING_RESCHEDULE ? undefined : b.calendarEventId);
    if (problem) throw new Problem(problem.error, problem.status);
    if (deadline <= Date.now()) throw new Problem('The proposal deadline has already passed. Choose a later expiration.');
    const origin = publicOrigin();
    const token = newToken();
    const version = (b.proposal?.version ?? 0) + 1;
    const terms: ProposalTerms = { selectedDate: draft.selectedDate, selectedTime: draft.selectedTime, approvedLocation: draft.approvedLocation,
      examFee: draft.examFee, travelFeeCents: draft.travelFeeCents };
    archiveProposal(b, 'superseded');
    b.proposal = { ...terms, version, tokenHash: await digest(token), serviceType: draft.serviceType, recipient: b.email, actionId: input.actionId,
      ...(correction && { correction: { from: b.serviceType, originalTestDate: draft.originalTestDate,
        retestCertificationType: draft.retestCertificationType, portionsRemaining: draft.portionsRemaining } }),
      status: 'awaiting', remarks, customDeadline, expiresAt: new Date(deadline).toISOString() };
    logHistory(b, 'Appointment Proposal Created', `Version ${version}; appointment status unchanged.`);
    await persist(id, b);
    const entry = await dispatch(b, id, version > 1 ? 'revised-proposal' : 'proposal', String(version), {
      proposal: b.proposal, reviewUrl: `${origin}/appointment-proposal#${id}.${version}.${token}`,
      previous: previousOffer?.recipient === b.email && previousOffer?.serviceType === b.serviceType ? mailTerms(previousOffer, true) : undefined,
    });
    return result(c, b, entry);
  }));

  app.post(`${api}/appointment-proposal`, guarded(async c => {
    const input = await body(c);
    const id = trim(input.bookingId, 128);
    const token = trim(input.token, 64);
    if (!validId.test(id) || !tokenPattern.test(token) || !Number.isSafeInteger(input.version) || !['view', 'accept', 'decline'].includes(input.action)) {
      throw new Problem('This proposal link is not available.', 410);
    }
    const tokenHash = await digest(token);
    const verify = async () => {
      const booking = await kv.get(id);
      const proposal: StoredProposal | undefined = booking?.proposal;
      if (!proposal || !canReviewProposal(booking) || (booking.status === AWAITING_RESCHEDULE && proposal.applied) || proposal.version !== input.version ||
        proposal.tokenHash !== tokenHash || (proposal.correction?.from ?? proposal.serviceType) !== booking.serviceType || proposal.recipient !== booking.email ||
        !['awaiting', 'accepted', 'declined'].includes(proposal.status) ||
        !(Date.parse(proposal.expiresAt) > Date.now()) || !isFuture(proposal)) throw new Problem('This proposal link has expired or is no longer current. Contact Ryan if you need an updated link.', 410);
      return { booking, proposal };
    };
    if (input.action === 'view') return c.json({ proposal: proposalPublic((await verify()).proposal) });
    await verify();
    return await lease(id, async () => {
      const { booking, proposal } = await verify();
      if (proposal.status !== 'awaiting') throw new Problem('A response to this proposal has already been recorded.', 409);
      proposal.status = input.action === 'accept' ? 'accepted' : 'declined';
      proposal.respondedAt = timestamp();
      logHistory(booking, proposal.status === 'accepted' ? 'Proposal Accepted' : 'Proposal Declined', `Applicant responded to version ${proposal.version}. Booking status unchanged.`);
      await persist(id, booking);
      await dispatch(booking, id, proposal.status === 'accepted' ? 'proposal-accepted' : 'proposal-declined', String(proposal.version), { proposal });
      return c.json({ proposal: proposalPublic(proposal) });
    });
  }));

  app.post(`${root}/:id/zoom`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    requireUpcoming(b);
    if (b.appointmentMode !== 'remote' || !getService(b.serviceType)?.remote) throw new Problem('Zoom details are only for eligible Remote Technology appointments.');
    const input = await body(c);
    checkVersion(b, input.expectedVersion);
    if (input.action === 'save') {
      const candidate = trim(input.zoomLink, 2000);
      if (candidate) {
        let zoom: URL;
        try { zoom = new URL(candidate); } catch { throw new Problem('Enter a valid Zoom joining link.'); }
        if (zoom.protocol !== 'https:' || zoom.username || zoom.password || zoom.port ||
          !/(^|\.)(zoom\.us|zoomgov\.com)$/.test(zoom.hostname) ||
          !/^\/(?:j|my|wc\/join)\/[^/]+\/?$/.test(zoom.pathname)) throw new Problem('Enter an HTTPS Zoom joining link.');
      }
      const instructions = trim(input.zoomInstructions, 1200);
      if (candidate !== (b.zoomLink ?? '') || instructions !== (b.zoomInstructions ?? '')) {
        b.zoomLink = candidate; b.zoomInstructions = instructions; b.zoomVersion = (b.zoomVersion ?? 0) + 1;
        delete b.zoomSentRevision;
        logHistory(b, 'Zoom Details Saved', 'Meeting details updated without sending an applicant email.');
        await persist(id, b);
      }
      return result(c, b);
    }
    if (input.action !== 'send' || !b.zoomLink) throw new Problem('Save a Zoom joining link before sending details.');
    if (!notificationRequested(input)) throw new Problem('Use Save Zoom Details to update the record without sending an email.');
    const entry = await dispatch(b, id, 'zoom', `${b.revision ?? 0}-${b.zoomVersion ?? 0}`);
    if (entry.status === 'accepted' && b.zoomSentRevision !== (b.revision ?? 0)) { b.zoomSentRevision = b.revision ?? 0; await persist(id, b); }
    return result(c, b, entry);
  }));

  app.post(`${root}/:id/resend`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    const input = await body(c);
    const { type, actionId, expectedVersion } = input;
    if (!notificationRequested(input)) throw new Problem('No email was sent. Confirm the resend action to send another copy.');
    checkVersion(b, expectedVersion);
    if (!uuid.test(actionId ?? '')) throw new Problem('A resend action ID is required.');
    const eligible: MessageType[] = key !== id || b.status === 'cancelled' ?
      (b.closeType && b.latestNotificationType === b.closeType && (b.closeType === 'decline' || isFuture(b) || (b.postponement && !b.selectedDate)) ? [b.closeType] : []) :
      b.status === AWAITING_RESCHEDULE ? ['postponement', ...(b.latestNotificationType === 'pending-update' ? ['pending-update' as const] : [])] : b.status === 'pending' ? ['receipt', 'pending-update', 'request-alert'] : b.status === 'confirmed' && isFuture(b) ?
        ['confirmation', 'reschedule', 'reminder', ...(b.appointmentMode === 'remote' && b.zoomLink ? ['zoom' as const] : [])] : [];
    if (!eligible.includes(type)) throw new Problem('That message is not applicable to the current booking.', 409);
    const latest = lastMessage(b, type);
    if (latest?.status === 'unverified' && !b.reviewedCommunications?.includes(latest.id)) throw new Problem('Review the unverified send before intentionally resending.', 409);
    const recentlyResent = latest?.id.includes('/resend-') && Date.now() - Date.parse(latest.at) < 30000;
    const revision = b.latestNotificationType === type ? latestNotificationRevision(b) : b.revision ?? 0;
    const entry = recentlyResent ? latest : await dispatch(b, key, type, `${revision}/resend-${actionId}`,
      { ...(b.notificationChange?.type === type && b.notificationChange?.revision === revision ? b.notificationChange : {}),
        notice: type === 'receipt' ? activeNotice(await getOperationsSettings()) ?? undefined : undefined });
    if (type === 'zoom' && entry?.status === 'accepted' && b.zoomSentRevision !== (b.revision ?? 0)) { b.zoomSentRevision = b.revision ?? 0; await persist(key, b); }
    return result(c, b, entry);
  }));

  for (const route of ['send-message', 'contact']) app.post(`${api}/${route}`, guarded(async c => {
    const input = await body(c);
    const kind = route === 'contact' ? 'contact' : input.kind === 'preparation-feedback' ? 'feedback' : 'chat';
    const name = trim(input.name);
    const email = mailbox(input.email);
    const message = trim(input.message, 8000);
    const phone = trim(input.phone);
    if (!message || (kind !== 'feedback' && (!name || !email)) || (kind === 'contact' && !phone) ||
      (kind === 'feedback' && trim(input.email) && !email)) throw new Problem('Enter a message and valid contact information where required.');
    const sent = await sendEnvelope(renderWebsiteMessage(kind, { name, email, phone, message, subject: trim(input.subject) }));
    if (!sent.ok) throw new Problem('The message could not be sent. Please try again.', 503);
    return c.json({ success: true });
  }));
}

export { safeBooking };
