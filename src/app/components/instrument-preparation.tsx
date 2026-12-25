import { forwardRef } from 'react';
import { instrumentAcsLabel, instrumentContact, instrumentScope, instrumentSections, instrumentServiceId, instrumentTime, instrumentTitle, standardPic } from './instrument-guide-content';
import { appliesTo, reviewId, slug, type Block, type ExperienceRow, type GuideSection, type MaintenanceRow, type Pathway } from './preparation-guide-model';
import { airplaneClasses, appointmentTypes, type Progress } from './preparation-progress';
import { Callout, PathwaySelect, pathwayGrid, QuickRequirement, QuickSection } from './preparation-ui';
import { fieldClass, useWorkspace } from './preparation-worksheets';
import { approvedTrainingOptions, checklistIndex, sectionTitles } from './preparation-editorial';
import { PracticalTestFee } from './preparation-pathway-controls';
import { PRACTICAL_TEST_FLIGHT_PLANNING } from './preparation-shared';
import { maintenanceRows } from './private-pilot-guide-content';
import { textLink } from './site-ui';

const trainingLabels = approvedTrainingOptions;
const aircraftOptions = { asel: 'Single-Engine Land (ASEL)', amel: 'Multiengine Land (AMEL)' };
const circumstances = [
  ['otherRating', 'I already hold an instrument rating in another aircraft category.'],
  ['concurrent', 'I am applying concurrently for my Private Pilot Certificate and Instrument Rating.'],
  ['foreignLicense', 'I hold an FAA certificate issued on the basis of a foreign pilot license.'],
  ['device', 'I intend to use simulator or aviation training device experience toward my eligibility.'],
] as const;
const defaults = { otherRating: false, concurrent: false, device: false };
const inspectionNotes: Record<string, string> = {
  '91.207(d)': 'If applicable, verify the 12-calendar-month inspection. Verify battery requirements separately.',
  '91.411': 'If operating under IFR in controlled airspace, verify the altimeter, static pressure system, and automatic pressure altitude reporting tests within the preceding 24 calendar months, and any required tests following relevant maintenance.',
  '91.413': 'If using the transponder, verify the 24-calendar-month inspection and any required tests following installation or maintenance.',
};
const conditionalInspections = new Set(['91.409(b)', '91.207(d)', '91.207(c)', '91.413', '91.411', '91.171']);
// The Instrument equipment section covers § 61.45; keep worksheet indexes stable.
export const omittedInstrumentMaintenanceRows: ReadonlySet<number> = new Set([11]);
export const instrumentMaintenanceRows: MaintenanceRow[] = maintenanceRows.map(([subject, description, reference, tracking]) =>
  [conditionalInspections.has(reference) ? `${subject} (if applicable)` : subject, inspectionNotes[reference] ?? description, reference, tracking]);

export function InstrumentPracticalTestFee() {
  const { data } = useWorkspace();
  return <PracticalTestFee serviceId={instrumentServiceId} confirmFee={data.instrument?.concurrent || data.training === 'unsure'} />;
}

export function instrumentTags(data: Progress): ReadonlySet<Pathway> {
  const flags = data.instrument ?? defaults;
  return new Set<Pathway>([
    data.training === 'part61' ? 'ir-part61' : data.training === 'part141' ? 'part141' : 'ir-other-program',
    flags.otherRating ? 'ir-other-rating' : 'ir-knowledge',
    flags.concurrent ? 'ir-concurrent' : 'ir-standard-pic',
    ...(data.airplaneClass === 'amel' ? ['ir-multiengine'] as const : []),
    ...(flags.device ? ['ir-device'] as const : []),
    ...(data.foreignLicense ? ['foreign-license'] as const : []),
    ...(data.appointment !== 'initial' ? [data.appointment] : []),
  ]);
}

export function instrumentPathway(data: Progress) {
  return ['Instrument–Airplane', airplaneClasses[data.airplaneClass], trainingLabels[data.training], appointmentTypes[data.appointment]].join(' · ');
}

export function instrumentEdition(data: Progress) {
  const flags = data.instrument ?? defaults;
  return [instrumentPathway(data), flags.otherRating && 'Instrument rating held in another aircraft category',
    flags.concurrent && 'Concurrent Private Pilot application', data.foreignLicense && 'Foreign-based FAA certificate',
    flags.device && 'Training device credit claimed', data.date && `Practical test: ${data.date}`].filter(Boolean).join(' · ');
}

