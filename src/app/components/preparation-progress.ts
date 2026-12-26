import { preparationContentRevision } from '../reference-review';

export const certificates = {
  asel: 'Initial Private Pilot — ASEL',
  amel: 'Initial Private Pilot — AMEL',
  class: 'Additional Aircraft Class Rating',
  category: 'Additional Aircraft Category Rating',
} as const;
export const airplaneClasses = { asel: 'Airplane Single-Engine Land (ASEL)', amel: 'Airplane Multiengine Land (AMEL)' } as const;
export const qualifyingRatings = { unsure: 'Unsure — verify with my instructor', yes: 'Yes', no: 'No' } as const;
export const trainingPaths = { part61: 'Part 61', part141: 'Part 141', unsure: 'Other / Unsure' } as const;
export const appointmentTypes = {
  initial: 'First Attempt',
  retest: 'Retest Following Disapproval',
  continuation: 'Continuation Following Discontinuance',
} as const;

export type Rating = 'private-pilot' | 'instrument' | 'commercial';
export type Status = 'reviewed';
export type Progress = {
  certificate: keyof typeof certificates;
  airplaneClass: keyof typeof airplaneClasses;
  qualifyingRating: keyof typeof qualifyingRatings;
  foreignLicense: boolean;
  foreignAddress: boolean;
  instrument?: { otherRating: boolean; concurrent: boolean; device: boolean };
  commercial?: { device: boolean; noInstrument: boolean };
  training: keyof typeof trainingPaths;
  appointment: keyof typeof appointmentTypes;
  date: string;
  statuses: Record<string, Status>;
  fields: Record<string, string>;
  rows: Record<string, string[]>;
  collapsed: Record<string, boolean>;
};
export const VERSION = 1;
export const REVISION = preparationContentRevision;
export const emptyProgress = (): Progress => ({ certificate: 'asel', airplaneClass: 'asel', qualifyingRating: 'unsure', foreignLicense: false, foreignAddress: false, training: 'part61', appointment: 'initial', date: '', statuses: {}, fields: {}, rows: {}, collapsed: {} });
export const storageKey = (rating: Rating) => `dperyan.preparation.${rating}.v${VERSION}`;
export const portable = (rating: Rating, progress: Progress) => ({ format: 'dperyan-preparation', rating, version: VERSION, progress });

// Keep the existing item IDs and backup schema so earlier reviews and worksheet
// values restore as-is. Surface prior ACS codes in the consolidated field.
function restoreKnowledge(fields: Record<string, string>, rows: Record<string, string[]>, statuses: Record<string, Status>) {
  const ids = rows.knowledge ?? [];
  if (!ids.length || fields['knowledge.codes-migrated'] === 'yes') return;
  const codes = [...new Set(ids.map(id => fields[`knowledge.${id}.0`]?.trim()).filter(Boolean))];
  if (fields['knowledge.codes'] === undefined && codes.length) fields['knowledge.codes'] = codes.join('\n').slice(0, 2500);
  const review = 'endorsements.a-2-knowledge-test-deficiencies';
  if (!statuses[review] && ids.every(id => fields[`knowledge.${id}.0`]?.trim() && fields[`knowledge.${id}.review`] === 'yes' && fields[`knowledge.${id}.endorsement`] === 'yes')) {
    statuses[review] = 'reviewed';
  }
  fields['knowledge.codes-migrated'] = 'yes';
}

