import { ADMINISTRATIVE_FEES, BAE_SERVICES } from './bae-services.ts';

export const ZONE = 'America/New_York';
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export const SERVICE_GROUPS = [
  { label: 'Private Pilot Certificate', items: [
    { id: 'pp-initial-asel', name: 'Private Pilot - Airplane Single Engine Land (ASEL)', fee: 950, hours: 6 },
    { id: 'pp-initial-amel', name: 'Private Pilot - Airplane Multiengine Land (AMEL)', fee: 1000, hours: 6 },
    { id: 'pp-added-class', name: 'Private Pilot - Added Category or Class Rating', fee: 850, hours: 4 },
  ] },
  { label: 'Instrument Rating', items: [
    { id: 'ir-airplane', name: 'Instrument Rating - Airplane', fee: 950, hours: 6 },
  ] },
  { label: 'Commercial Pilot Certificate', items: [
    { id: 'cp-initial-asel', name: 'Commercial Pilot - Airplane Single Engine Land (ASEL)', fee: 1000, hours: 6 },
    { id: 'cp-initial-amel', name: 'Commercial Pilot - Airplane Multiengine Land (AMEL)', fee: 1100, hours: 6 },
    { id: 'cp-added-class', name: 'Commercial Pilot - Added Category or Class Rating', fee: 850, hours: 4 },
  ] },
  { label: 'Retests and Continuations', items: [
    { id: 'retest-flight-only', name: 'Retest - Flight Portion Only' },
    { id: 'retest-ground-flight', name: 'Retest - Ground and Flight Portion' },
    { id: 'continuation', name: 'Continuation After Discontinuance' },
  ] },
  { label: 'Administrative Functions', items: [
    { id: 'foreign', name: 'Foreign Pilot', fee: ADMINISTRATIVE_FEES.foreign, hours: 1 },
    { id: 'military', name: 'Military Competency', fee: ADMINISTRATIVE_FEES.military, hours: 1, remote: true },
    { id: 'cfi-renewal', name: 'Flight Instructor Recent Experience / Renewal', fee: ADMINISTRATIVE_FEES['cfi-renewal'], hours: 1, remote: true },
    { id: 'ground-instructor', name: 'Ground Instructor', fee: ADMINISTRATIVE_FEES['ground-instructor'], hours: 1, remote: true },
    ...BAE_SERVICES.map(({ id, name, fee }) => ({ id, name, fee, hours: 1, remote: id === 'soe' })),
  ] },
] satisfies { label: string; items: Service[] }[];

interface Service { id: string; name: string; fee?: number; hours?: number; remote?: boolean }
export const getService = (id: unknown): Service | undefined =>
  SERVICE_GROUPS.reduce<Service[]>((all, group) => [...all, ...group.items], []).find(service => service.id === id);
export const isAdministrative = (id: string) => SERVICE_GROUPS[4].items.some(service => service.id === id);
export const RT_DESCRIPTION = 'Remote Technology (RT) is available for select administrative services, subject to applicable eligibility and FAA requirements.';
export const RT_REQUIREMENTS = 'RT may be used only when the application is submitted through IACRA and applicable FAA requirements are satisfied.';
export const APPOINTMENT_FORMAT = { inPerson: 'In Person', rt: 'RT', rtAvailable: 'In Person / RT Available' } as const;
export const appointmentOptions = (serviceId: string) =>
  getService(serviceId)?.remote ? APPOINTMENT_FORMAT.rtAvailable : APPOINTMENT_FORMAT.inPerson;
export const FOLLOW_UP_TIME = 'Time to be arranged';

export interface BusyRange { start: string; end: string; id?: string }

function easternParts(date: Date) {
  return Object.fromEntries(clock.formatToParts(date).map(({ type, value }) => [type, value]));
}

export function easternDate(now = new Date()) {
  const { year, month, day } = easternParts(now);
  return `${year}-${month}-${day}`;
}

