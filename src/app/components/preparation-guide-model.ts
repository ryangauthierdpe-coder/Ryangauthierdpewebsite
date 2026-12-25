export type Pathway = 'asel' | 'amel' | 'initial' | 'part141' | 'class' | 'category' | 'retest' | 'continuation' | 'multiengine' | 'foreign-license' | 'foreign-address'
  | 'ir-part61' | 'ir-other-program' | 'ir-knowledge' | 'ir-other-rating' | 'ir-concurrent' | 'ir-standard-pic' | 'ir-device' | 'ir-multiengine'
  | 'cp-initial' | 'cp-knowledge' | 'cp-asel-part61' | 'cp-amel-part61' | 'cp-initial-141' | 'cp-additional-141' | 'cp-other' | 'cp-device' | 'cp-no-instrument';
export type Item = readonly [subject: string, description?: string, displayLabel?: string, supporting?: Block[]];
export type ExperienceRow = readonly [subject: string, minimum: string, reference: string, display?: { title: string; description: string }];
export type MaintenanceRow = readonly [subject: string, description: string, reference: string, tracking?: 'date' | 'hours' | 'both'];
export type Reference = readonly [label: string, href: string];
export type Aircraft = 'single-engine' | 'multiengine';
export type Block =
  | { kind: 'checks' | 'notes' | 'observations'; items: Item[] }
  | { kind: 'text'; text: string }
  | { kind: 'callout'; text: string; important?: boolean }
  | { kind: 'callout-group'; title: string; paragraphs: string[] }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'links'; links: Reference[] }
  | { kind: 'fields'; labels: string[]; notes?: boolean }
  | { kind: 'experience'; aircraft: Aircraft }
  | { kind: 'experience-rows'; rows: ExperienceRow[]; rowRange?: readonly [start: number, end?: number]; rowGuidance?: Readonly<Partial<Record<number, Block[]>>> }
  | { kind: 'supplement'; title: string; blocks: Block[]; optional?: boolean; endorsement?: { id: string; purpose: string; citation: string } }
  | { kind: 'maintenance' | 'knowledge' | 'flights' }
  | { kind: 'reminders'; topic: 'eligibility' | 'training' | 'graduation' | 'credit' };
export type Group = { title?: string; only?: Pathway[]; blocks: Block[] };
export type GuideSection = { id: string; title: string; short: string; only?: Pathway[]; groups: Group[] };

export const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const reviewId = (section: string, subject: string) => `${section}.${slug(subject)}`;
export const appliesTo = (only: Pathway[] | undefined, tags: ReadonlySet<Pathway>) => !only || only.some(tag => tags.has(tag));
export const pathwayLabels: Record<Pathway, string> = {
  asel: 'Initial or additional category, ASEL, when § 61.109(a) applies',
  amel: 'Initial or additional category, AMEL, when § 61.109(b) applies',
  initial: 'Initial Private Pilot',
  part141: 'Approved Part 141 course, when relying on graduation credit',
  class: 'Additional airplane class (§ 61.63(c))',
  category: 'Additional aircraft category (§ 61.63(b))',
  retest: 'Retest following a Notice of Disapproval',
  continuation: 'Continuation following a Letter of Discontinuance',
  multiengine: 'AMEL sought',
  'foreign-license': 'Application involves a foreign license or foreign-based FAA certificate',
  'foreign-address': 'Foreign address and no U.S. physical address of record with the FAA',
  'ir-part61': 'Instrument applicants relying on Part 61',
  'ir-other-program': 'Other approved instrument training program',
  'ir-knowledge': 'Instrument knowledge test required (not already rated in another aircraft category)',
  'ir-other-rating': 'Already holds an FAA instrument rating in another aircraft category',
  'ir-concurrent': 'Concurrent Private Pilot and Instrument Rating application',
  'ir-standard-pic': 'Standard Part 61 PIC cross-country requirements (non-concurrent application)',
  'ir-device': 'Simulator or training device credit claimed',
  'ir-multiengine': 'Multiengine airplane used for the practical test',
  'cp-initial': 'Initial Commercial Pilot certificate',
  'cp-knowledge': 'Commercial knowledge test required or applicability not yet confirmed',
  'cp-asel-part61': 'Part 61 initial certificate or additional airplane category — ASEL',
  'cp-amel-part61': 'Part 61 initial certificate or additional airplane category — AMEL',
  'cp-initial-141': 'Part 141 initial Commercial Pilot airplane course',
  'cp-additional-141': 'Part 141 additional category or class course',
  'cp-other': 'Other approved commercial training program',
  'cp-device': 'Qualifying simulator or flight training device credit claimed',
  'cp-no-instrument': 'Applicable instrument rating or privileges not held',
};
