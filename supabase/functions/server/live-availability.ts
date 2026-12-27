import { getGoogleAccessToken } from './google-auth.tsx';
import { bookingRange, easternDate, easternTime, getService, isDate, overlaps, type BusyRange } from './scheduling.ts';
import { bookingPage } from './booking-storage.ts';
import { addCivilDays, dayPolicy, policyAllowsAppointment } from './availability-policy.ts';
import { getAvailabilityPolicy } from './availability-storage.ts';
import { postponedCalendarRemoval } from './appointment-policy.ts';

export async function calendarBusy(start: Date, end: Date): Promise<BusyRange[]> {
  const calendar = Deno.env.get('GOOGLE_CALENDAR_ID');
  const email = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  const key = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
  if (!calendar || !email || !key) throw new Error('Calendar is not configured');
  const token = await getGoogleAccessToken(email, key);
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar)}/events`);
  url.searchParams.set('timeMin', start.toISOString());
  url.searchParams.set('timeMax', end.toISOString());
  url.searchParams.set('singleEvents', 'true');
  const busy: BusyRange[] = [];
  const pages = new Set<string>();
  const signal = AbortSignal.timeout(12000);
  do {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal });
    if (!response.ok) throw new Error('Calendar availability could not be checked');
    const data = await response.json();
    if (!data || (!Array.isArray(data.items) && !(data.items === undefined && data.kind === 'calendar#events'))) throw new Error('Invalid calendar response');
    for (const event of data.items ?? []) {
      if (event.status === 'cancelled' || event.transparency === 'transparent') continue;
      const start = event.start?.dateTime ?? event.start?.date;
      const end = event.end?.dateTime ?? event.end?.date;
      const instant = (value: unknown) => typeof value !== 'string' ? NaN : isDate(value) ? easternTime(value) :
        /T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? Date.parse(value) : NaN;
      if (!(instant(start) < instant(end))) {
        throw new Error('Invalid busy interval');
      }
      busy.push({ start, end, id: event.id });
    }
    if (!data.nextPageToken) break;
    if (typeof data.nextPageToken !== 'string' || pages.has(data.nextPageToken)) throw new Error('Invalid calendar pagination');
    pages.add(data.nextPageToken);
    url.searchParams.set('pageToken', data.nextPageToken);
  } while (true);
  return busy;
}

async function storedBusy(start: Date, end: Date, postponedHolds: boolean, bookingId?: string) {
    const confirmed: BusyRange[] = [];
    let cursor = '';
    const scope = { from: easternDate(start), to: easternDate(end), postponedHolds };
    do {
      const page = await bookingPage(false, cursor, scope);
      for (const booking of page.values) {
        if (booking.bookingId === bookingId || (postponedHolds && !postponedCalendarRemoval(booking))) continue;
        const slot = postponedHolds ? booking.postponement : booking;
        const date = slot.selectedDate;
        const range = bookingRange(date, slot.selectedTime);
        if (range) confirmed.push(range);
        else if (isDate(date)) {
          confirmed.push({ start: new Date(easternTime(date)).toISOString(), end: new Date(easternTime(date, 24 * 60)).toISOString() });
        }
      }
      cursor = page.next ?? '';
    } while (cursor);
    return confirmed;
}

export async function combinedBusy(start: Date, end: Date, bookingId?: string, calendarEventId?: string) {
  // Read confirmed records first so a transition to a removal hold cannot fall between both reads.
  const [events, stored] = await Promise.all([calendarBusy(start, end), storedBusy(start, end, false, bookingId)
    .then(async confirmed => [...confirmed, ...await storedBusy(start, end, true)])]);
  return [...events.filter(event => !calendarEventId || event.id !== calendarEventId), ...stored];
}

export async function adminCalendarBlocks(start: Date, end: Date) {
  const [calendarEvents, holds] = await Promise.all([calendarBusy(start, end), storedBusy(start, end, true)]);
  const events = [...calendarEvents, ...holds.filter(hold => !calendarEvents.some(event => overlaps(hold, event) &&
    Date.parse(event.start) <= Date.parse(hold.start) && Date.parse(event.end) >= Date.parse(hold.end)))];
  if (!events.length) return [];
  // Only suppress an event when the linked, confirmed booking represents the exact
  // same interval. A stale or orphaned link can still block the live calendar.
  const represented = new Map<string, { start: string; end: string }>();
  let cursor = '';
  do {
    const page = await bookingPage(false, cursor, { from: easternDate(start), to: easternDate(end) });
    for (const b of page.values) {
      const range = bookingRange(b.selectedDate, b.selectedTime);
      if (b.calendarEventId && range) represented.set(b.calendarEventId, range);
    }
    cursor = page.next ?? '';
  } while (cursor);
  return events.flatMap(event => {
    const allDay = isDate(event.start) && isDate(event.end);
    const from = isDate(event.start) ? easternTime(event.start) : Date.parse(event.start);
    const to = isDate(event.end) ? easternTime(event.end) : Date.parse(event.end);
    if (!(from < to)) throw new Error('Invalid Calendar busy interval');
    const linked = event.id ? represented.get(event.id) : undefined;
    if (linked && Date.parse(linked.start) === from && Date.parse(linked.end) === to) return [];
    const min = Math.max(from, +start), max = Math.min(to, +end);
    return min < max ? [{ start: new Date(min).toISOString(), end: new Date(max).toISOString(), allDay }] : [];
  });
}

export async function confirmationProblem(booking: any, ownEvent?: string, existingCalendarSync = false) {
  const range = bookingRange(booking.selectedDate, booking.selectedTime);
  if (!range) return { error: 'Enter an explicit appointment start and end time before confirming.', status: 400 as const };
  if (Date.parse(range.start) <= Date.now()) return { error: 'Choose an appointment time in the future.', status: 400 as const };
  try {
    if (!existingCalendarSync) {
      const policy = await getAvailabilityPolicy();
      if (!policyAllowsAppointment(policy, booking.selectedDate, range)) {
        return { error: 'That time is outside configured availability or overlaps an examiner block.', status: 409 as const };
      }
      const hours = getService(booking.serviceType)?.hours;
      if (hours && dayPolicy(policy, booking.selectedDate).audience === 'examiner' &&
        Date.parse(range.end) - Date.parse(range.start) < hours * 3600000) {
        return { error: `This service needs at least ${hours} ${hours === 1 ? 'hour' : 'hours'} of examiner-only availability.`, status: 409 as const };
      }
    }
    const busy = await combinedBusy(new Date(range.start), new Date(range.end), booking.bookingId, ownEvent);
    if (busy.some(interval => overlaps(range, interval))) {
      return { error: 'That appointment overlaps a confirmed booking or a busy calendar event.', status: 409 as const };
    }
  } catch {
    return { error: 'Live calendar verification is unavailable. Please try again before confirming.', status: 503 as const };
  }
}

export function busyForDay(day: string, bookingId?: string, calendarEventId?: string) {
  return combinedBusy(new Date(easternTime(day)), new Date(easternTime(addCivilDays(day, 1))), bookingId, calendarEventId);
}
