import { forwardRef } from 'react';
import { commercialAcsLabel, commercialAmelRows, commercialAselRows, commercialContact, commercialEndorsementItems, commercialInstrumentCreditSummary, commercialScope, commercialServices, commercialSoloGuidance, commercialTitle, commercialTotals } from './commercial-guide-content';
import { appliesTo, reviewId, slug, type Block, type ExperienceRow, type GuideSection, type Item, type Pathway } from './preparation-guide-model';
import { airplaneClasses, appointmentTypes, type Progress } from './preparation-progress';
import { fieldClass, StatusControl, useWorkspace } from './preparation-worksheets';
import { PracticalTestFee } from './preparation-pathway-controls';
import { PRACTICAL_TEST_FLIGHT_PLANNING } from './preparation-shared';
import { instrumentMaintenanceRows } from './instrument-preparation';
import { textLink } from './site-ui';

const objectives = { asel: 'Initial Commercial Pilot Certificate', amel: 'Initial Commercial Pilot Certificate', category: 'Additional aircraft category rating', class: 'Additional aircraft class rating' } as const;
const trainingLabels = { part61: 'Part 61', part141: 'Part 141', unsure: 'Other approved training program' };
const defaults = { device: false, noInstrument: false };
const circumstances = [
  ['foreignLicense', 'I hold an FAA pilot certificate issued on the basis of a foreign pilot license.'],
  ['device', 'I intend to use qualifying simulator or flight training device experience toward my eligibility.'],
  ['noInstrument', 'I do not currently hold the applicable instrument rating or privileges.'],
] as const;
const isInitial = (data: Progress) => data.certificate === 'asel' || data.certificate === 'amel';
export const commercialMaintenanceRows = instrumentMaintenanceRows;

export function commercialTags(data: Progress): ReadonlySet<Pathway> {
  const flags = data.commercial ?? defaults;
  const tags = new Set<Pathway>([isInitial(data) ? 'cp-initial' : data.certificate === 'category' ? 'category' : 'class']);
  if (data.training === 'part61' && data.certificate !== 'class') tags.add(data.airplaneClass === 'amel' ? 'cp-amel-part61' : 'cp-asel-part61');
  if (data.training === 'part141') {
    tags.add('part141');
    tags.add(isInitial(data) ? 'cp-initial-141' : 'cp-additional-141');
  }
  if (data.training === 'unsure') tags.add('cp-other');
  if (isInitial(data) || (data.certificate === 'category' && data.qualifyingRating !== 'yes')) tags.add('cp-knowledge');
  if (data.airplaneClass === 'amel') tags.add('multiengine');
  if (data.foreignLicense) tags.add('foreign-license');
  if (flags.device) tags.add('cp-device');
  if (flags.noInstrument) tags.add('cp-no-instrument');
  if (data.appointment !== 'initial') tags.add(data.appointment);
  return tags;
}

export function commercialPathway(data: Progress) {
  return [objectives[data.certificate], airplaneClasses[data.airplaneClass], trainingLabels[data.training], appointmentTypes[data.appointment]].join(' · ');
}

export function commercialEdition(data: Progress) {
  return [commercialPathway(data), data.foreignLicense && 'Foreign-based FAA certificate',
    data.commercial?.device && 'Training device credit claimed',
    data.commercial?.noInstrument && 'Applicable instrument privileges not held',
    data.date && `Practical test: ${data.date}`].filter(Boolean).join(' · ');
}

