export {
  ADMINISTRATIVE_SERVICES, applicantResource, guideAnchor, MEETING_LOCATION,
  PREPARATION_CENTER, preparationGuides, preparationSection, serviceAnchor,
} from '../../supabase/functions/server/applicant-resources';

export const publicResources = {
  faq: '/faq',
  digest: '/debrief-digest',
  references: '/references',
  schedule: '/schedule',
} as const;

export const referenceLibraryName = 'FAA Reference Library';
export const resourceNavigation = [
  ['Debrief Digest', publicResources.digest],
  ['FAA References', publicResources.references],
  ['FAQ', publicResources.faq],
] as const;

export const referenceCategories = {
  tools: 'faa-resources',
  standards: 'certification-standards-and-regulations',
  weather: 'weather-resources',
  navigation: 'charts-and-navigation',
  additional: 'additional-resources',
} as const;

export const referenceCategory = (key: keyof typeof referenceCategories) =>
  `${publicResources.references}#${referenceCategories[key]}`;

export const digestTopic = (id: string) => `${publicResources.digest}#${id}`;
