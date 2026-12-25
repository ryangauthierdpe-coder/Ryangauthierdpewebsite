import { additions, revisions, type Notes } from './digest-editorial';
import { expandedObservations } from './digest-expansion';
import { general as g, type Applicability, type Theme, type TopicDetails } from './digest-topics';

export type DigestObservation = TopicDetails & { id: string; title: string; notes: Notes };

// Public IDs describe the original collection and stay unchanged when applicability changes.
const originals = [
  ['qualifying-general-endorsements', 'Endorsements', 'eligibility-documentation', g, { related: ['aeronautical-experience-training-records'] }],
  ['qualifying-general-night-takeoffs-and-landings', 'Verify Private ASEL Night Takeoffs and Landings', 'eligibility-documentation', ['private'], { aircraft: ['ASEL'] }],
  ['qualifying-general-supplemental-type-certificate-stc', 'Supplemental Type Certificate (STC)', 'airworthiness-systems', g, { related: ['maintenance-records-and-airworthiness-directives'] }],
  ['oral-and-ground-private-pilot-personal-minimums', 'Personal Minimums and the Go/No-Go Decision', 'risk-management', g, { tags: ['weather', 'ADM', 'flight planning'], related: ['flight-private-pilot-single-pilot-resource-management-breaking-the-chain'] }],
  ['oral-and-ground-private-pilot-inoperative-equipment', 'Deciding What to Do with Inoperative Equipment', 'airworthiness-systems', g, { tags: ['dispatch', 'Minimum Equipment List', 'MEL', 'regulations'], related: ['maintenance-records-and-airworthiness-directives'] }],
  ['oral-and-ground-private-pilot-navigation', 'Check Electronic Planning and Weight-and-Balance Inputs', 'flight-planning-navigation', g, { tags: ['EFB', 'Electronic Flight Bag', 'W&B', 'loading'], related: ['oral-and-ground-private-pilot-performance-charts'] }],
  ['oral-and-ground-private-pilot-vfr-flight-plans', 'VFR Flight Plans', 'flight-planning-navigation', g, { tags: ['visual flight rules', 'flight service', 'search and rescue'] }],
  ['oral-and-ground-private-pilot-pilot-controlled-lighting-pcl', 'Pilot-Controlled Lighting (PCL)', 'flight-planning-navigation', g, { tags: ['night operations', 'airport lighting'], related: ['oral-and-ground-instrument-rating-airport-lighting-equipment'] }],
  ['oral-and-ground-private-pilot-performance-charts', 'Performance Charts', 'flight-planning-navigation', g, { tags: ['density altitude', 'takeoff distance', 'landing distance'] }],
  ['oral-and-ground-instrument-rating-alternate-airports', 'Alternate Airports', 'flight-planning-navigation', ['instrument'], { tags: ['IFR', 'instrument flight rules', 'instrument procedures', 'fuel reserves'] }],
  ['oral-and-ground-instrument-rating-gps-navigation-systems', 'GPS & Navigation Systems', 'instrument-procedures', ['instrument'], { tags: ['IFR', 'GNSS', 'flight planning', 'avionics'], related: ['flight-instrument-rating-navigation-procedures'] }],
  ['oral-and-ground-instrument-rating-approaches', 'Reading and Flying the Approach', 'instrument-procedures', ['instrument'], { tags: ['IFR', 'visual descent point', 'CDI', 'circling approach'], related: ['approach-briefing-and-workload-management', 'flight-instrument-rating-navigation-procedures'] }],
  ['oral-and-ground-instrument-rating-airport-lighting-equipment', 'Airport Lighting & Equipment', 'instrument-procedures', ['instrument'], { tags: ['flight planning', 'IFR', 'visual references'] }],
  ['oral-and-ground-instrument-rating-weather', 'Icing Forecasts and Runway Visual Range', 'risk-management', g, { tags: ['RVR', 'METAR', 'CIP', 'flight planning', 'instrument procedures'], related: ['oral-and-ground-private-pilot-aviation-weather-advisories'] }],
  ['oral-and-ground-instrument-rating-emergency-procedures', 'Loss of Communications', 'emergency-operations', ['instrument'], { tags: ['lost comms', 'lost communications', 'radio failure', 'IFR', 'instrument procedures', 'AVEF', 'EFC', 'IR.VII.A'] }],
  ['oral-and-ground-commercial-pilot-privileges-limitations', 'Holding Out and Commercial Privileges', 'knowledge-regulations', ['commercial'], { tags: ['common carriage', 'private carriage', 'operational control'] }],
  ['oral-and-ground-commercial-pilot-aircraft-systems', 'Aircraft Systems', 'airworthiness-systems', g, { tags: ['constant-speed propeller', 'propeller governor', 'oil pressure'], related: ['flight-commercial-pilot-engine-management'] }],
  ['oral-and-ground-commercial-pilot-high-altitude-operations', 'High-Altitude Operations', 'knowledge-regulations', g, { tags: ['oxygen', 'pressurization', 'hypoxia', 'aircraft systems'] }],
  ['flight-private-pilot-flight-deck-pre-takeoff-briefing-acs-required', 'Flight Deck & Pre-Takeoff Briefing (ACS-Required)', 'risk-management', ['private'], { tags: ['departure briefing', 'PIC', 'emergency operations'] }],
  ['flight-private-pilot-taxiing-clearing', 'Taxiing & Clearing', 'flight-technique', g, { tags: ['ground operations', 'runway incursions', 'traffic scan'] }],
  ['flight-private-pilot-landings-pattern-entry', 'Setting Up the Pattern and Landing', 'flight-technique', g, { tags: ['traffic pattern', 'pattern entry', 'stabilized approach', 'go-around'] }],
  ['flight-private-pilot-maneuvers-flight-skills', 'Maneuvers & Flight Skills', 'flight-technique', ['private'], { tags: ['ground reference maneuvers', 'steep turns', 'unusual attitudes', 'emergency descent'], related: ['steep-turns-coordination-and-control', 'emergency-descent-planning-and-execution'] }],
  ['flight-instrument-rating-navigation-procedures', 'Managing the Active Leg and Missed Approach', 'instrument-procedures', ['instrument'], { tags: ['automation', 'avionics', 'GPS', 'IFR', 'navigation'] }],
  ['flight-instrument-rating-panel-management', 'Panel Management', 'instrument-procedures', ['instrument'], { tags: ['partial panel', 'instrument failure', 'emergency operations'], related: ['flight-commercial-pilot-instrument-management'] }],
  ['flight-instrument-rating-flight-techniques', 'Using Ground Track When Hand-Flying', 'instrument-procedures', g, { tags: ['navigation', 'flight technique', 'wind correction', 'heading'] }],
  ['flight-instrument-rating-communication', 'Monitoring the Second Radio', 'risk-management', g, { tags: ['guard frequency', 'radio', 'workload management'] }],
  ['flight-commercial-pilot-emergency-procedures', 'Memory Items and the Emergency Checklist', 'emergency-operations', g, { tags: ['immediate actions', 'engine fire', 'emergency descent'], related: ['simulated-engine-failure-landing-area'] }],
  ['flight-commercial-pilot-communication-navigation', 'Communication & Navigation', 'flight-planning-navigation', g, { tags: ['VOR', 'ATIS', 'CDI', 'avionics'] }],
  ['flight-commercial-pilot-flight-techniques', 'Slow Flight and Crosswind Correction', 'flight-technique', g, { tags: ['coordination', 'landings'], related: ['stall-recognition-and-recovery'] }],
  ['flight-commercial-pilot-instrument-management', 'Instrument Management', 'airworthiness-systems', g, { tags: ['magnetic compass', 'directional gyro', 'heading indicator'], related: ['flight-instrument-rating-panel-management'] }],
  ['flight-commercial-pilot-engine-management', 'Engine Management', 'airworthiness-systems', g, { tags: ['mixture', 'leaning', 'engine operation'] }],
  ['oral-and-ground-private-pilot-elt-inspection-requirements', 'ELT Inspection Requirements', 'airworthiness-systems', g, { added: '2026-12-23', tags: ['Emergency Locator Transmitter', 'battery', 'maintenance records'], related: ['maintenance-records-and-airworthiness-directives'] }],
  ['oral-and-ground-private-pilot-effective-use-of-reference-materials', 'Effective Use of Reference Materials', 'pilot-development', g, { added: '2026-12-23', tags: ['FAR AIM', 'research', 'regulations', 'aeronautical information manual'] }],
  ['oral-and-ground-private-pilot-weather-theory', 'Weather Theory', 'knowledge-regulations', g, { added: '2026-12-23', tags: ['meteorology', 'weather systems', 'flight planning'] }],
  ['oral-and-ground-private-pilot-aviation-weather-advisories', 'Aviation Weather Advisories', 'flight-planning-navigation', g, { added: '2026-12-23', tags: ['AIRMET', 'G-AIRMET', 'SIGMET', 'weather briefing', 'risk management'] }],
  ['flight-private-pilot-checklist-utilization', 'Checklist Utilization', 'pilot-development', g, { added: '2026-12-23', tags: ['checklist use', 'interruption management', 'standard operating procedures'], related: ['flight-commercial-pilot-emergency-procedures'] }],
  ['flight-private-pilot-fuel-management', 'Fuel Management', 'risk-management', g, { added: '2026-12-23', tags: ['flight planning', 'fuel burn', 'fuel selector'] }],
  ['flight-private-pilot-trim-management', 'Trim Management', 'flight-technique', g, { added: '2026-12-23', tags: ['aircraft control', 'pitch trim'] }],
  ['flight-private-pilot-single-pilot-resource-management-breaking-the-chain', 'Single-Pilot Resource Management – Breaking the Chain', 'risk-management', g, { added: '2026-12-23', tags: ['SRM', 'ADM', 'workload management', 'error chain'], related: ['take-responsibility-for-the-flight'] }],
] as const satisfies readonly (readonly [string, string, Theme, Applicability, Omit<TopicDetails, 'theme' | 'appliesTo'>])[];

export const existingObservations: readonly DigestObservation[] = [
  ...originals.map(([id, title, theme, appliesTo, details]): DigestObservation => {
    const notes = revisions[id];
    if (!notes) throw new Error(`Missing Digest revision: ${id}`);
    return { id, title, theme, appliesTo, notes, ...details };
  }),
  ...additions,
];

export const digestObservations: readonly DigestObservation[] = [...existingObservations, ...expandedObservations];