const consolidatedReviews: Record<string, string[]> = {
  'eligibility.knowledge-test-and-iacra-record': ['eligibility.knowledge-test', 'eligibility.knowledge-test-information'],
  'eligibility.application-pathway-and-aircraft-details': ['eligibility.application-pathway', 'eligibility.category-and-class'],
  'planning.route-and-navigation-log': ['navigation-log', 'visual-checkpoints', 'navigation-calculations', 'cruising-altitude', 'navigation-and-communications'].map(id => `planning.${id}`),
  'planning.weather-briefing-notams-and-tfrs': ['weather-briefing', 'weather-products', 'weather-hazards', 'notams-and-tfrs', 'personal-minimums', 'risk-mitigation'].map(id => `planning.${id}`),
  'planning.scenario-weight-and-balance': ['actual-aircraft-data', 'loading', 'weight-limits', 'center-of-gravity', 'scenario-feasibility'].map(id => `planning.${id}`),
  'planning.scenario-performance-and-fuel': ['takeoff-and-landing-data-told', 'density-altitude-and-runway-conditions', 'performance-margins', 'fuel-plan', 'fuel-management'].map(id => `planning.${id}`),
  'planning.actual-practical-test-flight-calculations': ['planning.actual-checkride-weight-and-balance', 'planning.examiner-weight', 'planning.actual-flight-performance'],
  'packing.flight-planning-materials-available': ['assigned-scenario-and-navigation-log', 'weather-notams-and-tfr-information', 'weight-and-balance', 'takeoff-landing-and-fuel-calculations'].map(id => `packing.${id}`),
};
function restoreConsolidatedReviews(fields: Record<string, string>, statuses: Record<string, Status>) {
  const marker = 'migration.admin-prep-checks';
  const groups = Object.entries(consolidatedReviews);
  if (fields[marker] || !groups.some(([, previous]) => previous.some(id => statuses[id]))) return;
  // A partial review can’t complete a merged item. Leave unchanged IDs and worksheet entries alone.
  for (const [id, previous] of groups) {
    if (previous.every(key => statuses[key] === 'reviewed')) statuses[id] = 'reviewed';
  }
  fields[marker] = 'yes';
}

function restoreInstrumentReviews(statuses: Record<string, Status | 'na'>, restored: Record<string, Status>) {
  const replacements: [string, string[]][] = [
    ['equipment.instrument-approach-capability', ['equipment.navigation-and-approach-capability']],
    ['planning.ifr-route-navigation-and-flight-plan', ['planning.ifr-route-and-navigation-plan', 'planning.ifr-flight-plan-information']],
  ];
  for (const [id, previous] of replacements) {
    if (previous.every(key => statuses[key] === 'reviewed')) restored[id] = 'reviewed';
    // Consume the obsolete keys so a subsequent uncheck is not undone on reload.
    for (const key of previous) delete restored[key];
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function record<T>(raw: unknown, valid: (value: unknown) => value is T): Record<string, T> | null {
  if (!object(raw)) return null;
  const entries = Object.entries(raw);
  if (entries.length > 3500 || entries.some(([key, value]) => key.length > 260 || !/^[\w.:-]+$/.test(key) || ['__proto__', 'constructor', 'prototype'].includes(key) || !valid(value))) return null;
  return Object.fromEntries(entries) as Record<string, T>;
}
const matches = <T extends object>(choices: T, value: unknown): value is keyof T =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(choices, value);

export function readPortable(raw: string, rating: Rating): Progress | null {
  if (raw.length > 1_000_000) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!object(data) || data.format !== 'dperyan-preparation' || data.rating !== rating || data.version !== VERSION || !object(data.progress)) return null;
    const { certificate, airplaneClass = 'asel', qualifyingRating = 'unsure', foreignLicense = false, foreignAddress = false, instrument, commercial, training, appointment, date, statuses, fields, rows, collapsed } = data.progress;
    if (!matches(certificates, certificate) || !matches(trainingPaths, training) || !matches(appointmentTypes, appointment) ||
      !matches(airplaneClasses, airplaneClass) || !matches(qualifyingRatings, qualifyingRating) ||
      typeof foreignLicense !== 'boolean' || typeof foreignAddress !== 'boolean' ||
      typeof date !== 'string' || (date !== '' && !dateParts(date))) return null;
    const legacyStatuses = record(statuses, (v): v is Status | 'na' => v === 'reviewed' || v === 'na');
    const validFields = record(fields, (v): v is string => typeof v === 'string' && v.length <= 2500);
    const validRows = record(rows, (v): v is string[] => Array.isArray(v) && v.length <= 60 && new Set(v).size === v.length && v.every(x => typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x)));
    const validCollapsed = record(collapsed, (v): v is boolean => typeof v === 'boolean');
    if (!legacyStatuses || !validFields || !validRows || !validCollapsed) return null;
    // A recorded applicability decision counts as a review, not as verification of compliance.
    const validStatuses: Record<string, Status> = Object.fromEntries(Object.keys(legacyStatuses).map(id => [id, 'reviewed']));
    if (rating === 'private-pilot') {
      restoreKnowledge(validFields, validRows, validStatuses);
      restoreConsolidatedReviews(validFields, validStatuses);
    }
    if (rating === 'instrument') restoreInstrumentReviews(legacyStatuses, validStatuses);
    if (rating === 'instrument' && instrument !== undefined &&
      (!object(instrument) || typeof instrument.otherRating !== 'boolean' || typeof instrument.concurrent !== 'boolean' || typeof instrument.device !== 'boolean')) return null;
    if (rating === 'commercial' && commercial !== undefined &&
      (!object(commercial) || typeof commercial.device !== 'boolean' || typeof commercial.noInstrument !== 'boolean')) return null;
    const circumstances = rating === 'instrument' && object(instrument) ? {
      instrument: { otherRating: instrument.otherRating === true, concurrent: instrument.concurrent === true, device: instrument.device === true },
    } : rating === 'commercial' && object(commercial) ? {
      commercial: { device: commercial.device === true, noInstrument: commercial.noInstrument === true },
    } : {};
    return { certificate, airplaneClass, qualifyingRating, foreignLicense, foreignAddress, training, appointment, date, statuses: validStatuses, fields: validFields, rows: validRows, collapsed: validCollapsed, ...circumstances };
  } catch {
    return null;
  }
}

