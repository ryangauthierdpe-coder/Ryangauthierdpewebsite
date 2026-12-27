import { AWAITING_RESCHEDULE, appointmentDate, EMAIL_SKIPPED, latestNotificationRevision, locationReady, postponedCalendarRemoval, serviceFeeCents, serviceLabel, usesAdministrativeLocation, WST_NAME, WST_TERMINAL, type Communication } from './appointment-policy';
import { bookingRange, easternDate, getService, isDate } from './supabase/functions/server/scheduling';
import { resolvePracticalRating } from '../../supabase/functions/server/applicant-resources';
import type { AppointmentOperationsData } from './components/appointment-operations-panel';
import { calendarIssue, slotStillRelevant } from '../../supabase/functions/server/calendar-review';
import type { ScenarioRecord, scenarioTask } from '../../supabase/functions/server/scenario-policy';
export { calendarIssue } from '../../supabase/functions/server/calendar-review';

export type Booking = AppointmentOperationsData & {
  name: string; phone?: string; iacraFtn?: string; aircraftMakeModel?: string; createdAt: string; notes?: string;
  originalTestDate?: string; retestCertificationType?: string; portionsRemaining?: string; recordVersion?: string;
  originalBookingId?: string; originalOutsideSystem?: boolean; outcome?: string; isManualBooking?: boolean; manuallyCreated?: boolean;
  history?: { timestamp: string; action: string; details: string }[];
  scenario?: ScenarioRecord;
};
export function scenarioQueueStatus(b: Pick<Booking, 'scenario'>, task: NonNullable<ReturnType<typeof scenarioTask>>) {
  if (task.needsReview) return 'Review Required';
  if (task.issued) return 'Sent';
  return b.scenario?.draft ? 'Draft Saved' : 'Not Started';
}
export const outcomes = { satisfactory: 'Satisfactory', unsatisfactory: 'Unsatisfactory', discontinued: 'Discontinued', 'administrative-completed': 'Administrative Service Completed', '': 'Not Recorded' };
export const outcomeLabel = (b: Booking) => outcomes[b.outcome as keyof typeof outcomes] ?? outcomes[''];
export const statusLabel = (b: Booking) => b.status === 'cancelled' ? (b.closeType === 'decline' ? 'Declined' : b.closeType === 'cancellation' ? 'Cancelled' : 'Closed (Type Unknown)') :
  ({ pending: 'Pending Request', confirmed: 'Confirmed', completed: 'Completed', [AWAITING_RESCHEDULE]: 'Awaiting Reschedule' }[b.status] ?? b.status);
export const formatLabel = (b: Booking) => b.appointmentMode === 'remote' ? 'Remote Technology' : b.appointmentMode === 'in-person' ? 'In Person' : 'Unknown';
export const displayServiceId = (id: string) => /^checkride(?:-|$)/.test(id) ? resolvePracticalRating(id) ?? id : id;
export const serviceName = (id: string) => id ? serviceLabel(displayServiceId(id)) : 'Unknown Service';
export const locationName = (b: Booking) => b.approvedLocation?.airport || (locationReady(b) ? b.location : undefined) || 'Unknown';
export const savedMeetingLocation = (b: AppointmentOperationsData) => b.location?.trim() || '';
export const recordedLocationOnly = (b: AppointmentOperationsData) => !b.approvedLocation && !b.requestedLocationChoice && !b.requestedAppointmentMode;
function hasUsableRecordedLocation(b: AppointmentOperationsData) {
  const saved = savedMeetingLocation(b);
  return recordedLocationOnly(b) && b.status === 'confirmed' && b.appointmentMode !== 'remote' &&
    Boolean(saved) && !/^(?:unknown|not recorded|not verified|not applicable|none|n\/?a|tbd|tba|to be (?:confirmed|determined|announced|arranged)|[-–—]+)$/i.test(saved) &&
    !/\bzoom\b|remote technology/i.test(saved);
}
export const needsConfirmedLocationReview = (b: AppointmentOperationsData) => !locationReady(b) && !hasUsableRecordedLocation(b);
export const needsZoomReview = (b: AppointmentOperationsData) => Boolean(b.zoomLink) && b.zoomSentRevision !== (b.revision ?? 0) &&
  (!recordedLocationOnly(b) || b.zoomSentRevision !== undefined || (b.revision ?? 0) > 1 || Boolean(b.postponement));