export function CommercialPathwayControls() {
  const { data, setData } = useWorkspace();
  const flags = data.commercial ?? defaults;
  function selector(key: 'certificate' | 'airplaneClass' | 'training' | 'appointment' | 'qualifyingRating', label: string, options: Record<string, string>, value = data[key]) {
    return <label className="block min-w-0 text-sm font-semibold">{label}
      <select className={fieldClass} value={value} onChange={e => {
        const selected = e.target.value;
        setData(previous => ({ ...previous, [key]: selected }));
      }}>{Object.entries(options).map(([id, name]) => <option value={id} key={id}>{name}</option>)}</select>
    </label>;
  }
  return <>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {selector('certificate', 'Certification objective', { asel: objectives.asel, category: objectives.category, class: objectives.class }, isInitial(data) ? 'asel' : data.certificate)}
      {selector('airplaneClass', 'Aircraft rating sought', { asel: 'Single-Engine Land (ASEL)', amel: 'Multiengine Land (AMEL)' })}
      {selector('training', 'Training pathway', trainingLabels)}
      {selector('appointment', 'Appointment type', { initial: 'Initial practical test attempt', retest: 'Retest following disapproval', continuation: 'Continuation following discontinuance' })}
    </div>
    {data.certificate === 'category' && <div className="mt-3 max-w-xl">
      {selector('qualifyingRating', 'Do you hold a rating listed in § 61.63(b)(4) at the commercial level?', { unsure: 'Unsure — verify with my instructor', yes: 'Yes', no: 'No' })}
      <p className="mt-1 text-sm">Qualifying categories: airplane, rotorcraft, powered-lift, weight-shift-control aircraft, powered parachute or airship. A rating held only at a lower certificate level does not qualify.</p>
    </div>}
    {data.training === 'unsure' && <p className="mt-2 text-sm"><a href={commercialContact} className={textLink}>Confirm your approved program and eligibility basis with Ryan.</a></p>}
    <details className="mt-3 rounded-md border border-stone-300 px-3">
      <summary className="min-h-11 cursor-pointer rounded py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-800">Additional circumstances (optional)</summary>
      <div className="border-t border-stone-200 py-2 text-sm">
        {circumstances.map(([key, label]) => <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
          <input type="checkbox" checked={key === 'foreignLicense' ? data.foreignLicense : flags[key]}
            className="size-5 shrink-0 accent-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            onChange={e => {
              const checked = e.target.checked;
              setData(previous => key === 'foreignLicense' ? { ...previous, foreignLicense: checked } :
                { ...previous, commercial: { ...defaults, ...previous.commercial, [key]: checked } });
            }} />{label}
        </label>)}
      </div>
    </details>
  </>;
}

export function CommercialPracticalTestFee() {
  const { data } = useWorkspace();
  return <PracticalTestFee serviceId={isInitial(data) ? commercialServices[data.airplaneClass] : commercialServices.additional}
    confirmFee={data.training === 'unsure'} allPathwayServices={[
      ['Initial ASEL', commercialServices.asel], ['Initial AMEL', commercialServices.amel], ['Additional category or class', commercialServices.additional],
    ]} />;
}

const experiencePrefix = (rows: ExperienceRow[]) => `experience.commercial.${rows === commercialTotals ? 'totals' : rows === commercialAselRows ? 'asel' : 'amel'}`;
export const commercialExperiencePrefix = (block: Extract<Block, { kind: 'experience-rows' }>) => experiencePrefix(block.rows);
export function commercialReviewKeys(section: GuideSection, tags: ReadonlySet<Pathway>) {
  function keys(block: Block): string[] {
    if (block.kind === 'checks') return block.items.map(([subject]) => reviewId(section.id, subject));
    if (block.kind === 'experience-rows') return block.rows.map((_, i) => `${commercialExperiencePrefix(block)}.${i}`).slice(...(block.rowRange ?? [0]));
    if (block.kind === 'maintenance') return commercialMaintenanceRows.map((_, i) => `maintenance.${i}`);
    if (block.kind === 'supplement') return block.blocks.flatMap(keys);
    return [];
  }
  return section.groups.filter(group => appliesTo(group.only, tags)).flatMap(group => group.blocks.flatMap(keys));
}

