import { digestObservations, type DigestObservation } from './digest-observations';
import { digestThemes, instructorPerspective, ratings, type AircraftClass, type Rating, type Theme } from './digest-topics';

export const ratingChoices = [['all', 'All'], ...ratings, ['general', 'General']] as const;
export const aircraftClasses = [['ASEL', 'Airplane Single-Engine Land'], ['AMEL', 'Airplane Multiengine Land']] as const;
type RatingChoice = Rating | 'all' | 'general';
export type DigestFilters = { query: string; rating: RatingChoice; topic: Theme | ''; aircraft: AircraftClass | ''; latest: boolean };
export const emptyFilters: DigestFilters = { query: '', rating: 'all', topic: '', aircraft: '', latest: false };

export function readDigestFilters(search: string): DigestFilters {
  const params = new URLSearchParams(search);
  const rating = ratingChoices.find(([id]) => id === params.get('rating'))?.[0] ?? 'all';
  const topic = digestThemes.find(([id]) => id === params.get('topic'))?.[0] ?? '';
  const aircraft = aircraftClasses.find(([id]) => id === params.get('class'))?.[0] ?? '';
  return { query: params.get('q') ?? '', rating, topic, aircraft, latest: params.get('view') === 'latest' };
}

export function digestFilterSearch({ query, rating, topic, aircraft, latest }: DigestFilters) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (rating !== 'all') params.set('rating', rating);
  if (topic) params.set('topic', topic);
  if (aircraft) params.set('class', aircraft);
  if (latest) params.set('view', 'latest');
  return params.toString();
}

const synonyms = [
  [/\b(?:emergency locator transmitters?|elts?)\b/g, 'elt'],
  [/\b(?:airworthiness directives?|ads?(?! b\b))\b/g, 'airworthinessdirective'],
  [/\b(?:single pilot resource management|srm)\b/g, 'srm'],
  [/\b(?:aeronautical decision making|adm)\b/g, 'adm'],
  [/\b(?:technically advanced airplanes?|taa)\b/g, 'taa'],
  [/\b(?:weight and balance|w and b|w b|wb)\b/g, 'weightandbalance'],
  [/\b(?:lost comms?|lost communications?|loss of communications?|91 185)\b/g, 'lostcommunications'],
  [/\b(?:power off 180|accuracy (?:approach and )?landing)\b/g, 'poweroff180'],
  [/\b(?:airplane single engine land|asel)\b/g, 'asel'],
  [/\b(?:airplane multi engine land|airplane multiengine land|amel)\b/g, 'amel'],
] as const;

function normalize(text: string) {
  return synonyms.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement),
    text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, ' ').trim());
}

export const observationById = new Map(digestObservations.map(item => [item.id, item]));
const topicTitles = new Map(digestThemes);
const ratingTitles = new Map(ratings);

export const latestCount = digestObservations.filter(item => item.added).length;
export const populatedThemes = digestThemes.filter(([id]) => digestObservations.some(item => item.theme === id));

const dayMs = 24 * 60 * 60 * 1000;
export function isNewObservation(added: string | undefined, now = Date.now()) {
  if (!added) return false;
  const age = now - Date.parse(added);
  return age >= 0 && age < 30 * dayMs;
}

export function applicabilityLabels(item: DigestObservation) {
  return item.appliesTo === 'general' ? ['General'] : item.appliesTo.map(id => ratingTitles.get(id)!);
}

const index = digestObservations.map(item => ({
  item,
  words: normalize([
    item.title, topicTitles.get(item.theme), ...applicabilityLabels(item),
    ...(item.aircraft ?? []), ...(item.tags ?? []), item.instructor && instructorPerspective, item.notes.observation, item.notes.why, item.notes.focus,
    ...(item.notes.focusPoints ?? []), ...(item.notes.focusDetails ?? []), ...item.notes.references.map(reference => reference.label),
  ].filter(Boolean).join(' ')).split(/\s+/),
}));

export function filterDigest({ query, rating, topic, aircraft, latest }: DigestFilters) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const matches = index.filter(({ item, words }) =>
    (rating === 'all' || (item.appliesTo === 'general' ? true : rating !== 'general' && item.appliesTo.includes(rating))) &&
    (!aircraft || !item.aircraft?.length || item.aircraft.includes(aircraft)) &&
    (!latest || Boolean(item.added)) &&
    terms.every(term => words.some(word => word === term || (term.length >= 3 && word.startsWith(term)))),
  ).map(({ item }) => item);
  if (latest) matches.sort((a, b) => b.added!.localeCompare(a.added!) || a.id.localeCompare(b.id));
  const items = topic ? matches.filter(item => item.theme === topic) : matches;
  return {
    categories: populatedThemes.map(([id, title]) => ({
      id, title, items: matches.filter(item => item.theme === id),
    })),
    items,
    total: items.length,
  };
}
