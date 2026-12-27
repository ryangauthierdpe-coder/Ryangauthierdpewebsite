import { bookingRange, easternTime, getService, isAdministrative, isDate, ZONE } from './scheduling.ts';
import type { ScenarioSnapshot } from './scenario-policy.ts';
import { resolvePracticalRating } from './applicant-resources.ts';

export const WST_NAME = 'Westerly State Airport (WST)';
export const GON_NAME = 'Groton–New London Airport (GON)';
export const WST_TERMINAL = 'Westerly State Airport Terminal, 56 Airport Road, Westerly, RI 02891';
export const ADMIN_OFFICE = "Ryan Gauthier’s Office, 58 Airport Road, Westerly, RI 02891";
export const ZOOM_LOCATION = 'Remote Technology — Zoom';
export const ZOOM_CONFIRMATION = 'Your appointment will be conducted remotely via Zoom. A meeting link and any applicable instructions will be provided separately prior to your appointment.';
export const PROPOSAL_VALIDITY_MS = 72 * 60 * 60 * 1000;
const easternClock = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function easternDateTimeInput(instant: number) {
  const { year, month, day, hour, minute } = Object.fromEntries(easternClock.formatToParts(instant).map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}T${hour}:${minute}`;
}
export function parseEasternDeadline(value: unknown) {
  const parts = typeof value === 'string' && /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!parts || !isDate(parts[1])) return NaN;
  const instant = easternTime(parts[1], Number(parts[2]) * 60 + Number(parts[3]));
  // Reject nonexistent and ambiguous wall-clock times during DST transitions.
  return easternDateTimeInput(instant) === value && ![-3600000, 3600000].some(offset => easternDateTimeInput(instant + offset) === value) ? instant : NaN;
}
export const easternTimestamp = (at: string) => new Date(at).toLocaleString('en-US', { timeZone: ZONE, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' Eastern Time';
export const ALTERNATE_NOTICE = 'Published appointment availability is based on testing at Westerly. Requests to test elsewhere are considered individually, significantly limit scheduling availability, and may require a different appointment date and additional travel fees.';
export const TRAVEL_POLICY = 'Practical tests are normally conducted at Westerly State Airport (WST), and applicants should plan accordingly. Due to scheduling constraints, practical tests at other airports are accommodated only in exceptional circumstances. Requesting an alternate location will significantly limit appointment availability and may incur additional travel fees.';
export const ADMIN_LOCATION_POLICY = `In-person administrative appointments are held at ${ADMIN_OFFICE}. Eligible Remote Technology appointments are conducted via Zoom; joining details are sent separately.`;
export const POLICY_PATH = '/faq#booking-policies';
export const PRACTICAL_TEST_PAYMENT = 'Cash is preferred; a certified cashier’s check is accepted. Personal checks and credit cards are not accepted for practical tests.';
export const FOLLOW_UP_EMAIL = 'If you have not received a response within two business days, please feel free to contact me.';
export const requestedWithoutTravelFee = (airport: string) => /\b(?:[KP]?(?:WST|GON)|westerly state airport|groton(?:[– -]+new london)? airport)\b/i.test(airport);

export type GonMeeting = { address: string; instructions: string };
export type ApprovedLocation = { kind: 'WST' | 'GON' | 'other'; airport: string; address: string; instructions: string; additionalInstructions?: string };
export type ProposalTerms = { selectedDate: string; selectedTime: string; approvedLocation: ApprovedLocation; examFee: string; travelFeeCents: number };
export type ProposalStatus = 'awaiting' | 'accepted' | 'declined' | 'withdrawn' | 'superseded';
export type ProposalView = ProposalTerms & { version: number; status: ProposalStatus; remarks: string; expiresAt: string; respondedAt?: string; correctedService?: string };
export const AWAITING_RESCHEDULE = 'awaiting-reschedule';
export const postponementReasons = { weather: 'Weather', aircraft: 'Aircraft / Maintenance', applicant: 'Applicant Request', examiner: 'Examiner Availability', other: 'Other' } as const;
export type Postponement = { at: string; reason: keyof typeof postponementReasons; notes: string; selectedDate: string; selectedTime: string; calendarEventId?: string; revision: number };
export const postponedCalendarRemoval = (b: { status: string; postponement?: Postponement; selectedDate: string; calendarEventId?: string; calendarSync?: { status: string } }) =>
  !!b.postponement && (b.status === AWAITING_RESCHEDULE || (b.status === 'cancelled' && !b.selectedDate)) &&
  (!!b.calendarEventId || b.calendarSync?.status === 'failed');
export type MessageType = 'request-alert' | 'receipt' | 'proposal' | 'revised-proposal' | 'proposal-accepted' | 'proposal-declined' | 'confirmation' | 'pending-update' | 'reschedule' | 'postponement' | 'decline' | 'cancellation' | 'reminder' | 'zoom' | 'scenario';
export type Communication = { id: string; type: MessageType; recipient: string; at: string; status: 'not-sent' | 'unverified' | 'accepted' | 'failed' | 'fallback' | 'external'; reason?: string; fallbackToRyan?: boolean; providerId?: string; scenario?: ScenarioSnapshot };
export const EMAIL_SKIPPED = 'Email was not requested.';
export const latestNotificationRevision = (b: { latestNotificationRevision?: number; latestNotificationType?: MessageType; postponement?: Postponement; revision?: number }) =>
  b.latestNotificationRevision ?? (b.latestNotificationType === 'postponement' ? b.postponement?.revision : b.revision) ?? 0;
export const messageLabels: Record<MessageType, string> = {
  'request-alert': 'Internal Request Alert', receipt: 'Request Acknowledgment', proposal: 'Appointment Proposal',
  'revised-proposal': 'Revised Appointment Proposal', 'proposal-accepted': 'Proposal Accepted', 'proposal-declined': 'Proposal Declined',
  confirmation: 'Appointment Confirmation', 'pending-update': 'Pending Request Update', reschedule: 'Appointment Update',
  postponement: 'Appointment Postponement', decline: 'Request Decline', cancellation: 'Cancellation', reminder: 'Appointment Reminder', zoom: 'Zoom Meeting Details', scenario: 'Practical Test Scenario',
};

export const boundedText = (value: unknown, max = 180) => typeof value === 'string' ? value.trim().slice(0, max) : '';
export const serviceFeeCents = (value: unknown): number | undefined => {
  if (typeof value !== 'number' && typeof value !== 'string') return undefined;
  const input = String(value).trim().replace(/^\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(input)) return undefined;
  const cents = Math.round(Number(input.replace(/,/g, '')) * 100);
  return Number.isSafeInteger(cents) && cents <= 100000000 ? cents : undefined;
};
export const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
export const serviceLabel = (id: string) => getService(id)?.name ?? (id === 'atp' ? 'ATP Limitation Removal' : id);
export const appointmentDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York',
});
type CalendarBooking = { name?: string; serviceType: string; retestCertificationType?: string; retestCertType?: string; selectedDate: string; selectedTime: string; location?: string; approvedLocation?: ApprovedLocation; appointmentMode?: string; verifiedLegacyLocation?: boolean };
export const usesAdministrativeLocation = (serviceType: string) => isAdministrative(serviceType) || serviceType === 'atp';
export function locationReady(booking: CalendarBooking) {
  if (!boundedText(booking.location)) return false;
  if (booking.appointmentMode === 'remote') return usesAdministrativeLocation(booking.serviceType) && booking.location === ZOOM_LOCATION;
  return usesAdministrativeLocation(booking.serviceType)
    ? booking.location === ADMIN_OFFICE || booking.verifiedLegacyLocation === true
    : Boolean(booking.approvedLocation || booking.verifiedLegacyLocation);
}
export function calendarTitle(booking: Pick<CalendarBooking, 'name' | 'serviceType' | 'retestCertificationType' | 'retestCertType'>) {
  const { serviceType } = booking;
  const name = boundedText(booking.name, 180).replace(/[\s\u0000-\u001f\u007f]+/g, ' ');
  const follow = serviceType === 'continuation' ? 'Continuation' : serviceType.startsWith('retest-') ? 'Retest' : '';
  const rating = follow ? resolvePracticalRating(booking.retestCertificationType, booking.retestCertType) : resolvePracticalRating(serviceType);
  const adminLabels: Record<string, string> = { foreign: 'Foreign-Based Private Pilot', sic: 'SIC Type Rating' };
  const service = rating ? serviceLabel(rating).replace(/Airplane Single Engine Land \(ASEL\)$/, 'ASEL').replace(/Airplane Multiengine Land \(AMEL\)$/, 'AMEL') :
    follow ? '' : adminLabels[serviceType] ?? serviceLabel(serviceType);
  return [name || 'Applicant Name Not Recorded', service, follow || (usesAdministrativeLocation(serviceType) ? '' : 'Practical Test')].filter(Boolean).join(' - ');
}
export function calendarInstructions(booking: CalendarBooking) {
  return booking.appointmentMode === 'remote' ? ZOOM_CONFIRMATION : booking.approvedLocation?.instructions || '';
}
export function applicantCalendarUrl(booking: CalendarBooking) {
  const range = bookingRange(booking.selectedDate, booking.selectedTime);
  if (!range || !locationReady(booking) || !booking.location) return '';
  const stamp = (value: string) => value.replace(/[-:]|\.\d{3}/g, '');
  const query = new URLSearchParams({
    action: 'TEMPLATE', text: calendarTitle(booking), dates: `${stamp(range.start)}/${stamp(range.end)}`,
    details: [calendarInstructions(booking), 'Questions: RyanGauthierDPE@gmail.com · 860-912-3283'].filter(Boolean).join('\n'),
    location: booking.location, ctz: 'America/New_York',
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}