export function dateParts(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const dt = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(dt.valueOf()) || dt.toISOString().slice(0, 10) !== value) return null;
  return { dt, month: dt.getUTCFullYear() * 12 + dt.getUTCMonth() };
}
const ymd = (dt: Date) => dt.toISOString().slice(0, 10);
const pretty = (dt: Date) => new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(dt);
export function addDays(value: string, days: number) {
  const start = dateParts(value);
  return start && ymd(new Date(start.dt.valueOf() + days * 86_400_000));
}
export function endOfMonthAfter(value: string, months: number) {
  const start = dateParts(value);
  return start && ymd(new Date(Date.UTC(start.dt.getUTCFullYear(), start.dt.getUTCMonth() + months + 1, 0)));
}
export function dateReminder(start: string, target: string, interval: number, mode: 'expiry' | 'days' | 'training') {
  if (!dateParts(start)) return 'Enter the source date for a comparison.';
  if (mode === 'training') {
    const first = dateParts(start)!;
    const last = dateParts(target);
    if (!last) return 'Enter the applicable application or test date above to compare calendar months.';
    const delta = last.month - first.month;
    if (delta === 0) return 'Same calendar month. Verify how the rule applies to your actual training and application or test dates with your instructor.';
    return delta > 0 && delta <= interval ? 'Entered date is within the preceding two calendar months. Verify the underlying training and records.' : 'Entered date is outside the preceding two calendar months. Verify before relying on the training.';
  }
  const deadline = (mode === 'days' ? addDays(start, interval) : endOfMonthAfter(start, interval))!;
  const timing = !dateParts(target) ? '' : target < start ? ' The planned date precedes the source date; verify both entries.' :
    target <= deadline ? ' The planned date is within this date window.' : ' The planned date is after this date window.';
  return `Calculated ${mode === 'days' ? `${interval}-day date` : 'month-end date'}: ${pretty(dateParts(deadline)!.dt)}.${timing}`;
}

export function downloadFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