export function InstrumentPathwayControls() {
  const { data, setData } = useWorkspace();
  const flags = data.instrument ?? defaults;
  function selector<K extends 'training' | 'airplaneClass' | 'appointment'>(key: K, label: string, options: Record<Progress[K], string>) {
    return <PathwaySelect label={label} value={data[key]} options={options} onChange={value => setData(previous => ({ ...previous, [key]: value }))} />;
  }
  return <>
    <div className={pathwayGrid}>
      {selector('training', 'Training Pathway', trainingLabels)}
      {selector('airplaneClass', 'Test aircraft', aircraftOptions)}
      {selector('appointment', 'Appointment type', appointmentTypes)}
      <label className="block min-w-0 text-sm font-semibold">Practical Test Date (optional)
        <input className={fieldClass} type="date" value={data.date} onChange={event => {
          const date = event.target.value;
          setData(previous => ({ ...previous, date }));
        }} />
      </label>
    </div>
    <p className="mt-2 text-sm">Instrument–Airplane is a category-level rating. The aircraft selection only changes test aircraft guidance.</p>
    {data.training === 'unsure' && <p className="text-sm"><a className={textLink} href={instrumentContact}>Contact Ryan to confirm your approved program requirements.</a></p>}
    <details className="mt-3 rounded-md border border-stone-300 px-3">
      <summary className="min-h-11 cursor-pointer rounded py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-800">Additional Circumstances (optional)</summary>
      <div className="border-t border-stone-200 py-2 text-sm">
        {circumstances.map(([key, label]) => <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
          <input type="checkbox" checked={key === 'foreignLicense' ? data.foreignLicense : flags[key]}
            className="size-5 shrink-0 accent-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            onChange={e => {
              const checked = e.target.checked;
              setData(previous => key === 'foreignLicense' ? { ...previous, foreignLicense: checked } :
                { ...previous, instrument: { ...defaults, ...previous.instrument, [key]: checked } });
            }} />{label}
        </label>)}
      </div>
    </details>
    {flags.concurrent && <p className="text-sm">Coordinate concurrent tests with your instructor and <a className={textLink} href={instrumentContact}>Ryan in advance</a>.</p>}
    {flags.otherRating && <p className="mt-2 text-sm">Your existing FAA instrument rating removes the requirement to take another instrument knowledge test under § 61.65(a)(7).</p>}
  </>;
}

const experiencePrefix = (rows: ExperienceRow[]) => `experience.instrument.${slug(rows[0][0])}`;
export const instrumentExperiencePrefix = (block: Extract<Block, { kind: 'experience-rows' }>) => experiencePrefix(block.rows);

export function instrumentReviewKeys(section: GuideSection, tags: ReadonlySet<Pathway>) {
  function keys(block: Block): string[] {
    if (block.kind === 'checks') return block.items.map(([subject]) => reviewId(section.id, subject));
    if (block.kind === 'experience-rows') return block.rows.map((_, i) => `${instrumentExperiencePrefix(block)}.${i}`).slice(...(block.rowRange ?? [0]));
    if (block.kind === 'maintenance') return instrumentMaintenanceRows.flatMap((_, i) => omittedInstrumentMaintenanceRows.has(i) ? [] : [`maintenance.${i}`]);
    if (block.kind === 'supplement') return block.blocks.flatMap(keys);
    return [];
  }
  return section.groups.filter(group => appliesTo(group.only, tags)).flatMap(group => group.blocks.flatMap(keys));
}

const checklist = checklistIndex(instrumentSections);
type QuickItem = { id: string; label: string; note?: string };
const check = (section: string, subject: string, note?: string): QuickItem => ({ id: reviewId(section, subject), label: subject, note });
const from = (section: string, ...subjects: string[]) => subjects.map(label => check(section, label));
const experienceItems = (rows: ExperienceRow[], labels: string[]): QuickItem[] =>
  labels.map((note, index) => ({ id: `${experiencePrefix(rows)}.${index}`, label: rows[index][0], note }));
