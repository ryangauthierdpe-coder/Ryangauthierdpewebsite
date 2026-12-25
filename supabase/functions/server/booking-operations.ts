import type { Context, Hono } from 'npm:hono';
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as kv from './kv_store.tsx';
import { stableCalendarId, synchronizeCalendar } from './appointment-calendar.ts';
import { ADMIN_OFFICE, boundedText, GON_NAME, locationReady, parseEasternDeadline, PROPOSAL_VALIDITY_MS, serviceFeeCents, serviceLabel, usesAdministrativeLocation as adminService, WST_NAME, WST_TERMINAL, ZOOM_LOCATION, type ApprovedLocation, type Communication, type MessageType, type ProposalTerms, type ProposalView } from './appointment-policy.ts';
import { fallbackEnvelope, mailbox, renderAppointmentMail, renderWebsiteMessage, sendEnvelope } from './appointment-mail.ts';
import { combinedBusy, confirmationProblem } from './live-availability.ts';
import { availableSlots, bookingDays, bookingRange, easternDate, FOLLOW_UP_TIME, getService, hasOpenTime, isAdministrative, isDate } from './scheduling.ts';

const timestamp = () => new Date().toISOString();
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const validId = /^booking_[a-zA-Z0-9_-]{4,100}$/;
const tokenPattern = /^[a-f0-9]{64}$/;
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
async function body(c: Context) {
  const raw = await c.req.text();
  if (raw.length > 16000) throw new Problem('Request is too long.');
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
  if (error) throw new Problem('Booking operations are temporarily unavailable.', 503);
  if (!data) throw new Problem('Another action is in progress for this booking. Refresh before retrying.', 409);
  try { return await run(); }
  finally { await client.rpc('dpe_booking_lease', { ...args, p_release: true }).then(() => {}, () => {}); }
}

type StoredProposal = ProposalView & { tokenHash: string; serviceType: string; recipient: string; applied?: boolean; customDeadline?: boolean };
async function getBooking(id: string, allowTrash = false) {
  const active = await kv.get(id);
  const deleted = !active && allowTrash ? await kv.get(`deleted_${id}`) : null;
  const booking = active || deleted;
  if (!booking) throw new Problem('Booking not found.', 404);
  return { booking, key: active ? id : `deleted_${id}` };
}
function logHistory(b: any, action: string, details: string) {
  b.history = [...(b.history || []), { timestamp: timestamp(), action, details }];
}
function safeBooking(b: any) {
  const summarize = (proposal: StoredProposal) => {
    const { tokenHash: _secret, recipient: _recipient, serviceType: _service, ...view } = proposal;
    return view;
  };
  const { proposal, proposalHistory, ...rest } = b;
  return { ...rest, ...(proposal && { proposal: summarize(proposal) }), ...(proposalHistory && { proposalHistory: proposalHistory.map(summarize) }) };
}
function lastMessage(b: any, type: MessageType): Communication | undefined {
  return b.communications?.findLast((entry: Communication) => entry.type === type);
}
async function dispatch(b: any, storageKey: string, type: MessageType, key: string, enabled = true, options: Parameters<typeof renderAppointmentMail>[2] = {}) {
  const entries: Communication[] = b.communications ??= [];
  const id = `${b.bookingId}/${type}/${key}`;
  const existing = entries.find(entry => entry.id === id);
  if (existing) return existing;
  const mail = renderAppointmentMail(type, b, options);
  const hold = ['confirmation', 'reschedule', 'reminder', 'zoom'].includes(type) && !locationReady(b);
  const entry: Communication = { id, type, recipient: mail.to[0], at: timestamp(), status: enabled && !hold ? 'unverified' : 'not-sent' };
  if (hold) entry.reason = 'Verify the saved meeting location or format before notifying the applicant.';
  else if (!enabled) entry.reason = 'Email was not requested.';
  entries.push(entry);
  // Write the claim before making any provider call; never auto-repeat a claim
  // after a crash or lost response. Ryan can verify and intentionally resend.
  await kv.set(storageKey, b);
  if (!enabled || hold) return entry;
  const result = mailbox(entry.recipient)
    ? await sendEnvelope(mail, id)
    : { ok: false as const, reason: 'The recipient address is not valid.', uncertain: false, domainRejected: false };
  if (result.ok) {
    entry.status = 'accepted';
    entry.providerId = result.id;
    if (type === 'receipt') logHistory(b, 'Auto-Reply Email Sent', 'Request acknowledgment accepted by email provider.');
  } else {
    entry.status = result.uncertain ? 'unverified' : 'failed';
    entry.reason = result.reason;
    if (result.domainRejected) {
      const fallback = fallbackEnvelope(mail, type);
      if (fallback) {
        const attempt = await sendEnvelope(fallback, `${id}/fallback`);
        if (attempt.ok) {
          entry.fallbackToRyan = true;
          entry.status = type === 'request-alert' ? 'accepted' : 'fallback';
        }
      }
    }
  }
  await kv.set(storageKey, b);
  return entry;
}
function warning(entry?: Communication) {
  if (!entry || entry.status === 'accepted') return undefined;
  return entry.fallbackToRyan ? 'The applicant was not notified. A fallback copy was sent to Ryan.' : entry.reason || 'The applicant notification could not be verified.';
}
function result(c: Context, b: any, entry?: Communication) {
  return c.json({ success: true, booking: safeBooking(b), notification: entry, warning: warning(entry),
    calendarWarning: b.calendarSync?.status === 'failed' ? b.calendarSync.reason : undefined });
}
async function sync(b: any, key: string, remove: boolean) {
  if (remove && !b.calendarEventId && !b.calendarSync) return;
  if (!remove && !b.calendarEventId && locationReady(b)) b.calendarEventId = await stableCalendarId(b.bookingId, b.calendarGeneration);
  b.calendarSync = { status: 'failed', at: timestamp(), reason: 'Calendar change has not been verified. Retry synchronization.' };
  await kv.set(key, b);
  try { await synchronizeCalendar(b, remove); }
  catch { b.calendarSync.reason = 'Google Calendar could not be synchronized. Retry from the booking record.'; }
  await kv.set(key, b);
}

