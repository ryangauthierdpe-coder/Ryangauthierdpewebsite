import { WST_NAME } from './appointment-policy';

export const SITE_URL = 'https://dperyan.com/';
export const SITE_NAME = 'Ryan Gauthier, DPE';
export const privatePageTitles: Readonly<Record<string, string>> = Object.freeze({
  '/admin': `Admin Dashboard | ${SITE_NAME}`,
  '/appointment-proposal': `Review Appointment Proposal | ${SITE_NAME}`,
});
export const EXAMINER = {
  name: 'Ryan Gauthier',
  fsdo: 'Boston FSDO · EA-61',
  email: 'RyanGauthierDPE@gmail.com',
  phone: '860-912-3283',
  phoneHref: 'tel:+18609123283',
  base: WST_NAME,
  officeAddress: '58 Airport Road, Westerly, RI 02891',
  testTerminal: 'Main Terminal Building',
  testAddress: '56 Airport Road, Westerly, RI 02891',
  flightPlanning: {
    weightLbs: 225,
    equipment: 'Headset only',
    baggage: 'No additional baggage is anticipated.',
  },
} as const;
export const examinerEmail = (subject?: string) => `mailto:${EXAMINER.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
export const EXAMINER_INTRO = `Based at ${EXAMINER.base} in Westerly, Rhode Island, providing FAA practical tests and administrative certification services.`;
export const EXAMINER_LOCATION = `${EXAMINER.base} is the standard location for practical tests.`;

const publicPages = {
  '/': {
    title: 'Ryan Gauthier, DPE | FAA Practical Tests and Administrative Services',
    description: `FAA practical tests and administrative certification services with Ryan Gauthier, based at ${EXAMINER.base} in Westerly, Rhode Island.`,
  },
  '/about': {
    title: 'About Ryan Gauthier | FAA Designated Pilot Examiner',
    description: `Meet Ryan Gauthier, FAA Designated Pilot Examiner based at ${EXAMINER.base}. Learn about his aviation experience and approach to practical tests.`,
  },
  '/schedule': {
    title: `Schedule a Checkride or Appointment | ${SITE_NAME}`,
    description: `Check availability for practical tests at ${EXAMINER.base} and administrative certification appointments with Ryan Gauthier.`,
  },
  '/preparation': {
    title: `Preparation Center | ${SITE_NAME}`,
    description: `Find Private Pilot, Instrument Rating, and Commercial Pilot preparation guides and test-day arrival instructions for ${EXAMINER.base}.`,
  },
  '/preparation/private-pilot': {
    title: `Private Pilot Checkride Preparation | ${SITE_NAME}`,
    description: 'An interactive Private Pilot checkride guide with eligibility, aeronautical experience, endorsements, aircraft maintenance, and flight-planning worksheets.',
  },
  '/preparation/instrument': {
    title: `Instrument Rating Checkride Preparation | ${SITE_NAME}`,
    description: 'Prepare for your instrument-airplane practical test with pathway-specific eligibility, IFR experience, endorsements, aircraft and avionics checks, flight planning, and printable checklists.',
  },
  '/preparation/commercial': {
    title: `Commercial Pilot Checkride Preparation | ${SITE_NAME}`,
    description: 'Prepare for your Commercial Pilot airplane practical test with pathway-specific eligibility, experience, endorsements, aircraft records, and printable checklists.',
  },
  '/references': {
    title: `FAA Reference Library | ${SITE_NAME}`,
    description: 'Search official FAA standards, regulations, handbooks, and aviation resources for practical test preparation, flight instruction, and continued proficiency.',
  },
  '/faq': {
    title: `Checkride and Appointment FAQ | ${SITE_NAME}`,
    description: 'Find answers to common questions about scheduling, practical test preparation, FAA certification requirements, and what to expect during your appointment.',
  },
  '/debrief-digest': {
    title: `Debrief Digest — Checkride Observations | ${SITE_NAME}`,
    description: "An examiner's perspective on recurring checkride challenges, with anonymous observations and takeaways to discuss with your instructor.",
  },
};

export type PublicPath = keyof typeof publicPages;
export const publicPaths = Object.keys(publicPages) as PublicPath[];

export function getPublicPage(pathname: string) {
  const path = (pathname.toLowerCase().replace(/\/+$/, '') || '/') as PublicPath;
  if (!Object.prototype.hasOwnProperty.call(publicPages, path)) return undefined;
  return { ...publicPages[path], url: new URL(path, SITE_URL).href };
}

export function publicStructuredData(pathname: string) {
  const page = getPublicPage(pathname);
  if (page?.url === SITE_URL) {
    return { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE_URL };
  }
  if (page?.url === new URL('/about', SITE_URL).href) {
    return { '@context': 'https://schema.org', '@type': 'Person', name: EXAMINER.name,
      jobTitle: 'FAA Designated Pilot Examiner', url: page.url };
  }
}

export function legacyHashDestination({ hash, search }: { hash: string; search: string }) {
  if (!hash.startsWith('#/') || hash.startsWith('#//')) return undefined;

  const match = /^(\/[^?#]*)(\?[^#]*)?(#.*)?$/.exec(hash.slice(1));
  if (!match) return undefined;
  const [, path, legacySearch, anchor = ''] = match;
  const page = getPublicPage(path);
  if (!page) return undefined;

  // Hash-router parameters take precedence, but retain outer tracking parameters.
  const query = new URLSearchParams(search);
  const legacyParams = new URLSearchParams(legacySearch);
  for (const key of legacyParams.keys()) query.delete(key);
  for (const [key, value] of legacyParams) query.append(key, value);
  return `${new URL(page.url).pathname}${query.size ? `?${query}` : ''}${anchor}`;
}