const quickGroups = [
  { title: sectionTitles.eligibility, items: [
    ...from('eligibility', 'Government-issued photo identification', 'Pilot certificate', 'Medical qualification (if applicable)', 'IACRA application', 'FAA Airman Knowledge Test Report', 'Pilot logbook and training records', 'Foreign-license documentation (if applicable)'),
    ...from('packing', 'Part 141 course documents available', 'Other approved program records available', 'Device documentation available'),
  ] },
  { title: sectionTitles.experience, items: [
    ...experienceItems(standardPic, ['50 hours of qualifying PIC cross-country experience', '10 of those hours in airplanes']),
    check('experience', 'Concurrent cross-country credit and required totals', 'Concurrent application: 50 hours of qualifying cross-country time, including 10 in airplanes, with § 61.65(g) credit as applicable'),
    ...experienceItems(instrumentTime, [
      '40 hours of qualifying actual or simulated instrument experience',
      '15 of those hours of instrument instruction from an authorized instrument-airplane instructor',
      '3 hours of instrument flight training in an appropriate airplane within two calendar months before the test',
    ]),
  ] },
  { title: 'Part 61 Qualifying 250-NM IFR Cross-Country', items: [
    check('experience', 'Airplane and authorized instructor', 'Completed in an airplane with an authorized instructor'),
    check('experience', 'Conducted under IFR', 'Conducted under IFR with a flight plan filed with ATC'),
    check('experience', 'Qualifying 250-NM route', '250 NM along airways or ATC-directed routing'),
    ...from('experience', 'Instrument approach at each airport'),
    check('experience', 'Three different kinds of approaches', 'Three different kinds of approaches using navigation systems'),
    ...from('experience', 'IFR cross-country documentation'),
  ] },
  { title: 'Part 141 Approved Course', items: [
    ...from('part141', 'Graduation certificate'),
    check('part141', 'Graduation date', 'Practical test within 60 days of graduation for § 61.71 credit'),
    ...from('part141', 'Approved course training records', 'Approved curriculum requirements', 'Stage checks and end-of-course checks', 'Qualifying IFR cross-country under the approved curriculum'),
  ] },
  { title: sectionTitles.endorsements, items: [
    ...from('endorsements', 'Instrument training and practical test recommendation', 'Practical test prerequisites and recent preparation'),
    ...from('retest', 'Additional training and retest endorsement'),
    ...from('packing', 'Original Notice of Disapproval available', 'Original Letter of Discontinuance available'),
  ] },
  { title: sectionTitles.airworthiness, items: [
    ...from('packing', 'Aircraft documents and maintenance records available'),
    { id: 'maintenance.0', label: instrumentMaintenanceRows[0][0] },
    { id: 'maintenance.2', label: instrumentMaintenanceRows[2][0] },
  ] },
  { title: sectionTitles.equipment, items: [
    ...from('equipment', 'Flight instruments', 'Instrument approach capability', 'Multiengine test suitability and published VMC'),
  ] },
  { title: sectionTitles.planning, items: [
    ...from('planning', 'Actual practical test flight calculations'),
  ] },
  { title: 'Day-of-Test Preparation', items: [
    ...from('packing', 'Current charts and instrument procedures', 'Planning materials available', 'View-limiting device and headset', 'Practical test fee', 'Appointment and arrival arrangements'),
  ] },
];

export function instrumentQuickCounts(data: Progress, visibleIds: ReadonlySet<string>) {
  const items = quickGroups.flatMap(group => group.items).filter(item => visibleIds.has(item.id));
  return { total: items.length, reviewed: items.filter(item => data.statuses[item.id] === 'reviewed').length };
}

export const InstrumentQuickReview = forwardRef<HTMLDivElement, { acs: string; visibleIds: ReadonlySet<string> }>(
  function InstrumentQuickReview({ acs, visibleIds }, ref) {
    return <div ref={ref} className="space-y-3 text-sm leading-relaxed">
      <header data-print-only hidden>
        <h1>{instrumentTitle}</h1>
        <p>Ryan Gauthier | FAA Designated Pilot Examiner | DPERyan.com</p>
        <p data-print-edition />
        <p>Applicable ACS: <a href={acs}>{instrumentAcsLabel}</a></p>
      </header>
      <Callout><p>Use Quick Review for a final check against the complete guide. Items share the same checkboxes as the complete guide. {instrumentScope}</p></Callout>
      {quickGroups.map(group => ({ ...group, items: group.items.filter(item => visibleIds.has(item.id)) })).filter(group => group.items.length > 0)
        .map(group => <QuickSection key={group.title} title={group.title}>
          <ul className="pp-checks divide-y divide-stone-200">
            {group.items.map(item => <QuickRequirement key={item.id} {...item} source={checklist.get(item.id)}>
              {item.note && <p className="pb-2">{item.note}</p>}
              {item.id === 'packing.practical-test-fee' && <InstrumentPracticalTestFee />}
              {item.id === 'planning.actual-practical-test-flight-calculations' && <p>{PRACTICAL_TEST_FLIGHT_PLANNING}</p>}
            </QuickRequirement>)}
          </ul>
        </QuickSection>)}
    </div>;
  },
);