export const requestedLocation = (b: Booking) => b.requestedAirport || (b.requestedLocationChoice === 'wst' ? WST_NAME : '');
export const locationFilter = (b: Booking) => locationName(b) !== 'Unknown' ? locationName(b) : savedMeetingLocation(b) || requestedLocation(b) || 'Unknown';
export const dayLabel = (day: string) => isDate(day) ? appointmentDate(day) : 'Date Not Recorded';
export const category = (b: Booking) => usesAdministrativeLocation(b.serviceType) ? 'Administrative' :
  b.serviceType === 'continuation' ? 'Continuation' : /^retest-/.test(b.serviceType) ? 'Retest' : /-added-class$/.test(b.serviceType) ? 'Added Category or Class' :
    /^(?:pp-initial-|cp-initial-|ir-airplane$)/.test(displayServiceId(b.serviceType)) ? 'Initial Test' : 'Unknown Type';
export const rangeOf = (b: Booking) => bookingRange(b.selectedDate, b.selectedTime);
export const at = (b: Booking) => Date.parse(rangeOf(b)?.start ?? '') || Number.POSITIVE_INFINITY;
export const compareAgenda = (a: Booking, b: Booking, reverse = false) =>
  (reverse ? -1 : 1) * (String(a.selectedDate ?? '').localeCompare(String(b.selectedDate ?? '')) || (Number.isFinite(at(a)) && Number.isFinite(at(b)) ? at(a) - at(b) : 0)) ||
  Number(!Number.isFinite(at(a))) - Number(!Number.isFinite(at(b))) || String(a.name ?? '').localeCompare(String(b.name ?? ''));
export const isHistorical = (b: Booking, now: number) => ['completed', 'cancelled'].includes(b.status) ||
  (isDate(b.selectedDate) && (b.selectedDate < easternDate(new Date(now)) || Date.parse(rangeOf(b)?.end ?? '') <= now));
export const canRecordOutcome = (b: Booking, now: number) =>
  !!(getService(b.serviceType) || /^checkride(?:-|$)/.test(b.serviceType)) &&
  (b.status === 'completed' || (b.status === 'confirmed' && Date.parse(rangeOf(b)?.end ?? '') <= now));
export const canCloseOut = (b: Booking, now: number) => !b.deletedAt && b.status === 'confirmed' && canRecordOutcome(b, now);
export const recentCloseOut = (b: Booking, now: number) => canCloseOut(b, now) &&
  Date.parse(rangeOf(b)?.end ?? '') >= now - 14 * 86400000;
export function confirmedConflicts(bookings: Booking[], now: number) {
  const ranges = bookings.flatMap(b => {
    if (b.deletedAt || b.status !== 'confirmed') return [];
    const range = rangeOf(b);
    if (!range || Date.parse(range.end) <= now) return [];
    return [{ id: b.bookingId, start: Date.parse(range.start), end: Date.parse(range.end) }];
  }).sort((a, b) => a.start - b.start);
  const ids = new Set<string>();
  let latest: typeof ranges[number] | undefined;
  for (const range of ranges) {
    if (latest && range.start < latest.end) { ids.add(latest.id); ids.add(range.id); }
    if (!latest || range.end > latest.end) latest = range;
  }
  return ids;
}

export type Section = 'location' | 'zoom' | 'communications' | 'calendar' | 'summary' | 'scenario';
export const issues = [
  [AWAITING_RESCHEDULE, 'Awaiting Reschedule', 'summary'],
  ['accepted', 'Accepted Proposal', 'location'], ['calendar-linked', 'Check Linked Calendar Event', 'calendar'],
  ['notification', 'Communication Needs Review', 'communications'],
  ['pending', 'Pending Request', 'summary'], ['expired', 'Proposal Expired', 'location'], ['declined', 'Proposal Declined', 'location'],
  ['calendar', 'Calendar Sync Failed', 'calendar'], ['zoom-review', 'Review Rescheduled Zoom Details', 'zoom'],
  ['conflict', 'Overlapping Confirmed Appointments', 'summary'], ['missing-details', 'Missing Appointment Details', 'summary'],
  ['zoom-needed', 'Zoom Details Needed', 'zoom'],
  ['location', 'Verify Meeting Location', 'location'], ['overdue', 'Requested Time Has Passed', 'summary'],
] as const satisfies readonly (readonly [string, string, Section])[];
export const waiting = (b: Booking, now: number) => !b.deletedAt && ['pending', 'confirmed', AWAITING_RESCHEDULE].includes(b.status) &&
  b.proposal?.status === 'awaiting' && !b.proposal.applied && Date.parse(b.proposal.expiresAt) > now;
export const acceptedConfirmationProposal = (b: Booking) =>
  b.proposal?.status === 'accepted' && !b.proposal.applied ? b.proposal : undefined;
