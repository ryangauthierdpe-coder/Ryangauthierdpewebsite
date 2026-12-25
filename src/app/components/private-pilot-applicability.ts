import { appliesTo, reviewId, type GuideSection, type Pathway } from './preparation-guide-model';
import type { Progress } from './preparation-progress';
import { experienceRows, maintenanceRows } from './private-pilot-guide-content';

export const isAdditional = (data: Progress) => data.certificate === 'class' || data.certificate === 'category';
export const classSought = (data: Pick<Progress, 'certificate' | 'airplaneClass'>) =>
  data.certificate === 'asel' || data.certificate === 'amel' ? data.certificate : data.airplaneClass;

export function knowledgeTest(data: Progress): 'required' | 'exempt' | 'verify' {
  if (data.certificate === 'class' || (data.certificate === 'category' && data.qualifyingRating === 'yes')) return 'exempt';
  if (data.certificate === 'category' && data.qualifyingRating === 'unsure') return 'verify';
  return 'required';
}

export function activeTags(data: Progress): ReadonlySet<Pathway> {
  const tags = new Set<Pathway>();
  const aircraft = classSought(data);
  if (!isAdditional(data)) tags.add('initial');
  else if (data.certificate === 'class' || data.certificate === 'category') tags.add(data.certificate);
  if (aircraft === 'amel') tags.add('multiengine');
  if (data.certificate !== 'class' && data.training !== 'part141') tags.add(aircraft);
  if (data.training === 'part141') tags.add('part141');
  if (data.appointment !== 'initial') tags.add(data.appointment);
  if (data.foreignLicense) tags.add('foreign-license');
  if (data.foreignAddress) tags.add('foreign-address');
  return tags;
}

const knowledgeOnly = new Set([
  'eligibility.knowledge-test-and-iacra-record', 'packing.knowledge-test-report',
  'endorsements.a-36-aeronautical-knowledge-test', 'endorsements.a-2-knowledge-test-deficiencies',
]);
const itemPathways: Record<string, Pathway[]> = {
  'eligibility.u-s-agent-for-service': ['foreign-address'],
  'packing.part-141-graduation-certificate': ['part141'],
  'packing.retest-or-continuation-documents': ['retest', 'continuation'],
};
export function itemApplies(id: string, data: Progress, tags = activeTags(data)) {
  return (!knowledgeOnly.has(id) || knowledgeTest(data) !== 'exempt') && appliesTo(itemPathways[id], tags);
}
export function itemPathwayNote(id: string) {
  if (knowledgeOnly.has(id)) return 'Only when a knowledge test is required. For § 61.63(b) category additions, check the ratings already held at that certificate level.';
  return itemPathways[id]?.map(tag => ({
    part141: 'For approved Part 141 graduation credit.',
    retest: 'For retests',
    continuation: 'or continuations only.',
    'foreign-address': 'For applicants with a foreign address and no U.S. physical address of record with the FAA.',
  } as Partial<Record<Pathway, string>>)[tag]).join(' ');
}

export function packingDescription(subject: string, description: string | undefined, data: Progress) {
  if (subject !== 'Retest or continuation documents') return description;
  if (data.appointment === 'retest') return 'Bring the original Notice of Disapproval identifying the remaining tasks.';
  if (data.appointment === 'continuation') return 'Bring the original Letter of Discontinuance identifying the remaining portions of the test.';
  return description;
}

const guidanceOnly: Record<string, string[]> = {
  eligibility: ['Aeronautical experience and training'],
  endorsements: ['IACRA instructor recommendation'],
  'test-day': ['Additional training and endorsement', 'IACRA', 'Expiring documents'],
};
export const isGuidance = (section: string, subject: string) => section === 'timeline' || Boolean(guidanceOnly[section]?.includes(subject));

export function reviewKeys(section: GuideSection, tags: ReadonlySet<Pathway>, data?: Progress) {
  if (!appliesTo(section.only, tags)) return [];
  return section.groups.filter(group => appliesTo(group.only, tags)).flatMap(group => group.blocks.flatMap(block => {
    if (block.kind === 'checks') return block.items.filter(([subject]) => !isGuidance(section.id, subject))
      .map(([subject]) => reviewId(section.id, subject)).filter(id => !data || itemApplies(id, data, tags));
    if (block.kind === 'experience') return experienceRows(block.aircraft).map((_, i) => `experience.${block.aircraft}.${i}`);
    if (block.kind === 'maintenance') return maintenanceRows.map((_, i) => `maintenance.${i}`);
    return [];
  }));
}
