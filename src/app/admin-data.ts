import { appointmentDate, locationReady, serviceFeeCents, serviceLabel, usesAdministrativeLocation, WST_NAME, type Communication } from './appointment-policy';
import { bookingRange, easternDate, isDate } from './supabase/functions/server/scheduling';
import type { AppointmentOperationsData } from './components/appointment-operations-panel';

export type Booking = AppointmentOperationsData & {
  name: string; phone?: string; iacraFtn?: string; aircraftMakeModel?: string; createdAt: string; notes?: string;
  originalTestDate?: string; retestCertificationType?: string; portionsRemaining?: string; recordVersion?: string;
  originalBookingId?: string; originalOutsideSystem?: boolean; outcome?: string; isManualBooking?: boolean; manuallyCreated?: boolean;
  history?: { timestamp: string; action: string; details: string }[];
};
export const outcomes = { satisfactory: 'Satisfactory', unsatisfactory: 'Unsatisfactory', discontinued: 'Discontinued', 'administrative-completed': 'Administrative Service Completed', '': 'Not Recorded' };
export const outcomeLabel = (b: Booking) => outcomes[b.outcome as keyof typeof outcomes] ?? outcomes[''];
export const statusLabel = (b: Booking) => b.status === 'cancelled' ? (b.closeType === 'decline' ? 'Declined' : b.closeType === 'cancellation' ? 'Cancelled' : 'Closed (Type Unknown)') :
  ({ pending: 'Pending Request', confirmed: 'Confirmed', completed: 'Completed' }[b.status] ?? b.status);
export const formatLabel = (b: Booking) => b.appointmentMode === 'remote' ? 'Remote Technology' : b.appointmentMode === 'in-person' ? 'In Person' : 'Unknown';
const legacyNames: Record<string, string> = { 'checkride-ppasel': 'Private Pilot – ASEL (Legacy)', 'checkride-ppamel': 'Private Pilot – AMEL (Legacy)', 'checkride-ir': 'Instrument Rating (Legacy)', 'checkride-cpasel': 'Commercial Pilot – ASEL (Legacy)', 'checkride-cpamel': 'Commercial Pilot – AMEL (Legacy)', checkride: 'Private Pilot – ASEL (Legacy)' };
export const serviceName = (id: string) => legacyNames[id] ?? (id ? serviceLabel(id) : 'Unknown Service');
export const locationName = (b: Booking) => b.approvedLocation?.airport || (locationReady(b) ? b.location : undefined) || 'Unknown';
export const requestedLocation = (b: Booking) => b.requestedAirport || (b.requestedLocationChoice === 'wst' ? WST_NAME : '');
export const locationFilter = (b: Booking) => locationName(b) !== 'Unknown' ? locationName(b) : requestedLocation(b) || 'Unknown';
export const dayLabel = (day: string) => isDate(day) ? appointmentDate(day) : 'Date Not Recorded';
export const category = (b: Booking) => usesAdministrativeLocation(b.serviceType) ? 'Administrative' :
  b.serviceType === 'continuation' ? 'Continuation' : /^retest-/.test(b.serviceType) ? 'Retest' : /-added-class$/.test(b.serviceType) ? 'Added Category or Class' :
    /^(?:pp-initial-|cp-initial-|ir-airplane$)/.test(b.serviceType) ? 'Initial Test' : 'Unknown Type';
export const rangeOf = (b: Booking) => bookingRange(b.selectedDate, b.selectedTime);
export const at = (b: Booking) => Date.parse(rangeOf(b)?.start ?? '') || Number.POSITIVE_INFINITY;
export const compareAgenda = (a: Booking, b: Booking, reverse = false) =>
  (reverse ? -1 : 1) * (String(a.selectedDate ?? '').localeCompare(String(b.selectedDate ?? '')) || (Number.isFinite(at(a)) && Number.isFinite(at(b)) ? at(a) - at(b) : 0)) ||
  Number(!Number.isFinite(at(a))) - Number(!Number.isFinite(at(b))) || String(a.name ?? '').localeCompare(String(b.name ?? ''));
export const isHistorical = (b: Booking, now: number) => ['completed', 'cancelled'].includes(b.status) ||
  (isDate(b.selectedDate) && (b.selectedDate < easternDate(new Date(now)) || Date.parse(rangeOf(b)?.end ?? '') <= now));
export const canRecordOutcome = (b: Booking, now: number) =>
  b.status === 'completed' || (b.status === 'confirmed' && Date.parse(rangeOf(b)?.end ?? '') <= now);

