import { availableSlots, bookingRange, easternDate, easternTime, hasOpenTime, isDate, overlaps, unambiguousEasternTime, type BusyRange } from './scheduling.ts';

export type Hours = { start: string; end: string };
export type Audience = 'public' | 'examiner';
export type WeeklyDay = Hours & { enabled: boolean; audience?: Audience };
export type RuleKind = 'block' | 'partial' | 'vacation' | 'open' | 'hours';
export type DateRule = Hours & { id: string; kind: RuleKind; from: string; to: string; description: string; audience?: Audience };
export type AvailabilityPolicy = { version: string; weekly: (WeeklyDay | null)[]; rules: DateRule[] };
export type PublishedDay = { day: string; slots: { label: string }[]; hasAvailability: boolean };
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const RULE_LABELS: Record<RuleKind, string> = {
  block: 'Full-Day Block', partial: 'Partial-Day Block', vacation: 'Vacation', open: 'Special Available Date', hours: 'Date-Specific Hours',
};
export const DEFAULT_HOURS: Hours = { start: '09:00', end: '17:00' };
export const AUDIENCE_LABELS = { public: 'Public Availability', examiner: 'Examiner-Only Availability', unavailable: 'Unavailable' } as const;
export const preferredWeek = (): WeeklyDay[] => Array.from({ length: 7 }, (_, day) => ({
  ...DEFAULT_HOURS, enabled: day >= 1 && day <= 5, ...(day === 1 || day === 5 ? { audience: 'examiner' as const } : {}),
}));
export const defaultPolicy = (): AvailabilityPolicy => ({ version: 'default', weekly: Array(7).fill(null), rules: [] });
export const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
export const defaultDay = (index: number): WeeklyDay => ({ ...DEFAULT_HOURS, enabled: index > 0 && index < 6 });
export const addCivilDays = (day: string, days: number) => new Date(Date.parse(day) + days * 86400000).toISOString().slice(0, 10);
const iso = (instant: number) => new Date(instant).toISOString();
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const timed = (kind: RuleKind) => kind === 'partial' || kind === 'hours';
const opening = (kind: RuleKind) => kind === 'open' || kind === 'hours';
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

// A date rule cannot select an omitted spring time or one of two autumn times
// without an offset. The same guard closes a recurring window on that transition.
export function uniqueEasternTime(day: string, time: string) {
  return unambiguousEasternTime(day, minutes(time));
}

function readHours(value: any): Hours {
  if (typeof value?.start !== 'string' || typeof value?.end !== 'string' ||
    !timePattern.test(value.start) || !timePattern.test(value.end) || value.start >= value.end) {
    throw new Error('Enter ascending start and end times on the same Eastern date.');
  }
  return { start: value.start, end: value.end };
}
function readAudience(value: unknown) {
  if (value === undefined || value === 'public') return {};
  if (value === 'examiner') return { audience: value } as const;
  throw new Error('Choose public or examiner-only availability.');
}

export function validatePolicy(value: any): Pick<AvailabilityPolicy, 'weekly' | 'rules'> {
  if (!Array.isArray(value?.weekly) || value.weekly.length !== 7 || !Array.isArray(value.rules) || value.rules.length > 200) {
    throw new Error('Enter seven weekly days and no more than 200 date rules.');
  }
  const weekly = value.weekly.map((day: any) => {
    if (day === null) return null;
    if (typeof day?.enabled !== 'boolean') throw new Error('Choose whether each weekly day is open.');
    return { ...(day.enabled ? readHours(day) : DEFAULT_HOURS), enabled: day.enabled, ...(day.enabled ? readAudience(day.audience) : {}) };
  });
  const ids = new Set<string>(), openings = new Set<string>();
  const rules = value.rules.map((rule: any): DateRule => {
    if (!(typeof rule?.kind === 'string' && Object.prototype.hasOwnProperty.call(RULE_LABELS, rule.kind)) ||
      typeof rule.id !== 'string' || !/^[a-zA-Z0-9-]{1,50}$/.test(rule.id) || ids.has(rule.id) ||
      !isDate(rule.from) || !isDate(rule.to) || rule.from < '2000-01-01' || rule.to > '2099-12-31' || rule.to < rule.from ||
      (rule.kind !== 'block' && rule.kind !== 'vacation' && rule.from !== rule.to)) {
      throw new Error('Enter valid Eastern dates. Only full-day blocks and vacations can span multiple dates.');
    }
    const hours = timed(rule.kind) ? readHours(rule) : { start: '', end: '' };
    if (timed(rule.kind) && ![hours.start, hours.end].every(time => Number.isFinite(uniqueEasternTime(rule.from, time)))) {
      throw new Error('Choose times that occur exactly once on that date because of the daylight saving transition.');
    }
    if (opening(rule.kind)) {
      if (openings.has(rule.from)) throw new Error('Use only one special opening or date-specific hours rule per date.');
      openings.add(rule.from);
    }
    if (typeof rule.description !== 'string' || rule.description.length > 300) throw new Error('Keep the private description to 300 characters.');
    ids.add(rule.id);
    return { id: rule.id, kind: rule.kind, from: rule.from, to: rule.to, ...hours, description: rule.description.trim(), ...(opening(rule.kind) ? readAudience(rule.audience) : {}) };
  });
  return { weekly, rules };
}

