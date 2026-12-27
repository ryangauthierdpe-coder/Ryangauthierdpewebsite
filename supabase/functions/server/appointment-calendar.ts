import { getGoogleAccessToken } from './google-auth.tsx';
import { calendarInstructions, calendarTitle, locationReady, postponedCalendarRemoval } from './appointment-policy.ts';
import { bookingRange, ZONE } from './scheduling.ts';

async function calendarRoot(bookingId: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bookingId));
  return `dpe${Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')}`;
}
export async function stableCalendarId(bookingId: string, generation = 0) {
  return `${await calendarRoot(bookingId)}${generation ? generation.toString(16) : ''}`;
}

export async function inspectLinkedEvent(id: string, now: number) {
  const calendar = Deno.env.get('GOOGLE_CALENDAR_ID');
  const email = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  const key = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
  if (!calendar || !email || !key) throw new Error('Calendar is not configured.');
  const token = await getGoogleAccessToken(email, key);
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar)}`;
  const get = (url: string) => fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
  const response = await get(`${base}/events/${encodeURIComponent(id)}`);
  // A 404 can also mean the service account cannot access the calendar.
  if (response.status === 404 || response.status === 410) {
    if (!(await get(`${base}?fields=id`)).ok) throw new Error('Calendar access could not be verified.');
    return 'not-found';
  }
  if (!response.ok) throw new Error('Calendar event could not be checked.');
  const event = await response.json();
  if (event.status === 'cancelled') return 'not-found';
  const end = Date.parse(event.end?.dateTime ?? '');
  if (event.recurrence?.length || event.recurringEventId || event.transparency === 'transparent' || !Number.isFinite(end)) return 'unresolved';
  return end > now ? 'current' : 'past';
}

export class CalendarTitleError extends Error {}
export async function updateLinkedCalendarTitle(booking: Parameters<typeof calendarTitle>[0] & { calendarEventId: string }) {
  const calendar = Deno.env.get('GOOGLE_CALENDAR_ID');
  const email = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  const key = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
  if (!calendar || !email || !key) throw new CalendarTitleError('Google Calendar is not configured.');
  const token = await getGoogleAccessToken(email, key);
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar)}/events/${encodeURIComponent(booking.calendarEventId)}`;
  const headers = { Authorization: `Bearer ${token}` };
  const existing = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  if (!existing.ok) throw new CalendarTitleError([404, 410].includes(existing.status) ? 'The linked Google Calendar event was not found or is not accessible.' : 'Google Calendar could not verify the linked event.');
  const event = await existing.json();
  if (event.status === 'cancelled' || event.recurrence?.length || event.recurringEventId || !(Date.parse(event.start?.dateTime ?? '') > Date.now())) {
    throw new CalendarTitleError('The linked event is not a single upcoming appointment. No title was changed.');
  }
  const summary = calendarTitle(booking);
  if (event.summary === summary) return false;
  if (typeof event.etag !== 'string' || !event.etag) throw new CalendarTitleError('Google Calendar did not return an event version. No title was changed.');
  const response = await fetch(`${url}?sendUpdates=none`, {
    method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json', 'If-Match': event.etag },
    body: JSON.stringify({ summary }), signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new CalendarTitleError(response.status === 412 ? 'The Calendar event changed during the update. Review it before retrying.' : 'Google Calendar did not accept the title update.');
  return true;
}

export async function synchronizeCalendar(booking: any, remove: boolean) {
  const now = new Date().toISOString();
  const configuredCalendar = Deno.env.get('GOOGLE_CALENDAR_ID');
  const email = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  const key = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
  // Keep a stable Google-compatible identifier, including if a POST succeeded
  // remotely but the response or the following KV write did not reach us.
  const id = booking.calendarEventId || await stableCalendarId(booking.bookingId, booking.calendarGeneration);
  if (remove && !booking.calendarEventId && !booking.calendarSync) return;
  if (!configuredCalendar || !email || !key) throw new Error('Calendar is not configured.');
  const token = await getGoogleAccessToken(email, key);
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(configuredCalendar)}/events`;
  const url = `${base}/${encodeURIComponent(id)}?sendUpdates=none`;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const request = (target: string, method: string, body?: object) => fetch(target, {
    method, headers, signal: AbortSignal.timeout(8000), ...(body && { body: JSON.stringify(body) }),
  });
  if (remove) {
    const response = await request(url, 'DELETE');
    if (!response.ok && ![404, 410].includes(response.status)) throw new Error('Google Calendar did not remove the event.');
    if (!response.ok && postponedCalendarRemoval(booking) && (await inspectLinkedEvent(id, Date.now())) !== 'not-found') {
      throw new Error('Calendar event removal could not be verified.');
    }
    delete booking.calendarEventId;
    booking.calendarSync = { status: 'synced', at: now };
    return;
  }
  const range = bookingRange(booking.selectedDate, booking.selectedTime);
  if (!range) throw new Error('The appointment needs an exact date and time.');
  const verifiedLocation = locationReady(booking);
  const event = {
    summary: calendarTitle(booking),
    ...(verifiedLocation && {
      description: [calendarInstructions(booking), `Appointment record: ${booking.bookingId}`].filter(Boolean).join('\n\n'),
      location: booking.location,
    }),
    start: { dateTime: range.start, timeZone: ZONE },
    end: { dateTime: range.end, timeZone: ZONE },
    reminders: { useDefault: false, overrides: [{ method: 'email', minutes: 1440 }, { method: 'popup', minutes: 60 }] },
  };
  let response = await request(url, 'PATCH', event);
  if ([404, 410].includes(response.status)) {
    if (!verifiedLocation) throw new Error('Verify the meeting location before creating a replacement event.');
    // A deleted Google event can leave a tombstone. Try the stable ID first,
    // then a new tracked deterministic ID for the current calendar generation.
    const create = async (eventId: string) => {
      booking.calendarEventId = eventId;
      const inserted = await request(`${base}?sendUpdates=none`, 'POST', { ...event, id: eventId });
      return inserted.status === 409
        ? request(`${base}/${encodeURIComponent(eventId)}?sendUpdates=none`, 'PATCH', event)
        : inserted;
    };
    response = await create(booking.calendarEventId || id);
    if ([404, 410].includes(response.status)) {
      booking.calendarGeneration = (booking.calendarGeneration ?? 0) + 1;
      const replacement = await stableCalendarId(booking.bookingId, booking.calendarGeneration);
      response = await create(replacement);
    }
  }
  if (!response.ok) throw new Error('Google Calendar did not save the event.');
  const result = await response.json();
  booking.calendarEventId = result.id || booking.calendarEventId || id;
  booking.calendarSync = { status: 'synced', at: now };
}