export type Section = 'location' | 'zoom' | 'communications' | 'calendar' | 'summary';
export const issues = [
  ['accepted', 'Accepted Proposal', 'location'], ['pending', 'Pending Request', 'summary'],
  ['calendar', 'Calendar Sync Failed', 'calendar'], ['zoom-review', 'Review Rescheduled Zoom Details', 'zoom'],
  ['zoom-needed', 'Zoom Details Needed', 'zoom'], ['notification', 'Communication Needs Review', 'communications'],
  ['location', 'Verify Meeting Location', 'location'], ['expired', 'Proposal Expired', 'location'],
  ['declined', 'Proposal Declined', 'location'], ['overdue', 'Requested Time Has Passed', 'summary'],
] as const satisfies readonly (readonly [string, string, Section])[];
export const waiting = (b: Booking, now: number) => ['pending', 'confirmed'].includes(b.status) &&
  b.proposal?.status === 'awaiting' && !b.proposal.applied && Date.parse(b.proposal.expiresAt) > now;
export function communicationIssues(b: Booking) {
  const latest = new Map<string, Communication>();
  for (const entry of b.communications ?? []) latest.set(entry.type, entry);
  return [...latest.values()].filter(entry => entry.status !== 'accepted' && !b.reviewedCommunications?.includes(entry.id) &&
    (!['proposal', 'revised-proposal'].includes(entry.type) ||
      (b.proposal?.status === 'awaiting' && !b.proposal.applied && entry.id.endsWith(`/${b.proposal.version}`))));
}
export function attention(b: Booking, now: number) {
  const active = ['confirmed', 'pending'].includes(b.status), future = b.status === 'confirmed' && at(b) > now && Number.isFinite(at(b));
  const proposal = active && !b.proposal?.applied ? b.proposal : undefined;
  const missingLatest = b.latestNotificationType && !(b.communications ?? []).some(entry => entry.type === b.latestNotificationType &&
    (entry.id.endsWith(`/${b.revision ?? 0}`) || entry.id.includes(`/${b.revision ?? 0}/resend-`)));
  return issues.filter(([id]) => ({
    accepted: proposal?.status === 'accepted', pending: b.status === 'pending' && !['accepted', 'declined', 'awaiting'].includes(proposal?.status ?? ''),
    calendar: b.calendarSync?.status === 'failed' || Boolean(b.deletedAt && b.calendarEventId),
    'zoom-review': future && b.appointmentMode === 'remote' && !!b.zoomLink && b.zoomSentRevision !== (b.revision ?? 0),
    'zoom-needed': future && b.appointmentMode === 'remote' && !b.zoomLink,
    notification: Boolean(missingLatest || communicationIssues(b).length),
    location: active && !locationReady(b) && b.requestedLocationChoice !== 'wst' && !waiting(b, now) && proposal?.status !== 'accepted',
    expired: proposal?.status === 'awaiting' && Date.parse(proposal.expiresAt) <= now, declined: proposal?.status === 'declined',
    overdue: b.status === 'pending' && isHistorical(b, now),
  }[id]));
}

export const blankFilters = { search: '', from: '', to: '', status: '', service: '', category: '', location: '', format: '', outcome: '', issue: '' };
export type Filters = typeof blankFilters;
export const inRange = (value: string, from: string, to: string) => (!from && !to) || (isDate(value) && (!from || value >= from) && (!to || value <= to));
export const submissionDate = (b: Booking) => Number.isFinite(Date.parse(b.createdAt)) ? easternDate(new Date(b.createdAt)) : '';
export function match(b: Booking, f: Filters, now: number) {
  const search = [b.name, b.email, b.iacraFtn, b.aircraftMakeModel, b.serviceType, serviceName(b.serviceType)].join(' ').toLowerCase();
  return f.search.trim().toLowerCase().split(/\s+/).every(part => search.includes(part)) &&
    inRange(b.selectedDate, f.from, f.to) && (!f.status || b.status === f.status || statusLabel(b) === f.status) &&
    (!f.service || b.serviceType === f.service) && (!f.category || category(b) === f.category) &&
    (!f.location || locationFilter(b) === f.location) && (!f.format || formatLabel(b) === f.format) &&
    (!f.outcome || outcomeLabel(b) === f.outcome) && (!f.issue || attention(b, now).some(([id]) => f.issue === 'any' || f.issue === id));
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
