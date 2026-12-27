import { bookingRange, easternDate, isDate } from './scheduling.ts';
import { postponedCalendarRemoval, type Postponement } from './appointment-policy.ts';

type CalendarRecord = {
  status: string; deletedAt?: string; selectedDate: string; selectedTime: string; calendarEventId?: string;
  calendarSync?: { status: string; at?: string; reason?: string };
  calendarReview?: { signature: string; at: string; confirmedPast?: boolean }; postponement?: Postponement;
};

export function slotStillRelevant(b: CalendarRecord, now: number) {
  const range = bookingRange(b.selectedDate, b.selectedTime);
  return range ? Date.parse(range.end) > now : isDate(b.selectedDate) && b.selectedDate >= easternDate(new Date(now));
}

export const calendarReviewSignature = (b: CalendarRecord) =>
  JSON.stringify([b.status, b.deletedAt ?? '', b.selectedDate, b.selectedTime, b.calendarEventId ?? '', b.calendarSync?.status, b.calendarSync?.at, b.calendarSync?.reason]);

export function calendarIssue(b: CalendarRecord, now: number) {
  if (!b.deletedAt && postponedCalendarRemoval(b)) return 'active';
  const current = slotStillRelevant(b, now);
  const closed = Boolean(b.deletedAt) || b.status === 'cancelled';
  const reviewed = b.calendarReview?.signature === calendarReviewSignature(b);
  if (closed && current && b.calendarEventId) return reviewed && b.calendarReview?.confirmedPast ? 'reviewed' : 'linked';
  if (b.calendarSync?.status !== 'failed' && !(closed && b.calendarEventId)) return undefined;
  if (!closed && b.status === 'confirmed' && current) return 'active';
  return reviewed ? 'reviewed' : 'historical';
}