export function confirmationTerms(b: Booking) {
  const proposal = acceptedConfirmationProposal(b);
  const defaultWesterly = !b.location && b.requestedLocationChoice === 'wst' && !usesAdministrativeLocation(b.serviceType);
  return {
    proposal,
    defaultWesterly,
    location: proposal ? [proposal.approvedLocation.airport, proposal.approvedLocation.address].filter(Boolean).join(', ') :
      defaultWesterly ? WST_TERMINAL : savedMeetingLocation(b),
    instructions: proposal ? proposal.approvedLocation.instructions : b.approvedLocation?.instructions,
    travelFee: proposal ? proposal.travelFeeCents : b.travelFeeCents ??
      (defaultWesterly || usesAdministrativeLocation(b.serviceType) || ['WST', 'GON'].includes(b.approvedLocation?.kind ?? '') ? 0 : undefined),
  };
}
export function confirmationIssues(b: Booking, date: string, time: string, fee: string, now: number) {
  const { proposal, defaultWesterly } = confirmationTerms(b);
  const start = Date.parse(bookingRange(date, time)?.start ?? '');
  return [
    ...(!Number.isFinite(start) ? ['Enter an appointment date and an exact Eastern start and end time.'] :
      start <= now ? [proposal ? 'The accepted proposal’s time has passed. Send a revised proposal for a future time.' : 'Choose an appointment time in the future.'] : []),
    ...(serviceFeeCents(fee) === undefined ? ['Enter the booking-specific service fee, including $0 if no fee is due.'] : []),
    ...(waiting(b, now) ? ['The applicant has not accepted the travel proposal. Review or withdraw it before confirming different terms.'] :
      !proposal && b.approvedLocation?.kind === 'other' && !usesAdministrativeLocation(b.serviceType) ? ['An accepted travel proposal matching the appointment terms is required.'] :
      !proposal && !defaultWesterly && !locationReady(b) ? ['Verify the appointment location or format before confirming.'] : []),
    ...(b.status !== 'confirmed' && b.appointmentMode === 'remote' && (!getService(b.serviceType)?.remote || !b.rtEligibilityVerified || !b.iacraFtn?.trim()) ?
      ['Check the appointment format, IACRA FTN, and Remote Technology eligibility in Edit Details.'] : []),
    ...(postponedCalendarRemoval(b) ? ['Retry removal of the previous Calendar event before confirming a new date.'] : []),
  ];
}
export function communicationIssues(b: Booking) {
  const latest = new Map<string, Communication>();
  for (const entry of b.communications ?? []) latest.set(entry.type, entry);
  return [...latest.values()].filter(entry => entry.status !== 'accepted' && entry.status !== 'external' && entry.reason !== EMAIL_SKIPPED && !b.reviewedCommunications?.includes(entry.id) &&
    (!['proposal', 'revised-proposal'].includes(entry.type) ||
      (b.proposal?.status === 'awaiting' && !b.proposal.applied && entry.id.endsWith(`/${b.proposal.version}`))));
}
export function attention(b: Booking, now: number, conflicts?: ReadonlySet<string>) {
  const pending = !b.deletedAt && b.status === 'pending';
  const awaiting = !b.deletedAt && b.status === AWAITING_RESCHEDULE;
  const overdue = pending && isHistorical(b, now);
  const current = !b.deletedAt && b.status === 'confirmed' && (slotStillRelevant(b, now) || !isDate(b.selectedDate));
  const future = current && at(b) > now && Number.isFinite(at(b));
  const proposal = (pending || current || awaiting) && !b.proposal?.applied ? b.proposal : undefined;
  const calendar = calendarIssue(b, now);
  const important = (type: string) => pending || (current && ['confirmation', 'reschedule', 'reminder', 'zoom', 'proposal', 'revised-proposal', 'proposal-accepted', 'proposal-declined', 'scenario'].includes(type)) ||
    (awaiting && ['postponement', 'proposal', 'revised-proposal', 'proposal-accepted', 'proposal-declined'].includes(type)) ||
    (['decline', 'cancellation'].includes(type) && type === b.closeType);
  const version = latestNotificationRevision(b);
  const missingLatest = b.latestNotificationType && !(b.communications ?? []).some(entry => entry.type === b.latestNotificationType &&
    (entry.id.endsWith(`/${version}`) || entry.id.includes(`/${version}/resend-`)));
  return issues.filter(([id]) => ({
    [AWAITING_RESCHEDULE]: awaiting,
    accepted: proposal?.status === 'accepted', pending: pending && (overdue || !['accepted', 'declined', 'awaiting'].includes(proposal?.status ?? '')),
    calendar: calendar === 'active', 'calendar-linked': calendar === 'linked',
    conflict: current && conflicts?.has(b.bookingId),
    'missing-details': current && (!rangeOf(b) || !b.name?.trim() || !b.serviceType?.trim()),
    'zoom-review': future && b.appointmentMode === 'remote' && needsZoomReview(b),
    'zoom-needed': future && b.appointmentMode === 'remote' && !b.zoomLink,
    notification: Boolean((missingLatest && b.latestNotificationType && important(b.latestNotificationType)) || communicationIssues(b).some(entry => important(entry.type))),
    location: ((pending && !overdue && !locationReady(b) && b.requestedLocationChoice !== 'wst') ||
      (current && needsConfirmedLocationReview(b))) && !waiting(b, now) && proposal?.status !== 'accepted',
    expired: proposal?.status === 'awaiting' && Date.parse(proposal.expiresAt) <= now, declined: proposal?.status === 'declined',
    overdue,
  }[id]));
}

