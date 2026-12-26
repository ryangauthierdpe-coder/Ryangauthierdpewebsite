/** Editorial records, not FAA publication dates. Update only with documented review evidence. */
export type CompletedRequirementsReview = {
  verifiedOn: string;
  evidence: string; // Repository audit recording the official sources, editions, and findings.
};

export type ContentReview = {
  revisedOn?: string; // Date website copy was revised, not a regulatory verification.
  requirementsReview?: CompletedRequirementsReview;
};

export const libraryReview: {
  latestAudit: { reviewedOn: string; evidence: string; scope: string };
  comprehensiveReview: { reviewedOn: string; evidence: string } | null;
} = {
  latestAudit: {
    reviewedOn: '2026-12-26',
    evidence: 'docs/faa-baseline-audit.md',
    scope: 'Selected publications and requirements were checked against official sources.',
  },
  comprehensiveReview: null,
};

export const preparationContentRevision = '2026-12-26'; // Targeted editorial corrections; not a comprehensive review.
export const guideReviews: Readonly<Record<'private-pilot' | 'instrument' | 'commercial', ContentReview>> = {
  'private-pilot': { revisedOn: preparationContentRevision },
  instrument: { revisedOn: preparationContentRevision },
  commercial: { revisedOn: preparationContentRevision },
};

// Key by service ID, or by the distinct foreign pathway key. Missing means no
// comprehensive review is on record; checking one publication never fills it in.
export const checklistReviews: Readonly<Partial<Record<string, ContentReview>>> = {};

const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const formatReferenceDate = (date: string) => date.length === 4 ? date : date.length === 7 ?
  monthFormat.format(new Date(`${date}-01`)) : dayFormat.format(new Date(date));
