import { additions, revisions, type Notes, type Rating } from './digest-editorial';

export const ratings = ['Private Pilot', 'Instrument Rating', 'Commercial Pilot', 'General'] as const;
export const digestThemes = [
  ['preparation', 'Preparation & Documents'],
  ['knowledge', 'Knowledge & Application'],
  ['planning', 'Flight Planning & Decision-Making'],
  ['flight', 'Flight Technique & Airmanship'],
  ['instrument', 'Instrument Procedures'],
] as const;

type Theme = (typeof digestThemes)[number][0];
type DigestObservation = { id: string; title: string; theme: Theme; ratings: readonly Rating[]; notes: Notes; added?: string };

// Stable public anchors and original publication dates.
const originals = [
  ["qualifying-general-endorsements", "Endorsements", "preparation", "General"],
  ["qualifying-general-night-takeoffs-and-landings", "Verify Private ASEL night takeoffs and landings", "preparation", "Private Pilot"],
  ["qualifying-general-supplemental-type-certificate-stc", "Supplemental Type Certificate (STC)", "preparation", "General"],
  ["oral-and-ground-private-pilot-personal-minimums", "Personal minimums and the go/no-go decision", "planning", "Private Pilot"],
  ["oral-and-ground-private-pilot-inoperative-equipment", "Deciding what to do with inoperative equipment", "knowledge", "Private Pilot"],
  ["oral-and-ground-private-pilot-navigation", "Check electronic planning and weight-and-balance inputs", "planning", "General"],
  ["oral-and-ground-private-pilot-vfr-flight-plans", "VFR Flight Plans", "planning", "Private Pilot"],
  ["oral-and-ground-private-pilot-pilot-controlled-lighting-pcl", "Pilot-Controlled Lighting (PCL)", "knowledge", "Private Pilot"],
  ["oral-and-ground-private-pilot-performance-charts", "Performance Charts", "planning", "Private Pilot"],
  ["oral-and-ground-instrument-rating-alternate-airports", "Alternate Airports", "planning", "Instrument Rating"],
  ["oral-and-ground-instrument-rating-gps-navigation-systems", "GPS & Navigation Systems", "instrument", "Instrument Rating"],
  ["oral-and-ground-instrument-rating-approaches", "Reading and flying the approach", "instrument", "Instrument Rating"],
  ["oral-and-ground-instrument-rating-airport-lighting-equipment", "Airport Lighting & Equipment", "instrument", "Instrument Rating"],
  ["oral-and-ground-instrument-rating-weather", "Icing forecasts and runway visual range", "planning", "Instrument Rating"],
  ["oral-and-ground-instrument-rating-emergency-procedures", "Lost communications", "instrument", "Instrument Rating"],
  ["oral-and-ground-commercial-pilot-privileges-limitations", "Holding out and commercial privileges", "knowledge", "Commercial Pilot"],
  ["oral-and-ground-commercial-pilot-aircraft-systems", "Aircraft Systems", "knowledge", "Commercial Pilot"],
  ["oral-and-ground-commercial-pilot-high-altitude-operations", "High-Altitude Operations", "knowledge", "Commercial Pilot"],
  ["flight-private-pilot-flight-deck-pre-takeoff-briefing-acs-required", "Flight Deck & Pre-Takeoff Briefing (ACS-required)", "flight", "Private Pilot"],
  ["flight-private-pilot-taxiing-clearing", "Taxiing & Clearing", "flight", "Private Pilot"],
  ["flight-private-pilot-landings-pattern-entry", "Setting up the pattern and landing", "flight", "Private Pilot"],
  ["flight-private-pilot-maneuvers-flight-skills", "Maneuvers & Flight Skills", "flight", "Private Pilot"],
  ["flight-instrument-rating-navigation-procedures", "Managing the active leg and missed approach", "instrument", "Instrument Rating"],
  ["flight-instrument-rating-panel-management", "Panel Management", "instrument", "Instrument Rating"],
  ["flight-instrument-rating-flight-techniques", "Using ground track when hand-flying", "instrument", "Instrument Rating"],
  ["flight-instrument-rating-communication", "Monitoring the second radio", "instrument", "Instrument Rating"],
  ["flight-commercial-pilot-emergency-procedures", "Memory items and the emergency checklist", "flight", "Commercial Pilot"],
  ["flight-commercial-pilot-communication-navigation", "Communication & Navigation", "flight", "Commercial Pilot"],
  ["flight-commercial-pilot-flight-techniques", "Slow flight and crosswind correction", "flight", "Commercial Pilot"],
  ["flight-commercial-pilot-instrument-management", "Instrument Management", "instrument", "Commercial Pilot"],
  ["flight-commercial-pilot-engine-management", "Engine Management", "flight", "Commercial Pilot"],
  ["oral-and-ground-private-pilot-elt-inspection-requirements", "ELT Inspection Requirements", "preparation", "Private Pilot", "2026-12-23"],
  ["oral-and-ground-private-pilot-effective-use-of-reference-materials", "Effective Use of Reference Materials", "knowledge", "Private Pilot", "2026-12-23"],
  ["oral-and-ground-private-pilot-weather-theory", "Weather Theory", "knowledge", "Private Pilot", "2026-12-23"],
  ["oral-and-ground-private-pilot-aviation-weather-advisories", "Aviation Weather Advisories", "planning", "Private Pilot", "2026-12-23"],
  ["flight-private-pilot-checklist-utilization", "Checklist Utilization", "flight", "Private Pilot", "2026-12-23"],
  ["flight-private-pilot-fuel-management", "Fuel Management", "planning", "Private Pilot", "2026-12-23"],
  ["flight-private-pilot-trim-management", "Trim Management", "flight", "Private Pilot", "2026-12-23"],
  ["flight-private-pilot-single-pilot-resource-management-breaking-the-chain", "Single-Pilot Resource Management – Breaking the Chain", "planning", "Private Pilot", "2026-12-23"],
] as const satisfies readonly (readonly [string, string, Theme, Rating, string?])[];

export const digestObservations: readonly DigestObservation[] = [
  ...originals.map(([id, title, theme, rating, added]): DigestObservation => {
    const notes = revisions[id];
    if (!notes) throw new Error(`Missing Digest revision: ${id}`);
    return { id, title, theme, added, notes, ratings: [rating] };
  }),
  ...additions,
];
