import { category, displayServiceId, formatLabel, locationName, requestedLocation, savedMeetingLocation, serviceName, statusLabel, type Booking } from './admin-data';
import { bookingRange, easternTime, isDate, ZONE } from './supabase/functions/server/scheduling';

export const calendarViews = ['Day', 'Week', 'Month', 'List'] as const;
export type CalendarView = typeof calendarViews[number];
export type CalendarMode = Exclude<CalendarView, 'List'>;
export type CalendarSeed = { date?: string; time?: string };
export type BusyBlock = { start: string; end: string; allDay?: boolean };
export type CalendarFilters = typeof defaultCalendarFilters;
export const defaultCalendarFilters = { confirmed: true, pending: true, practical: true, admin: true, follow: true, remote: true, closed: false, busy: true };
const shortNames: Record<string, string> = {
  'pp-initial-asel': 'Private ASEL', 'pp-initial-amel': 'Private AMEL', 'pp-added-class': 'Private Added Rating',
  'ir-airplane': 'Instrument', 'cp-initial-asel': 'Commercial ASEL', 'cp-initial-amel': 'Commercial AMEL', 'cp-added-class': 'Commercial Added Rating',
  'retest-flight-only': 'Retest', 'retest-ground-flight': 'Retest', continuation: 'Continuation',
  'cfi-renewal': 'Flight Instructor Renewal', military: 'Military Competency',
};
export const shortService = (b: Booking) => shortNames[displayServiceId(b.serviceType)] || serviceName(b.serviceType);
export const serviceKind = (b: Booking) => category(b) === 'Administrative' ? 'admin' : ['Retest', 'Continuation'].includes(category(b)) ? 'follow' : 'practical';
export const closed = (b: Booking) => ['completed', 'cancelled'].includes(b.status);
export const remote = (b: Booking) => formatLabel(b) === 'Remote Technology' || (b.status === 'pending' && b.requestedAppointmentMode === 'remote');
export const calendarLocation = (b: Booking) => remote(b) ? (b.status === 'pending' ? 'Zoom requested' : 'Remote Technology · Zoom') :
  locationName(b) !== 'Unknown' ? locationName(b) : savedMeetingLocation(b) || (b.status === 'pending' && requestedLocation(b) ? `Requested: ${requestedLocation(b)}` : 'Location not recorded');
export const calendarMatch = (b: Booking, f: CalendarFilters) => !b.deletedAt &&
  (b.status === 'confirmed' ? f.confirmed : b.status === 'pending' ? f.pending : closed(b) && f.closed) && f[serviceKind(b)] && (!remote(b) || f.remote);

export const addDays = (day: string, count: number) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86400000).toISOString().slice(0, 10);
export const monday = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
const monthStart = (day: string, offset = 0) => {
  const parsed = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  parsed.setUTCMonth(parsed.getUTCMonth() + offset);
  return parsed.toISOString().slice(0, 10);
};
export const moveDate = (date: string, mode: CalendarMode, delta: number) =>
  mode === 'Month' ? monthStart(date, delta) : addDays(date, delta * (mode === 'Week' ? 7 : 1));
export function calendarPeriod(date: string, mode: CalendarMode) {
  const start = mode === 'Day' ? date : mode === 'Week' ? monday(date) : monday(monthStart(date));
  const end = mode === 'Day' ? addDays(date, 1) : mode === 'Week' ? addDays(start, 7) : addDays(monday(addDays(monthStart(date, 1), -1)), 7);
  const days: string[] = [];
  for (let day = start; day < end; day = addDays(day, 1)) days.push(day);
  return { start, end, days };
}
export const civilLabel = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));
const easternClock = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const clockParts = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const localMinute = (time: number) => { const [h, m] = clockParts.format(new Date(time)).split(':').map(Number); return h * 60 + m; };
export const busyLabel = (start: number, end: number) => `${easternClock.format(new Date(start))} – ${easternClock.format(new Date(end))}`;
export const clockLabel = (minutes: number) => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${minutes % 1440 >= 720 ? 'PM' : 'AM'}`;
export const startDraftTime = (time: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
  ? `${clockLabel(Number(time.slice(0, 2)) * 60 + Number(time.slice(3)))} - ` : '';

export function bookedRange(b: Booking) {
  const range = bookingRange(b.selectedDate, b.selectedTime);
  if (!range) return;
  const fields = b.selectedTime.split(' - ');
  // Legacy wall-time records cannot represent a nonexistent spring-forward hour.
  if (fields[0] !== clockLabel(localMinute(Date.parse(range.start))) || fields[1] !== clockLabel(localMinute(Date.parse(range.end)))) return;
  return range;
}
export function busyOnDay(block: BusyBlock, day: string) {
  if (!isDate(day)) return;
  const startOfDay = easternTime(day), endOfDay = easternTime(addDays(day, 1));
  const start = Math.max(Date.parse(block.start), startOfDay), end = Math.min(Date.parse(block.end), endOfDay);
  if (!(start < end)) return;
  const from = localMinute(start);
  const to = end === endOfDay ? 1440 : localMinute(end);
  return { start, end, from, to: to > from ? to : Math.min(1440, from + (end - start) / 60000), allDay: block.allDay || (start === startOfDay && end === endOfDay) };
}

export const entryLabel = (b: Booking) => `${b.name} · ${shortService(b)} · ${b.selectedTime || 'Time not recorded'} · ${calendarLocation(b)} · ${statusLabel(b)}`;

export function timelineLanes<T extends { from: number; to: number }>(entries: T[], minimum: number) {
  const output: { entry: T; lane: number; count: number }[] = [];
  let ends: number[] = [], group: typeof output = [], groupEnd = 0;
  const flush = () => output.push(...group.map(item => ({ ...item, count: ends.length })));
  for (const entry of [...entries].sort((a, b) => a.from - b.from || b.to - a.to)) {
    if (entry.from >= groupEnd) { flush(); ends = []; group = []; groupEnd = 0; }
    const end = Math.max(entry.to, entry.from + minimum);
    const available = ends.findIndex(value => value <= entry.from);
    const lane = available < 0 ? ends.length : available;
    ends[lane] = end; groupEnd = Math.max(groupEnd, end);
    group.push({ entry, lane, count: 0 });
  }
  flush();
  return output;
}
