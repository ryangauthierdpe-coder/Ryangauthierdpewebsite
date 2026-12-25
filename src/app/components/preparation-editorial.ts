import { reviewId, type Block, type ExperienceRow, type GuideSection, type Item } from './preparation-guide-model';
import { faaEndorsementHeading } from './preparation-endorsement-samples';

export const sectionTitles = {
  timeline: 'Preparation Timeline & Logistics',
  eligibility: 'Applicant Documentation & Eligibility',
  experience: 'Aeronautical Experience',
  endorsements: 'Instructor Endorsements',
  airworthiness: 'Aircraft Airworthiness & Maintenance',
  equipment: 'Aircraft & Equipment Suitability',
  planning: 'Scenario & Flight Planning',
  packing: 'Day-of-Test Packing Checklist',
  references: 'FAA Resources & Debrief Digest',
} as const;

export const approvedTrainingOptions = { part61: 'Part 61', part141: 'Part 141', unsure: 'Other Approved Training Program' } as const;

const minorWords = new Set('a an and as at but by for from in into nor of on onto or per so the to up via with yet'.split(' '));

// For short titles and labels only. Never pass prose or quoted FAA samples.
export function guideTitleCase(text: string) {
  let first = true;
  return text.replace(/\bAppendix [A-Z]\b|\([^()]*\)|§§?\s*[^—]*|(?:\b[A-Za-z0-9]+(?:[’'][A-Za-z]+)?\b)|[—/:]/g, (word, offset: number) => {
    if (/^[—/:]$/.test(word)) { if (word === '—' || word === ':') first = true; return word; }
    if (/^\((if|when|optional)\b/i.test(word)) return word.toLowerCase().replace('(when required)', '(if required)');
    if (word.startsWith('§') || word.startsWith('(')) return word;
    const capitalize = first || !minorWords.has(word.toLowerCase()) || !/[a-z0-9]/i.test(text.slice(offset + word.length));
    first = false;
    if (word.startsWith('Appendix ')) return word;
    if (word === 'pre' && /^-solo\b/i.test(text.slice(offset + word.length))) return 'Pre';
    if (word === 'solo' && /pre-$/i.test(text.slice(0, offset))) return 'Solo';
    if (/[a-z][A-Z]|[A-Z]{2}/.test(word)) return word;
    return capitalize ? word[0].toUpperCase() + word.slice(1) : word.toLowerCase();
  });
}

export function sectionTitle(section: GuideSection) {
  return sectionTitles[section.id as keyof typeof sectionTitles] ?? guideTitleCase(section.title);
}

const sharedLabels: Readonly<Record<string, string>> = {
  'identification': 'Government-Issued Photo Identification',
  'government-issued photo id': 'Government-Issued Photo Identification',
  'government-issued photo identification': 'Government-Issued Photo Identification',
  'registration': 'Aircraft Registration Certificate',
  'registration certificate': 'Aircraft Registration Certificate',
  'aircraft registration': 'Aircraft Registration Certificate',
  'afm/poh': "Aircraft Flight Manual / Pilot's Operating Handbook",
  'operating limitations and poh/afm': "Operating Limitations and Aircraft Flight Manual / Pilot's Operating Handbook",
  'poh/afm and current loading data': "Aircraft Flight Manual / Pilot's Operating Handbook and Current Loading Data",
  'airworthiness certificate and registration': 'Airworthiness Certificate and Aircraft Registration Certificate',
  'pilot logbook': 'Pilot Logbook and Training Records',
  'weight and balance': 'Aircraft Weight and Balance',
  'current aircraft weight and balance information': 'Aircraft Weight and Balance',
  'medical or certificate limitations (if applicable)': 'Applicable Certificate and Medical Limitations (if applicable)',
  'knowledge test report': 'FAA Airman Knowledge Test Report (if required)',
  'knowledge test report available': 'FAA Airman Knowledge Test Report',
  'knowledge test report available (if required)': 'FAA Airman Knowledge Test Report (if required)',
  'view-limiting device and headset': 'View-Limiting Device and Headset',
  'corrective lenses or other required personal equipment': 'Corrective Lenses or Other Required Personal Equipment (if applicable)',
  '100-hour inspection': '100-Hour Inspection (if applicable)',
  'elt inspection': 'ELT Inspection (if applicable)',
  'elt battery replacement or recharge': 'ELT Battery Replacement or Recharge (if applicable)',
  'transponder inspection': 'ATC Transponder Tests and Inspections (if applicable)',
  'altimeter/static/altitude reporting system': 'Altimeter System and Altitude Reporting Equipment Tests and Inspections (if applicable)',
  'vor check': 'VOR Equipment Check for IFR Operations (if applicable)',
  'inoperative equipment': 'Inoperative Equipment (if applicable)',
  'foreign-license documentation, if required': 'Foreign-License Documentation (if required)',
  'aircraft-specific endorsements/pic authorization': 'Aircraft-Specific Endorsements / PIC Authorization (if applicable)',
  'practical test eligibility endorsements — as applicable': 'Practical Test Eligibility Endorsements',
  'appointment arrangements': 'Appointment and Arrival Arrangements',
  'confirmed appointment and meeting location': 'Appointment and Arrival Arrangements',
  'aircraft documents and records': 'Aircraft Documentation',
  'aircraft documents and equipment': 'Aircraft Documentation and Equipment',
  'additional aircraft category': 'Additional Aircraft Category Rating',
  'additional airplane class': 'Additional Aircraft Class Rating',
  'additional airplane class rating': 'Additional Aircraft Class Rating',
  'historical training and solo endorsements — when applicable': 'Historical Training and Solo Endorsements (if applicable)',
  'additional rating endorsement — when applicable': 'Additional Rating Endorsement (if applicable)',
  'additional aircraft category — § 61.63(b)': 'Additional Aircraft Category Rating — § 61.63(b)',
  'additional airplane class — § 61.63(c)': 'Additional Aircraft Class Rating — § 61.63(c)',
  'additional airplane class rating — § 61.63(c)': 'Additional Aircraft Class Rating — § 61.63(c)',
  'view-limiting device': 'View-Limiting Device (if applicable)',
  'efb/tablet': 'EFB / Tablet (if applicable)',
};

export function requirementTitle(label: string) {
  return sharedLabels[label.toLowerCase()] ?? guideTitleCase(label);
}

export function endorsementTitle(refs: string, title: string) {
  return `${refs} — ${guideTitleCase(faaEndorsementHeading(refs) ?? title)}`;
}

export function sampleLabel(id: string) {
  return `View Sample Endorsement — ${id}`;
}

export function itemTitle([subject, , label = subject, supporting]: Item) {
  const referenceFirst = label.match(/^(A\.\d.*?)\s+—\s+(.+)$/);
  if (referenceFirst) return endorsementTitle(referenceFirst[1], referenceFirst[1] === 'A.72–A.76' ? 'Aircraft-Specific and Operating Endorsements (if applicable)' : referenceFirst[2]);
  const referenceLast = label.match(/^(.+?)\s+—\s+(A\.\d+)$/);
  if (referenceLast) return endorsementTitle(referenceLast[2], referenceLast[1]);
  if (label === 'A.5, A.8, A.11, A.12 and A.13') return endorsementTitle(label, 'Additional Solo and Class B Authorizations');
  const direct = supporting?.flatMap(block => block.kind === 'supplement' && block.endorsement ? [block.endorsement.id] : []);
  if (direct?.length) return endorsementTitle(direct.join(', '), label);
  if (supporting?.some(block => block.kind === 'supplement' &&
    block.blocks.some(child => child.kind === 'supplement' && child.endorsement?.id === 'A.72'))) {
    return endorsementTitle('A.72–A.76', 'Aircraft-Specific and Operating Endorsements (if applicable)');
  }
  return requirementTitle(label);
}

export function experienceTitle([subject, , , display]: ExperienceRow) {
  return display?.title ?? requirementTitle(subject);
}

// Look up by the original persisted review ID, never by the edited label.
export function checklistIndex(sections: GuideSection[]) {
  const items = new Map<string, Item>();
  const visit = (section: string, block: Block) => {
    if (block.kind === 'checks') block.items.forEach(item => items.set(reviewId(section, item[0]), item));
    if (block.kind === 'supplement') block.blocks.forEach(child => visit(section, child));
  };
  sections.forEach(section => section.groups.forEach(group => group.blocks.forEach(block => visit(section.id, block))));
  return items;
}
