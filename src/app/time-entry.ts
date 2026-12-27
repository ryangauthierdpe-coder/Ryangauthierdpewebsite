import { bookingRange } from './supabase/functions/server/scheduling';

/** Parse editable wall-clock text without applying a browser time zone. */
export function parseTimeEntry(value: string): string | undefined {
  const match = /^(\d{1,2})(?::([0-5]\d)|([0-5]\d))?\s*(am|pm)?$/i.exec(value.trim());
  if (!match) return;
  const [, h, colonMinutes, compactMinutes, period] = match;
  let hour = Number(h);
  if (period) {
    if (hour < 1 || hour > 12) return;
    hour = hour % 12 + (period.toLowerCase() === 'pm' ? 12 : 0);
  } else if (hour > 23) return;
  return `${String(hour).padStart(2, '0')}:${colonMinutes ?? compactMinutes ?? '00'}`;
}

export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const timeAt = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
export function displayTime(time: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return time;
  const [hour, minute] = time.split(':');
  const h = Number(hour);
  return `${h % 12 || 12}:${minute} ${h < 12 ? 'AM' : 'PM'}`;
}
export const quarterHours = Array.from({ length: 96 }, (_, index) => timeAt(index * 15));
export const timeRangeLabel = (start: string, end: string) => start || end ?
  `${start ? displayTime(start) : ''} - ${end ? displayTime(end) : ''}` : '';

/** Return a suggestion only if it fits the same date and actual elapsed duration. */
export function suggestedRange(date: string, start: string, hours?: number) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(start) || !hours || hours < 0 || !Number.isInteger(hours * 60)) return '';
  const end = minutesOf(start) + hours * 60;
  if (end >= 1440) return '';
  const label = timeRangeLabel(start, timeAt(end));
  if (!date) return label;
  const range = bookingRange(date, label);
  return range && Date.parse(range.end) - Date.parse(range.start) === hours * 3600000 ? label : '';
}