export function easternTime(day: string, minutes = 0) {
  const utc = Date.parse(`${day}T00:00:00Z`) + minutes * 60000;
  if (!Number.isFinite(utc)) return NaN;
  let result = utc;
  for (let i = 0; i < 2; i++) {
    const { year, month, day, hour, minute } = easternParts(new Date(result));
    result += utc - Date.parse(`${year}-${month}-${day}T${hour}:${minute}:00Z`);
  }
  return result;
}

export function unambiguousEasternTime(day: string, minute: number) {
  if (minute >= 180) return easternTime(day, minute);
  const wall = Date.parse(`${day}T00:00:00Z`) + minute * 60000;
  if (!Number.isFinite(wall)) return NaN;
  const matches = [4, 5].map(offset => wall + offset * 3600000).filter(candidate => {
    const parts = easternParts(new Date(candidate));
    return `${parts.year}-${parts.month}-${parts.day}` === day && Number(parts.hour) * 60 + Number(parts.minute) === minute;
  });
  return matches.length === 1 ? matches[0] : NaN;
}

export function isDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export const DEFAULT_BOOKING_WINDOW = 59;
export const MAX_BOOKING_WINDOW = 120;
export function bookingDays(now = new Date(), windowDays = DEFAULT_BOOKING_WINDOW) {
  const start = Date.parse(easternDate(now));
  return Array.from({ length: Math.max(0, windowDays - 4) }, (_, index) => new Date(start + (index + 5) * 86400000))
    .filter(date => date.getUTCDay() !== 0 && date.getUTCDay() !== 6)
    .map(date => date.toISOString().slice(0, 10));
}

function timeLabel(hour: number) {
  return `${hour % 12 || 12}:00 ${hour < 12 ? 'AM' : 'PM'}`;
}

export function bookingRange(date: string, label: string) {
  if (!isDate(date) || typeof label !== 'string') return undefined;
  const match = /^([1-9]|1[0-2]):([0-5]\d) (AM|PM) - ([1-9]|1[0-2]):([0-5]\d) (AM|PM)$/.exec(label);
  if (!match) return undefined;
  const toMinutes = (h: string, m: string, period: string) => ((Number(h) % 12) + (period === 'PM' ? 12 : 0)) * 60 + Number(m);
  const start = unambiguousEasternTime(date, toMinutes(match[1], match[2], match[3]));
  const end = unambiguousEasternTime(date, toMinutes(match[4], match[5], match[6]));
  return start < end ? { start: new Date(start).toISOString(), end: new Date(end).toISOString() } : undefined;
}

export function overlaps(range: BusyRange, other: BusyRange) {
  const instant = (value: string) => isDate(value) ? easternTime(value) : Date.parse(value);
  return instant(range.start) < instant(other.end) && instant(range.end) > instant(other.start);
}

export function availableSlots(date: string, hours: number, busy: BusyRange[], now = new Date()) {
  const slots = Array.from({ length: 9 - hours }, (_, index) => {
    const start = 9 + index;
    const label = `${timeLabel(start)} - ${timeLabel(start + hours)}`;
    return { ...bookingRange(date, label)!, label };
  }).filter(slot => Date.parse(slot.start) > now.getTime() && !busy.some(range => overlaps(slot, range)));
  return hours === 6 && slots[0]?.label.startsWith('9:00 AM') ? slots.slice(0, 1) : slots;
}

export function hasOpenTime(date: string, busy: BusyRange[], now = new Date(), start = easternTime(date, 9 * 60), endOfDay = easternTime(date, 17 * 60)) {
  const parse = (value: string) => isDate(value) ? easternTime(value) : Date.parse(value);
  let cursor = Math.max(start, now.getTime());
  if (cursor >= endOfDay) return false;
  for (const interval of busy.map(({ start, end }) => [parse(start), parse(end)]).sort((a, b) => a[0] - b[0])) {
    if (interval[1] <= cursor) continue;
    if (interval[0] > cursor) return true;
    cursor = interval[1];
    if (cursor >= endOfDay) return false;
  }
  return true;
}