export function attentionGroups(bookings: Booking[], now: number, conflicts = confirmedConflicts(bookings, now)) {
  const groups = new Map<typeof issues[number][0], { issue: typeof issues[number]; list: { booking: Booking; flags: ReturnType<typeof attention> }[] }>();
  for (const booking of bookings) {
    const flags = attention(booking, now, conflicts);
    const issue = flags[0];
    if (!issue) continue;
    if (!groups.has(issue[0])) groups.set(issue[0], { issue, list: [] });
    groups.get(issue[0])!.list.push({ booking, flags });
  }
  return issues.flatMap(([id]) => {
    const group = groups.get(id);
    if (!group) return [];
    group.list.sort((a, b) => (id === AWAITING_RESCHEDULE ? (a.booking.postponement?.at ?? '').localeCompare(b.booking.postponement?.at ?? '') : 0) ||
      Number(b.flags.some(([key]) => key === 'overdue')) - Number(a.flags.some(([key]) => key === 'overdue')) ||
      compareAgenda(a.booking, b.booking));
    return [group];
  });
}

export const blankFilters = { search: '', from: '', to: '', status: '', service: '', category: '', location: '', format: '', outcome: '', issue: '' };
export type Filters = typeof blankFilters;
export const inRange = (value: string, from: string, to: string) => (!from && !to) || (isDate(value) && (!from || value >= from) && (!to || value <= to));
export const submissionDate = (b: Booking) => Number.isFinite(Date.parse(b.createdAt)) ? easternDate(new Date(b.createdAt)) : '';
export function matchesIssue(b: Booking, issue: string, now: number, conflicts?: ReadonlySet<string>) {
  if (!issue) return true;
  if (issue === 'historical-calendar') return calendarIssue(b, now) === 'historical';
  if (issue === 'awaiting-applicant') return waiting(b, now);
  const flags = attention(b, now, conflicts);
  return issue.startsWith('queue:') ? flags[0]?.[0] === issue.slice(6) : flags.some(([id]) => issue === 'any' || issue === id);
}
export function match(b: Booking, f: Filters, now: number, conflicts?: ReadonlySet<string>) {
  const search = [b.name, b.email, b.iacraFtn, b.aircraftMakeModel, b.serviceType, serviceName(b.serviceType)].join(' ').toLowerCase();
  return f.search.trim().toLowerCase().split(/\s+/).every(part => search.includes(part)) &&
    inRange(b.selectedDate, f.from, f.to) && (!f.status || b.status === f.status || statusLabel(b) === f.status) &&
    (!f.service || displayServiceId(b.serviceType) === displayServiceId(f.service)) && (!f.category || category(b) === f.category) &&
    (!f.location || locationFilter(b) === f.location) && (!f.format || formatLabel(b) === f.format) &&
    (!f.outcome || outcomeLabel(b) === f.outcome) && matchesIssue(b, f.issue, now, conflicts);
}
export function recordedAmounts(b: Booking) {
  const service = serviceFeeCents(b.examFee);
  const travel = Number.isSafeInteger(b.travelFeeCents) && b.travelFeeCents! >= 0 ? b.travelFeeCents : undefined;
  return { service, travel, total: service !== undefined && travel !== undefined ? service + travel : undefined };
}
export function scheduledHours(b: Booking) {
  const range = rangeOf(b);
  return range ? (Date.parse(range.end) - Date.parse(range.start)) / 3600000 : undefined;
}
export function csvCell(value: unknown) {
  let text = String(value ?? '');
  if (/^[\p{White_Space}\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
export function operationalCsv(bookings: Booking[]) {
  const dollars = (cents?: number) => cents === undefined ? '' : (cents / 100).toFixed(2);
  return [
    ['Appointment Date (ET)', 'Time (ET)', 'Service', 'Scheduling Status', 'Recorded Outcome', 'Approved/Verified Location', 'Requested Location', 'Format', 'Recorded Service Fee (USD)', 'Recorded Travel Fee (USD)', 'Recorded Total Fee (USD)', 'Scheduled Duration (Hours)'],
    ...bookings.map(b => {
      const { service, travel, total } = recordedAmounts(b);
      return [b.selectedDate, b.selectedTime, serviceName(b.serviceType), statusLabel(b), outcomeLabel(b), locationName(b), requestedLocation(b), formatLabel(b),
        dollars(service), dollars(travel), dollars(total), scheduledHours(b)];
    }),
  ].map(row => row.map(csvCell).join(',')).join('\r\n');
}
