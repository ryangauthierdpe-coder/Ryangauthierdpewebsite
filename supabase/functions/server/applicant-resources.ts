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
const legacyRatings = new Map([
  ['checkride', 'pp-initial-asel'], ['checkride-ppasel', 'pp-initial-asel'], ['checkride-ppamel', 'pp-initial-amel'],
  ['checkride-ir', 'ir-airplane'], ['checkride-cpasel', 'cp-initial-asel'], ['checkride-cpamel', 'cp-initial-amel'],
  ['private pilot', 'pp-initial-asel'], ['instrument rating', 'ir-airplane'], ['commercial pilot', 'cp-initial-asel'],
]);
export function resolvePracticalRating(...values: unknown[]) {
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const normalized = value.trim().toLowerCase();
    const id = legacyRatings.get(normalized) ?? normalized;
    if (practicalResource(id)) return id;
    for (const [candidate] of practicalTests) {
      if (getService(candidate)?.name.toLowerCase() === normalized) return candidate;
    }
  }
}

export function applicantResource(serviceId: unknown, originalRating?: unknown) {
  const service = getService(serviceId) ?? getService(resolvePracticalRating(serviceId));
  if (!service) return center;
  if (isAdministrative(service.id)) {
    return { href: `/#${serviceAnchor(service.id)}`, label: `${service.name} Requirements & Checklist`, kind: 'checklist' } as const;
  }
  const rating = practicalResource(service.id) ?? (service.hours === undefined ? practicalResource(resolvePracticalRating(originalRating)) : undefined);
  return rating ? { ...preparationGuides[rating], kind: 'guide' } as const : center;
}

// Uses only catalog-controlled labels and paths, never applicant-entered text.
export function applicantPreparationEmail(booking: { serviceType?: unknown; retestCertificationType?: unknown }, brief = false) {
  if (booking.serviceType === 'atp') return '<p>Please contact me for the application and documentation requirements for your ATP Limitation Removal appointment.</p>';
  const resource = applicantResource(booking.serviceType, booking.retestCertificationType);
  const link = `<a href="https://dperyan.com${resource.href}">${resource.label.replace(/&/g, '&amp;')}</a>`;
  if (resource.kind === 'checklist') {
    const service = getService(booking.serviceType)?.id;
    const advance: Record<string, string> = {
      foreign: 'Follow the instructions for your conversion pathway, including foreign license verification and the applicable IACRA or paper application.',
      'cfi-renewal': 'Follow the checklist’s preliminary review instructions for your IACRA application and supporting documents. If you’re applying for reinstatement, contact me before submitting.',
      military: 'Follow the checklist for the applicable IACRA application and supporting military qualification records.',
      soe: 'Follow the application and document review instructions in the checklist before your appointment.',
      sic: 'Complete the applicable application and arrange for the required instructor recommendation as described in the checklist.',
    };
    return `<p>Please review the ${link}. ${!brief && service && advance[service] ? advance[service] : 'Follow the application and document review instructions for your service.'}</p>`;
  }
  if (brief) return `<p>Please review the ${link} before your practical test.</p>`;
  return `<p>Please review the ${link}, preferably with your recommending instructor, to ensure you have the necessary documentation, endorsements, aeronautical experience, and aircraft records. There is no need to submit your completed checklist to me in advance. If you have any questions as you prepare, please don’t hesitate to reach out.</p>`;
}