function approvedLocation(input: any): ApprovedLocation {
  const kind = input?.kind;
  if (!['WST', 'GON', 'other'].includes(kind)) throw new Problem('Select an examiner-approved practical test location.');
  if (kind === 'WST') return { kind, airport: WST_NAME, address: WST_TERMINAL, instructions: 'Meet in the Westerly State Airport terminal, not at Ryan’s office.' };
  const airport = kind === 'GON' ? GON_NAME : trim(input.airport);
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
function applyFields(b: any, input: Record<string, any>) {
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
    if (!getService(input.serviceType) || b.status === 'confirmed') throw new Problem('Select a valid service. A confirmed service cannot be changed directly.');
    next.serviceType = input.serviceType;
    if (input.examFee === undefined) throw new Problem('Set the booking-specific fee when changing services.');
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
  if (input.location && input.location !== b.location && input.approvedLocation === undefined) {
    // Legacy text is read-only; require explicit fields when approving a new location.
    throw new Problem('Use Examiner-Approved Testing Location to change the location.');
  }
  if (adminService(next.serviceType)) {
    if (input.approvedLocation !== undefined) throw new Problem('Administrative appointment locations are assigned by format.');
    if (formatChanged) {
      next.location = next.appointmentMode === 'remote' ? ZOOM_LOCATION : ADMIN_OFFICE;
      delete next.verifiedLegacyLocation;
      delete next.approvedLocation;
      next.travelFeeCents = 0;
    }
  } else {
    if (input.approvedLocation !== undefined) {
      next.approvedLocation = approvedLocation(input.approvedLocation);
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
  const status = input.status ?? b.status;
  if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(status)) throw new Problem('Choose a valid booking status.');
  if ((b.status === 'confirmed' && status === 'pending') || (b.status === 'pending' && status === 'completed')) {
    throw new Problem('Use cancellation for a confirmed appointment, or decline a pending request.');
  }
  if (input.applyProposal === true) {
    const p: StoredProposal | undefined = b.proposal;
    if (!p || p.status !== 'accepted' || p.applied || input.proposalVersion !== p.version) throw new Problem('This proposal has not been accepted or is no longer current.', 409);
    input = { ...input, selectedDate: p.selectedDate, selectedTime: p.selectedTime, approvedLocation: p.approvedLocation,
      examFee: p.examFee, travelFeeCents: p.travelFeeCents };
  }
  const next = applyFields(b, input);
  next.status = status;
  const statusChanged = status !== b.status;
  const contactChanged = b.email !== next.email || b.serviceType !== next.serviceType;
  const confirm = statusChanged && status === 'confirmed';
  const cancel = statusChanged && status === 'cancelled';
  if (confirm && !next.location && next.requestedLocationChoice === 'wst') {
    next.approvedLocation = approvedLocation({ kind: 'WST' });
    next.location = approvedLabel(next.approvedLocation);
  }
  const changed = appointmentSignature(next) !== appointmentSignature(b);
  const slotChanged = next.selectedDate !== b.selectedDate || next.selectedTime !== b.selectedTime;
  // An accepted reschedule offer never affects the active slot until the examiner applies it.
  if (status === 'confirmed' && (confirm || changed)) {
    if (next.appointmentMode === 'remote' && (!getService(next.serviceType)?.remote || !next.rtEligibilityVerified) && (confirm || next.appointmentMode !== b.appointmentMode)) {
      throw new Problem('Verify the applicant’s IACRA and Remote Technology eligibility in Edit Booking before confirming.');
    }
    if (confirm && !locationReady(next)) throw new Problem('Verify the meeting location or format before confirming.');
    if ((confirm || requiresProposal(next)) && serviceFeeCents(next.examFee) === undefined) throw new Problem('Set the booking-specific service fee before confirming.');
    if (requiresProposal(next) && !matchingProposal(next, next.proposal)) throw new Problem('An accepted proposal matching this location, date, time, and fees is required.', 409);
    if (confirm || slotChanged) {
      const problem = await confirmationProblem(next, b.calendarEventId);
      if (problem) throw new Problem(problem.error, problem.status);
    }
  }
  if (next.proposal && (cancel || contactChanged || (changed && !matchingProposal(next, next.proposal)))) {
    if (status !== 'confirmed' || !requiresProposal(next)) archiveProposal(next, cancel ? 'withdrawn' : 'superseded');
  }
  if (next.approvedLocation && matchingProposal(next, next.proposal) && status === 'confirmed' && (confirm || changed || input.applyProposal)) {
    next.proposal = { ...next.proposal, applied: true };
  }
  if (changed || statusChanged || contactChanged) {
    next.revision = (b.revision ?? 0) + 1;
    logHistory(next, 'Booking Updated', statusChanged ? `Status changed from ${b.status} to ${status}.` : 'Appointment details updated.');
  }
  if (status === 'cancelled' && cancel) next.closeType = b.status === 'confirmed' || b.status === 'completed' ? 'cancellation' : 'decline';
  else if (status !== 'cancelled') delete next.closeType;
  next.updatedAt = timestamp();
  const type: MessageType | undefined = confirm ? 'confirmation' : cancel ? next.closeType :
    changed && status === 'confirmed' && isFuture(next) ? 'reschedule' : changed && status === 'pending' && !statusChanged ? 'pending-update' : undefined;
  // Record a Not Sent state before external calls so a timeout does not hide pending work.
  const version = String(next.revision ?? 0);
  if (type) next.latestNotificationType = type;
  await kv.set(id, next);
  if (status === 'confirmed' && (confirm || (changed && isFuture(next)))) await sync(next, id, false);
  else if ((cancel || (b.status === 'confirmed' && status === 'pending')) && (next.calendarEventId || next.calendarSync)) await sync(next, id, true);
  const entry = type ? await dispatch(next, id, type, version, input.sendEmail !== false) : undefined;
  return result(c, next, entry);
}

function proposalPublic(p: StoredProposal) {
  return {
    version: p.version, status: p.status, service: serviceLabel(p.serviceType), selectedDate: p.selectedDate,
    selectedTime: p.selectedTime, approvedLocation: p.approvedLocation, examFee: p.examFee,
    travelFeeCents: p.travelFeeCents, remarks: p.remarks, expiresAt: p.expiresAt,
  };
}

export function registerBookingOperations(app: Hono, api: string, notice: () => string | null) {
  const root = `${api}/bookings`;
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
      if (!bookingDays().includes(selectedDate)) throw new Problem('Choose a date within the displayed booking window.');
      const now = new Date();
      let busy;
      try { busy = await combinedBusy(now, new Date(now.getTime() + 90 * 86400000)); }
      catch { throw new Problem('Live availability could not be verified. Please try again.', 503); }
      const open = service.hours === undefined ? hasOpenTime(selectedDate, busy, now) :
        availableSlots(selectedDate, service.hours, busy, now).some(slot => slot.label === draft.selectedTime);
      if (!open) throw new Problem('That appointment is no longer available. Refresh availability and choose again.', 409);
      const booking = { ...draft, bookingId: id, createdAt: timestamp(), status: 'pending', revision: 0, history: [], communications: [] };
      await kv.set(id, booking);
      await dispatch(booking, id, 'request-alert', 'intake');
      await dispatch(booking, id, 'receipt', 'intake', true, { notice: notice() ?? undefined });
      return c.json({ success: true, bookingId: id });
    });
  }));

  app.post(`${root}/manual`, guarded(async c => {
    const input = await body(c);
    const service = getService(input.serviceType);
    if (!service || !trim(input.name) || !mailbox(input.email) || !isDate(input.selectedDate) || !trim(input.selectedTime)) throw new Problem('Enter the applicant, service, date, and time.');
    const bookingId = `booking_${crypto.randomUUID()}`;
    const fee = trim(input.examFee) || (service.fee === undefined ? '' : String(service.fee));
    const start = { bookingId, serviceType: service.id, status: 'pending', appointmentMode: 'in-person', requestedAppointmentMode: 'in-person',
      ...(adminService(service.id) ? { location: ADMIN_OFFICE } : { requestedLocationChoice: 'wst' }),
      history: [], createdAt: timestamp(), revision: 0, manuallyCreated: true, isManualBooking: true };
    const booking = applyFields(start, { ...input, location: undefined, status: undefined, examFee: fee });
    await kv.set(bookingId, booking);
    return c.json({ success: true, bookingId, booking: safeBooking(booking) });
  }));

  const mutate = (run: (c: Context, id: string) => Promise<Response>) => guarded(c => {
    const id = c.req.param('id') || '';
    return lease(id, () => run(c, id));
  });
  const revise = mutate(async (c, id) => update(c, id, (await getBooking(id)).booking, await body(c)));
  app.put(`${root}/:id`, revise);
  app.put(`${root}/:id/update-full`, revise);
  app.delete(`${root}/:id`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    if (key !== id) return result(c, b);
    const before = b.status;
    let entry: Communication | undefined;
    if (before !== 'cancelled' && before !== 'completed') {
      b.status = 'cancelled'; b.revision = (b.revision ?? 0) + 1;
      b.closeType = before === 'confirmed' ? 'cancellation' : 'decline';
      b.latestNotificationType = b.closeType;
      archiveProposal(b, 'withdrawn');
      await kv.set(id, b);
      entry = await dispatch(b, id, b.closeType, String(b.revision), c.req.query('sendEmail') !== 'false');
    }
    if (b.calendarEventId || b.calendarSync?.status === 'failed') await sync(b, id, true);
    b.deletedAt = timestamp();
    logHistory(b, 'Moved to Trash', 'Appointment record moved to trash.');
    await kv.set(`deleted_${id}`, b);
    await kv.del(id);
    return result(c, b, entry);
  }));
  app.post(`${root}/:id/restore`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    if (key === id) return result(c, b);
    if (b.status === 'confirmed') {
      const problem = await confirmationProblem(b, b.calendarEventId);
      if (problem) throw new Problem(problem.error, problem.status);
    }
    delete b.deletedAt;
    b.restoredAt = timestamp();
    await kv.set(id, b);
    if (b.status === 'confirmed') await sync(b, id, false);
    await kv.del(key);
    return result(c, b);
  }));
  app.delete(`${root}/:id/permanent`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    if (key === id) throw new Problem('Move the booking to trash first.', 409);
    if (b.calendarSync?.status === 'failed') throw new Problem('Reconcile the calendar event before permanently deleting this record.', 409);
    await kv.del(key);
    return c.json({ success: true });
  }));
  app.post(`${root}/:id/calendar-sync`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    if (key === id && b.status === 'confirmed') {
      const problem = await confirmationProblem(b, b.calendarEventId);
      if (problem) throw new Problem(problem.error, problem.status);
    } else if (key === id && b.status === 'completed') throw new Problem('Completed calendar entries are not reconciled from this action.', 409);
    await sync(b, key, key !== id || b.status !== 'confirmed');
    return result(c, b);
  }));
  app.post(`${root}/:id/send-reminder`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    requireUpcoming(b);
    return result(c, b, await dispatch(b, id, 'reminder', String(b.revision ?? 0)));
  }));
  app.post(`${root}/:id/proposal`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    if (!['pending', 'confirmed'].includes(b.status)) throw new Problem('This booking cannot receive a new proposal.', 409);
    const input = await body(c);
    if (input.action === 'withdraw') {
      if (!b.proposal || b.proposal.applied) throw new Problem('There is no outstanding proposal to withdraw.', 409);
      archiveProposal(b, 'withdrawn');
      logHistory(b, 'Proposal Withdrawn', `Version ${b.proposal.version}.`);
      await kv.set(id, b);
      return result(c, b);
    }
    if (input.action !== 'send' || !uuid.test(input.actionId ?? '')) throw new Problem('Select a valid proposal action.');
    if (b.proposal?.actionId === input.actionId) return result(c, b, lastMessage(b, b.proposal.version > 1 ? 'revised-proposal' : 'proposal'));
    if (adminService(b.serviceType)) throw new Problem('Administrative appointments do not use travel proposals.');
    const draft = applyFields(b, { ...input, serviceType: undefined, email: undefined, appointmentMode: undefined });
    if (!requiresProposal(draft) || !draft.travelFeeCents || serviceFeeCents(draft.examFee) === undefined) throw new Problem('Enter the alternate airport, service fee, and positive travel fee before proposing.');
    const appointmentStart = Date.parse(bookingRange(draft.selectedDate, draft.selectedTime)?.start ?? '');
    if (!(appointmentStart > Date.now())) throw new Problem('Enter a future date and an explicit start and end time.');
    const customDeadline = input.expirationEastern !== undefined && input.expirationEastern !== '';
    const deadline = customDeadline ? parseEasternDeadline(input.expirationEastern) : Math.min(Date.now() + PROPOSAL_VALIDITY_MS, appointmentStart);
    if (!(deadline > Date.now() && deadline <= appointmentStart)) throw new Problem('Enter a valid, unambiguous Eastern expiration after now and no later than the proposed start time.');
    if (!mailbox(b.email)) throw new Problem('Enter a valid applicant email before sending a proposal.');
    const previousOffer: StoredProposal | undefined = b.proposal;
    const remarks = trim(input.remarks, 1200);
    if (previousOffer?.status === 'awaiting' && Date.parse(previousOffer.expiresAt) > Date.now() &&
      termsSignature(previousOffer) === termsSignature(draft) && remarks === previousOffer.remarks &&
      (customDeadline ? Date.parse(previousOffer.expiresAt) === deadline : !previousOffer.customDeadline)) {
      const prior = lastMessage(b, previousOffer.version > 1 ? 'revised-proposal' : 'proposal');
      if (prior?.status === 'accepted' || (prior && Date.now() - Date.parse(prior.at) < 30000)) return result(c, b, prior);
    }
    const problem = await confirmationProblem(draft, b.calendarEventId);
    if (problem) throw new Problem(problem.error, problem.status);
    if (deadline <= Date.now()) throw new Problem('The proposal deadline has already passed. Choose a later expiration.');
    const origin = publicOrigin();
    const token = newToken();
    const version = (b.proposal?.version ?? 0) + 1;
    const terms: ProposalTerms = { selectedDate: draft.selectedDate, selectedTime: draft.selectedTime, approvedLocation: draft.approvedLocation,
      examFee: draft.examFee, travelFeeCents: draft.travelFeeCents };
    archiveProposal(b, 'superseded');
    b.proposal = { ...terms, version, tokenHash: await digest(token), serviceType: b.serviceType, recipient: b.email, actionId: input.actionId,
      status: 'awaiting', remarks, customDeadline, expiresAt: new Date(deadline).toISOString() };
    logHistory(b, 'Appointment Proposal Created', `Version ${version}; appointment status unchanged.`);
    await kv.set(id, b);
    const entry = await dispatch(b, id, version > 1 ? 'revised-proposal' : 'proposal', String(version), true, {
      proposal: b.proposal, reviewUrl: `${origin}/appointment-proposal#${id}.${version}.${token}`,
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
      if (!proposal || !['pending', 'confirmed'].includes(booking.status) || proposal.version !== input.version ||
        proposal.tokenHash !== tokenHash || proposal.serviceType !== booking.serviceType || proposal.recipient !== booking.email ||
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
      await kv.set(id, booking);
      await dispatch(booking, id, proposal.status === 'accepted' ? 'proposal-accepted' : 'proposal-declined', String(proposal.version), true, { proposal });
      return c.json({ proposal: proposalPublic(proposal) });
    });
  }));

  app.post(`${root}/:id/zoom`, mutate(async (c, id) => {
    const { booking: b } = await getBooking(id);
    requireUpcoming(b);
    if (b.appointmentMode !== 'remote' || !getService(b.serviceType)?.remote) throw new Problem('Zoom details are only for eligible Remote Technology appointments.');
    const input = await body(c);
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
        await kv.set(id, b);
      }
      return result(c, b);
    }
    if (input.action !== 'send' || !b.zoomLink) throw new Problem('Save a Zoom joining link before sending details.');
    const entry = await dispatch(b, id, 'zoom', `${b.revision ?? 0}-${b.zoomVersion ?? 0}`);
    if (entry.status === 'accepted') { b.zoomSentRevision = b.revision ?? 0; await kv.set(id, b); }
    return result(c, b, entry);
  }));

  app.post(`${root}/:id/resend`, mutate(async (c, id) => {
    const { booking: b, key } = await getBooking(id, true);
    const { type, actionId } = await body(c);
    if (!uuid.test(actionId ?? '')) throw new Problem('A resend action ID is required.');
    const eligible: MessageType[] = key !== id || b.status === 'cancelled' ? [b.closeType ?? 'cancellation'] :
      b.status === 'pending' ? ['receipt', 'pending-update', 'request-alert'] : b.status === 'confirmed' && isFuture(b) ?
        ['confirmation', 'reschedule', 'reminder', ...(b.appointmentMode === 'remote' && b.zoomLink ? ['zoom' as const] : [])] : [];
    if (!eligible.includes(type)) throw new Problem('That message is not applicable to the current booking.', 409);
    const latest = lastMessage(b, type);
    const recentlyResent = latest?.id.includes('/resend-') && Date.now() - Date.parse(latest.at) < 30000;
    const entry = recentlyResent ? latest : await dispatch(b, key, type, `${b.revision ?? 0}/resend-${actionId}`, true, { notice: notice() ?? undefined });
    if (type === 'zoom' && entry?.status === 'accepted') { b.zoomSentRevision = b.revision ?? 0; await kv.set(key, b); }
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
