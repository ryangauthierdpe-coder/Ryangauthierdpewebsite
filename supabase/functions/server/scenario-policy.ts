import { applicantResource, resolvePracticalRating } from './applicant-resources.ts';
import { boundedText, locationReady, usesAdministrativeLocation, type ApprovedLocation, type Communication } from './appointment-policy.ts';
import { addCivilDays } from './availability-policy.ts';
import { bookingRange, easternDate } from './scheduling.ts';

export type ScenarioKind = 'private-pilot' | 'instrument' | 'commercial';
export type ScenarioDraft = {
  departure: string; destination: string; chooseAirport: boolean; purpose: string; arrival: string;
  rules: 'VFR' | 'IFR'; passengers: { weight: string; baggage: string }[];
  baggageMode: 'combined' | 'individual'; baggage: string; pilotBaggage: string; instructions: string;
};
export type ScenarioRecord = { draft?: ScenarioDraft; basis?: string; notRequired?: boolean };
export type ScenarioSnapshot = {
  basis: string; draft?: ScenarioDraft; subject?: string; html?: string; externalText?: string; externalDate?: string;
  from?: string; cc?: string[]; replyTo?: string;
};
export type ScenarioPreset = { id: string; label: string; draft: ScenarioDraft };
export type ScenarioPresets = { version: string; items: ScenarioPreset[] };
type ScenarioBooking = {
  serviceType: string; status: string; selectedDate: string; selectedTime: string; deletedAt?: string;
  name?: string; email?: string; location?: string; aircraftMakeModel?: string; appointmentMode?: string;
  approvedLocation?: ApprovedLocation; verifiedLegacyLocation?: boolean; examFee?: string; travelFeeCents?: number;
  retestCertificationType?: string; retestCertType?: string; scenario?: ScenarioRecord; communications?: Communication[];
  history?: { timestamp: string; action: string; details: string }[];
  postponement?: { at: string };
};

export function scenarioRating(b: ScenarioBooking) {
  if (usesAdministrativeLocation(b.serviceType) || b.appointmentMode === 'remote') return undefined;
  return resolvePracticalRating(b.serviceType) ??
    (/^(retest-|continuation$)/.test(b.serviceType) ? resolvePracticalRating(b.retestCertificationType, b.retestCertType) : undefined);
}
export function scenarioKind(b: ScenarioBooking): ScenarioKind | undefined {
  const rating = scenarioRating(b);
  return rating?.startsWith('pp-') ? 'private-pilot' : rating?.startsWith('ir-') ? 'instrument' : rating ? 'commercial' : undefined;
}
export const scenarioGuide = (b: ScenarioBooking) => applicantResource(scenarioRating(b));
export const defaultDeparture = (b: ScenarioBooking) => b.approvedLocation?.kind === 'other' ? b.approvedLocation.airport :
  b.approvedLocation?.kind ?? (locationReady(b) ? b.location ?? '' : '');
export const scenarioMessages = (b: ScenarioBooking) => (b.communications ?? []).filter(entry => entry.type === 'scenario');
export const scenarioBasis = (b: ScenarioBooking) => JSON.stringify([
  b.selectedDate, b.selectedTime, b.serviceType, scenarioRating(b), b.aircraftMakeModel ?? '', b.location ?? '',
  b.approvedLocation?.kind, b.approvedLocation?.airport, b.approvedLocation?.address, b.approvedLocation?.instructions,
  b.name, b.email, b.examFee, b.travelFeeCents ?? 0,
  ...(b.postponement ? [b.postponement.at] : []),
]);

export function scenarioTask(b: ScenarioBooking, now = Date.now()) {
  if (!scenarioKind(b) || b.deletedAt || b.status !== 'confirmed' ||
    !(Date.parse(bookingRange(b.selectedDate, b.selectedTime)?.start ?? '') > now)) return undefined;
  const today = easternDate(new Date(now));
  const due = addCivilDays(b.selectedDate, -10);
  const visibleFrom = addCivilDays(b.selectedDate, -12);
  const messages = scenarioMessages(b);
  const last = messages[messages.length - 1];
  const issued = [...messages].reverse().find(entry => entry.status === 'accepted' || entry.status === 'external');
  const basis = scenarioBasis(b);
  const draftNeedsReview = Boolean(b.scenario?.basis && b.scenario.basis !== basis);
  const needsReview = issued ? issued.scenario?.basis !== basis : draftNeedsReview;
  const outstanding = !b.scenario?.notRequired && (!issued || needsReview ||
    (last?.status === 'unverified' && last.scenario?.basis === basis));
  const timing = today > due ? 'Overdue' : today === due ? 'Due Today' : 'Prepare';
  return { due, visibleFrom, needsReview, draftNeedsReview, outstanding, timing, issued, last,
    visible: outstanding && (today >= visibleFrom || needsReview), notify: outstanding && (today >= visibleFrom || needsReview) };
}