export function dayPolicy(policy: AvailabilityPolicy, day: string) {
  const index = weekday(day);
  const weekly = policy.weekly[index];
  const rules = policy.rules.filter(rule => rule.from <= day && rule.to >= day);
  const special = rules.find(rule => opening(rule.kind));
  const normal = weekly ?? defaultDay(index);
  const hours = special?.kind === 'hours' ? { start: special.start, end: special.end } :
    normal.enabled ? { start: normal.start, end: normal.end } : special ? DEFAULT_HOURS : null;
  const audience: Audience | 'unavailable' = hours ? (special ? special.audience : normal.audience) ?? 'public' : 'unavailable';
  const blocks: BusyRange[] = rules.filter(rule => !opening(rule.kind)).map(rule => ({
    start: iso(rule.kind === 'partial' ? uniqueEasternTime(day, rule.start) : easternTime(day)),
    end: iso(rule.kind === 'partial' ? uniqueEasternTime(day, rule.end) : easternTime(addCivilDays(day, 1))),
  }));
  // Untouched open weekdays retain the existing separately negotiated booking policy.
  const constrained = weekly !== null || special?.kind === 'hours' || audience === 'examiner';
  return { hours, audience, rules, blocks, constrained, legacyStarts: special?.kind !== 'hours' && (!weekly || !weekly.enabled) };
}

export function policyAllowsAppointment(policy: AvailabilityPolicy, day: string, range: BusyRange) {
  const { hours, blocks, constrained } = dayPolicy(policy, day);
  if (!hours || blocks.some(block => overlaps(range, block))) return false;
  if (!constrained) return true;
  return Boolean(hours && Date.parse(range.start) >= uniqueEasternTime(day, hours.start) && Date.parse(range.end) <= uniqueEasternTime(day, hours.end));
}

export function manualDateHasCapacity(policy: AvailabilityPolicy, day: string, busy: BusyRange[], now: Date) {
  const { constrained, hours, blocks } = dayPolicy(policy, day);
  if (!hours) return false;
  const start = constrained && hours ? uniqueEasternTime(day, hours.start) : easternTime(day);
  const end = constrained && hours ? uniqueEasternTime(day, hours.end) : easternTime(addCivilDays(day, 1));
  return start < end && hasOpenTime(day, [...busy, ...blocks], now, start, end);
}

export function publicDateInWindow(day: string, now: Date, windowDays: number) {
  const today = easternDate(now);
  return isDate(day) && day >= addCivilDays(today, 5) && day <= addCivilDays(today, windowDays);
}

const timeLabel = (minute: number) => `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${minute < 720 ? 'AM' : 'PM'}`;
const asTime = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

export function publicDay(policy: AvailabilityPolicy, day: string, duration: number | undefined, busy: BusyRange[], now: Date): PublishedDay {
  const { audience } = dayPolicy(policy, day);
  return audience === 'public' ? schedulingDay(policy, day, duration, busy, now, true) : { day, slots: [], hasAvailability: false };
}

// This is private scheduling guidance; mutations still recheck the chosen interval.
export function examinerDay(policy: AvailabilityPolicy, day: string, duration: number | undefined, busy: BusyRange[], now: Date) {
  const { audience, hours, rules } = dayPolicy(policy, day);
  if (rules.some(rule => rule.kind === 'vacation' || rule.kind === 'block')) {
    return { day, slots: [], hasAvailability: false, audience: 'unavailable' as const, hours: null };
  }
  return { ...schedulingDay(policy, day, duration, busy, now, false), audience, hours };
}

function schedulingDay(policy: AvailabilityPolicy, day: string, duration: number | undefined, busy: BusyRange[], now: Date, publicOnly: boolean): PublishedDay {
  const { hours, blocks, legacyStarts } = dayPolicy(policy, day);
  const closed = { day, slots: [], hasAvailability: false };
  if (!hours) return closed;
  const start = uniqueEasternTime(day, hours.start), end = uniqueEasternTime(day, hours.end);
  if (!(start < end)) return closed;
  const conflicts = [...busy, ...blocks];
  if (duration === undefined) return { ...closed, hasAvailability: hasOpenTime(day, conflicts, now, start, end) };
  if (publicOnly && legacyStarts) {
    // Preserve the existing six-hour first-slot preference and fallback slots.
    const slots = availableSlots(day, duration, conflicts, now).map(({ label }) => ({ label }));
    return { day, slots, hasAvailability: slots.length > 0 };
  }
  const slots: { label: string }[] = [];
  for (let m = minutes(hours.start); m + duration * 60 <= minutes(hours.end); m += 60) {
    const finish = m + duration * 60;
    const label = `${timeLabel(m)} - ${timeLabel(finish)}`;
    const range = bookingRange(day, label);
    const from = uniqueEasternTime(day, asTime(m)), to = uniqueEasternTime(day, asTime(finish));
    if (range && from > +now && to - from === duration * 3600000 && Date.parse(range.start) === from &&
      Date.parse(range.end) === to && !conflicts.some(block => overlaps(range, block))) slots.push({ label });
  }
  return { day, slots, hasAvailability: slots.length > 0 };
}

export function publishedDays(policy: AvailabilityPolicy, duration: number | undefined, busy: BusyRange[], now: Date, windowDays: number) {
  const today = easternDate(now);
  return Array.from({ length: windowDays - 4 }, (_, index) => addCivilDays(today, index + 5))
    .filter(day => dayPolicy(policy, day).audience === 'public').map(day => publicDay(policy, day, duration, busy, now));
}
