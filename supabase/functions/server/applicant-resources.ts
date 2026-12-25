import { getService, isAdministrative } from './scheduling.ts';

export const PREPARATION_CENTER = '/preparation';
export const MEETING_LOCATION = `${PREPARATION_CENTER}#meeting-location`;
export const ADMINISTRATIVE_SERVICES = '/#administrative-services';
export const serviceAnchor = (serviceId: string) => `service-${serviceId}`;
export const guideAnchor = (rating: string, section: string) => `${rating}-${section}`;

export const preparationGuides = {
  'private-pilot': { href: `${PREPARATION_CENTER}/private-pilot`, label: 'Private Pilot Preparation Guide' },
  instrument: { href: `${PREPARATION_CENTER}/instrument`, label: 'Instrument Rating Preparation Guide' },
  commercial: { href: `${PREPARATION_CENTER}/commercial`, label: 'Commercial Pilot Preparation Guide' },
} as const;

export const preparationSection = (rating: keyof typeof preparationGuides, section: string) =>
  `${preparationGuides[rating].href}#${guideAnchor(rating, section)}`;

const practicalTests = new Map<string, keyof typeof preparationGuides>([
  ['pp-initial-asel', 'private-pilot'], ['pp-initial-amel', 'private-pilot'], ['pp-added-class', 'private-pilot'],
  ['ir-airplane', 'instrument'],
  ['cp-initial-asel', 'commercial'], ['cp-initial-amel', 'commercial'], ['cp-added-class', 'commercial'],
]);

const center = { href: PREPARATION_CENTER, label: 'Preparation Center', kind: 'guide' } as const;
const practicalResource = (id: unknown) => typeof id === 'string' ? practicalTests.get(id) : undefined;

export function applicantResource(serviceId: unknown, originalRating?: unknown) {
  const service = getService(serviceId);
  if (!service) return center;
  if (isAdministrative(service.id)) {
    return { href: `/#${serviceAnchor(service.id)}`, label: `${service.name} Requirements & Checklist`, kind: 'checklist' } as const;
  }
  const rating = practicalResource(service.id) ?? (service.hours === undefined ? practicalResource(originalRating) : undefined);
  return rating ? { ...preparationGuides[rating], kind: 'guide' } as const : center;
}

// Uses only catalog-controlled labels and paths, never applicant-entered text.
export function applicantPreparationEmail(booking: { serviceType?: unknown; retestCertificationType?: unknown }) {
  const resource = applicantResource(booking.serviceType, booking.retestCertificationType);
  const link = `<a href="https://dperyan.com${resource.href}">${resource.label.replace(/&/g, '&amp;')}</a>`;
  return resource.kind === 'checklist'
    ? `<p>Review the ${link} before your appointment.</p>`
    : `<p>Review the ${link}, preferably with your recommending instructor, before your practical test.</p>`;
}