const from = (section: string, ...subjects: string[]) => subjects.map(label => ({ id: reviewId(section, label), label }));
type QuickItem = { id: string; label: string; note?: string };
const endorsement = (section: string, [subject, , label = subject]: Item): QuickItem => ({ id: reviewId(section, subject), label });
const experience = (rows: ExperienceRow[]): QuickItem[] => rows.map(([subject, minimum], i) => ({
  id: `${experiencePrefix(rows)}.${i}`, label: `${subject} — ${minimum}`,
  note: rows !== commercialTotals ? i === 1 ? commercialInstrumentCreditSummary : i === 6 ? commercialSoloGuidance : undefined : undefined,
}));
const quickGroups: { title: string; items: QuickItem[] }[] = [
  { title: 'Applicant eligibility and documents', items: [
    ...from('eligibility', 'Government-issued photo identification', 'Pilot certificate', 'Medical qualification and limitations (if applicable)', 'IACRA application', 'FAA Airman Knowledge Test Report (if required)', 'Applicable instrument privileges and certificate limitations'),
    ...from('packing', 'Applicant credentials and records available', 'Foreign-license documents available (if applicable)', 'Device documentation available'),
  ] },
  { title: 'Part 61 aeronautical experience', items: [...experience(commercialTotals), ...experience(commercialAselRows), ...experience(commercialAmelRows)] },
  { title: 'Approved training course', items: [
    ...from('part141', 'Approved course graduation certificate', 'Graduation credit and timing', 'Approved curriculum and training records'),
    ...from('timeline', 'Approved program basis and completion records'),
  ] },
  { title: 'Endorsements and appointment requirements', items: [
    ...[commercialEndorsementItems.initial, commercialEndorsementItems.category, commercialEndorsementItems.class, commercialEndorsementItems.prerequisites].map(item => endorsement('endorsements', item)),
    endorsement('retest', commercialEndorsementItems.retest),
    ...from('continuation', 'Remaining requirements and continuation credit'),
    ...from('packing', 'Original Notice of Disapproval available', 'Original Letter of Discontinuance available'),
  ] },
  { title: 'Aircraft, planning and arrival', items: [
    { id: 'maintenance.0', label: 'Annual inspection' },
    { id: 'maintenance.2', label: 'Airworthiness Directives (ADs)' },
    { id: 'maintenance.11', label: 'Practical test suitability' },
    ...from('airworthiness', 'Multiengine aircraft configuration and performance data'),
    ...from('planning', 'Actual practical test flight calculations'),
    ...from('packing', 'Aircraft documents and maintenance records available', 'Planning materials and equipment available', 'Practical test fee', 'Confirmed appointment and meeting location'),
  ] },
];
const applicableQuickGroups = (visibleIds: ReadonlySet<string>) =>
  quickGroups.map(group => ({ ...group, items: group.items.filter(item => visibleIds.has(item.id)) })).filter(group => group.items.length > 0);

export function commercialQuickCounts(data: Progress, visibleIds: ReadonlySet<string>) {
  const items = applicableQuickGroups(visibleIds).flatMap(group => group.items);
  return { total: items.length, reviewed: items.filter(item => data.statuses[item.id] === 'reviewed').length };
}

export const CommercialQuickReview = forwardRef<HTMLDivElement, { acs: string; visibleIds: ReadonlySet<string> }>(
  function CommercialQuickReview({ acs, visibleIds }, ref) {
    return <div ref={ref} className="space-y-3 text-sm leading-relaxed">
      <header data-print-only hidden>
        <h1>{commercialTitle} — Quick Review</h1>
        <p>Ryan Gauthier | FAA Designated Pilot Examiner | DPERyan.com</p>
        <p data-print-edition />
        <p>Applicable ACS: <a href={acs}>{commercialAcsLabel}</a></p>
      </header>
      <p className="pp-callout rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 p-4 text-emerald-950">These items share their completion status with the Complete Guide. {commercialScope}</p>
      {applicableQuickGroups(visibleIds).map(group => <section key={group.title} data-section={slug(group.title)} className="rounded-lg border border-stone-300 bg-white px-4 py-2 sm:px-5">
        <h2 className="pt-2 font-display text-xl text-slate-950">{group.title}</h2>
        <ul className="pp-checks divide-y divide-stone-200">{group.items.map(item => <li key={item.id}>
          <StatusControl {...item} inputPrefix="quick-review"><strong className="text-slate-950">{item.label}</strong></StatusControl>
          {item.note && <p className="pb-2">{item.note}</p>}
          {item.id === reviewId('endorsements', commercialEndorsementItems.prerequisites[0]) && visibleIds.has(reviewId('eligibility', 'FAA Airman Knowledge Test Report (if required)')) &&
            <p className="pb-2">Include review of knowledge test deficiencies, if applicable (A.2).</p>}
          {item.id === 'packing.practical-test-fee' && <CommercialPracticalTestFee />}
          {item.id === 'planning.actual-practical-test-flight-calculations' && <p>{PRACTICAL_TEST_FLIGHT_PLANNING}</p>}
        </li>)}</ul>
      </section>)}
    </div>;
  },
);
