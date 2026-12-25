export const digestThemes = [
  ['eligibility-documentation', 'Eligibility & Documentation'],
  ['airworthiness-systems', 'Aircraft Airworthiness & Systems'],
  ['knowledge-regulations', 'Knowledge & Regulations'],
  ['flight-planning-navigation', 'Flight Planning & Navigation'],
  ['risk-management', 'Risk Management & Decision-Making'],
  ['flight-technique', 'Flight Technique & Airmanship'],
  ['emergency-operations', 'Emergency & Abnormal Operations'],
  ['instrument-procedures', 'Instrument Procedures'],
  ['pilot-development', 'Professionalism & Pilot Development'],
] as const;

export type Theme = (typeof digestThemes)[number][0];
export const legacyTopics: Readonly<Record<string, Theme>> = {
  preparation: 'eligibility-documentation',
  knowledge: 'knowledge-regulations',
  planning: 'flight-planning-navigation',
  flight: 'flight-technique',
  instrument: 'instrument-procedures',
};

export const ratings = [
  ['private', 'Private Pilot'],
  ['instrument', 'Instrument Rating'],
  ['commercial', 'Commercial Pilot'],
] as const;
export type Rating = (typeof ratings)[number][0];
export type AircraftClass = 'ASEL' | 'AMEL';

// General describes educational reach, not the setting in which the observation originated.
export const general = 'general' as const;
export const privateAndCommercial = ['private', 'commercial'] as const;
export type Applicability = typeof general | readonly [Rating, ...Rating[]];
export const instructorPerspective = 'Instructor Perspective';

export type TopicDetails = {
  theme: Theme;
  appliesTo: Applicability;
  aircraft?: readonly AircraftClass[];
  tags?: readonly string[];
  related?: readonly string[];
  instructor?: boolean;
  /** Original publication date (YYYY-MM-DD), when known. */
  added?: string;
  /** Date of a subsequent editorial revision (YYYY-MM-DD), when known. */
  updated?: string;
};