export function scenarioDigestReason(b: ScenarioBooking, task: NonNullable<ReturnType<typeof scenarioTask>>) {
  if (task.issued && task.needsReview) return 'Issued Scenario Needs Review';
  const confirmation = b.history?.slice().reverse().find(entry =>
    entry.action === 'Booking Updated' && /^Status changed from .+ to confirmed\.$/.test(entry.details));
  const at = Date.parse(confirmation?.timestamp ?? '');
  if (Number.isFinite(at) && easternDate(new Date(at)) > task.due) return 'Short Notice — Act Now';
  if (task.timing === 'Overdue') return 'Overdue';
  if (task.timing === 'Due Today') return 'Due Today';
  return task.needsReview ? 'Draft Needs Review' : 'Deadline Approaching';
}

const base = { departure: '', arrival: '', baggageMode: 'combined' as const, pilotBaggage: '10', chooseAirport: false };
export const initialScenarios: Record<ScenarioKind, ScenarioDraft> = {
  'private-pilot': { ...base, destination: 'Martha’s Vineyard Airport (KMVY)', rules: 'VFR',
    purpose: 'You’re taking a friend on a personal day trip.', passengers: [{ weight: '165', baggage: '' }], baggage: '20',
    instructions: 'Plan a VFR route, including your navigation checkpoints and fuel. Be ready to explain your weather and diversion decisions.' },
  instrument: { ...base, destination: 'Bradley International Airport (KBDL)', rules: 'IFR',
    purpose: 'You’re flying a colleague to a business meeting near the destination.', arrival: 'Arrive by 10:00 a.m. local time.',
    passengers: [{ weight: '180', baggage: '' }], baggage: '25',
    instructions: 'Plan an IFR route. Be ready to explain departure and arrival procedures, approach options, alternate requirements, and fuel planning.' },
  commercial: { ...base, destination: 'Downtown Portland, Maine', chooseAirport: true, rules: 'VFR',
    purpose: 'You’re transporting passengers to an event at the assigned location.', passengers: [{ weight: '175', baggage: '' }, { weight: '155', baggage: '' }], baggage: '40',
    instructions: 'Justify your airport choice, considering runway, services, and ground transportation. Be ready to discuss operational limits and alternatives.' },
};

export function parseScenario(input: unknown, complete = false): ScenarioDraft {
  const value = input as Partial<ScenarioDraft> | null;
  if (!value || !Array.isArray(value.passengers) || value.passengers.length > 30 ||
    !['IFR', 'VFR'].includes(value.rules ?? '') || !['combined', 'individual'].includes(value.baggageMode ?? '') ||
    typeof value.chooseAirport !== 'boolean') throw new Error('Check the planning rules, destination type, and passenger rows.');
  const pounds = (raw: unknown, mustEnter: boolean, passenger = false) => {
    const text = boundedText(raw, 12);
    if ((!text && mustEnter) || (text && (!/^\d{1,5}(?:\.\d{1,2})?$/.test(text) || (passenger && Number(text) <= 0)))) {
      throw new Error('Enter valid weights in pounds. Enter 0 for no baggage.');
    }
    return text;
  };
  const result: ScenarioDraft = {
    rules: value.rules!, chooseAirport: value.chooseAirport, baggageMode: value.baggageMode!,
    departure: boundedText(value.departure, 180), destination: boundedText(value.destination, 220),
    purpose: boundedText(value.purpose, 1000), arrival: boundedText(value.arrival, 300),
    instructions: boundedText(value.instructions, 2500), pilotBaggage: pounds(value.pilotBaggage, complete),
    baggage: value.baggageMode === 'combined' ? pounds(value.baggage, complete && value.passengers.length > 0) : '',
    passengers: value.passengers.map(p => ({
      weight: pounds(p?.weight, complete, true),
      baggage: value.baggageMode === 'individual' ? pounds(p?.baggage, complete) : '',
    })),
  };
  if (complete && (!result.departure || !result.destination || !result.purpose)) throw new Error('Enter a departure airport, destination, and purpose of flight.');
  return result;
}
