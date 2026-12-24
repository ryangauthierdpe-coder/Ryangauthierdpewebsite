import { createContext, useContext, type Dispatch, type SetStateAction } from 'react';
import { experienceRows, maintenanceRows } from './private-pilot-guide-content';
import { dateReminder, type Progress, type Status } from './preparation-progress';
import { secondaryLink } from './site-ui';

export const fieldClass = 'mt-1 block min-h-11 w-full min-w-0 rounded-md border border-stone-400 bg-white px-3 py-2 text-sm text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
const card = 'min-w-0 rounded-lg border border-stone-200 bg-[#faf9f5] p-3 sm:p-4';
export const worksheetGrid = 'grid min-w-0 gap-3 sm:grid-cols-2';
export const WorkspaceContext = createContext<{ data: Progress; setData: Dispatch<SetStateAction<Progress>> } | null>(null);
export const useWorkspace = () => useContext(WorkspaceContext)!;
export const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function canSkip(subject: string, description = '', conditional = false) {
  if (/^A\.(1|77) —|^IACRA instructor recommendation/.test(subject)) return false;
  return conditional || /when required|when applicable|if applicable|as applicable|if required|Part 141 graduation|Retest or continuation|Special documentation|Completed checklist|view-limiting/i.test(`${subject} ${description}`);
}
export const inspectionRefs = ['91.409(a)', '91.409(b)', '91.403', '91.207(d)', '91.207(c)', '91.413', '91.411', '91.171', '91.403', '91.417', '91.213', '61.45', '91.215 / § 91.225', '91.9'];
export const optionalInspection = (index: number) => ![9, 11].includes(index);

export function Field({ id, label, type = 'text', note = false, suffix }: { id: string; label: string; type?: string; note?: boolean; suffix?: string }) {
  const { data, setData } = useWorkspace();
  const value = data.fields[id] ?? '';
  const update = (v: string) => setData(previous => {
    const fields = { ...previous.fields };
    if (v) fields[id] = v.slice(0, 2500);
    else delete fields[id];
    return { ...previous, fields };
  });
  return <label className="pp-field block min-w-0 font-medium text-slate-800">
    <span>{label}{suffix && <span data-print-exclude className="font-normal"> {suffix}</span>}</span>
    {note ? <textarea data-field={id} className={`${fieldClass} resize-y`} rows={2} maxLength={2500} value={value} onChange={e => update(e.target.value)} />
      : <input data-field={id} className={fieldClass} type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined}
        maxLength={type === 'text' ? 300 : undefined} value={value} onChange={e => update(e.target.value)} />}
  </label>;
}

export function StatusControl({ id, label, optional = false }: { id: string; label: string; optional?: boolean }) {
  const { data, setData } = useWorkspace();
  const status = data.statuses[id] === 'na' && !optional ? '' : data.statuses[id] ?? '';
  return <select data-review={id} aria-label={`Review status: ${label}`} value={status}
    onChange={e => {
      const value = e.target.value as Status | '';
      setData(previous => {
        const statuses = { ...previous.statuses };
        if (value) statuses[id] = value;
        else delete statuses[id];
        return { ...previous, statuses };
      });
    }}
    className={`block min-h-11 w-full max-w-52 rounded-md border px-2.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 ${status === 'reviewed' ? 'border-emerald-700 bg-emerald-50 text-emerald-950' : 'border-stone-400 bg-white text-slate-800'}`}>
    <option value="">Not reviewed</option><option value="reviewed">Reviewed</option>{optional && <option value="na">Not applicable</option>}
  </select>;
}

export function ExperienceAudit({ aircraft, prefix }: { aircraft: 'single-engine' | 'multiengine'; prefix: string }) {
  const { data } = useWorkspace();
  const references = ['', '', '(5)', '(1)', '(2)', '(2)(i)', '(2)(ii)', '(2)(ii)', '(3)', '(4)', '(5)(i)', '(5)(ii)', '(5)(ii)', '(5)(ii)', '(5)(iii)', '(5)(iii)'];
  return <div className="space-y-3">
    <p>Enter numbers in the units shown. A numerical comparison does not verify the required flight, training, route, aircraft, dates, or logbook entries. Review each supporting entry independently.</p>
    {experienceRows(aircraft).map(([subject, minimum = ''], index) => {
      const id = `${prefix}.${index}`;
      const actual = data.fields[`${id}.actual`];
      const target = Number(minimum.match(/\d+/)?.[0]);
      const above = minimum.startsWith('More than');
      const verify = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].includes(index);
      const met = actual !== undefined && Number.isFinite(Number(actual)) && (above ? Number(actual) > target : Number(actual) >= target);
      const feedback = !actual ? 'Not entered' : !met ? 'Below numerical minimum' : verify && data.statuses[id] !== 'reviewed' ?
        'Numerical minimum met · Additional verification required' : 'Numerical minimum met';
      return <article key={subject} className={`pp-entry ${card}`}>
        <p className="font-semibold text-slate-950">{subject}</p>
        <p className="mb-2">§ 61.109{aircraft === 'single-engine' ? '(a)' : '(b)'}{references[index]} · Minimum: {minimum}</p>
        <div className={worksheetGrid}>
          <Field id={`${id}.actual`} label="Actual experience" type="number" />
          <Field id={`${id}.reference`} label="Logbook page or entry" />
          <StatusControl id={id} label={subject} />
          <p data-result className="self-center font-medium text-slate-800">{feedback}</p>
        </div>
        {verify && <p className="mt-2">Before marking reviewed, confirm applicable flight characteristics and dates against the actual entry.</p>}
        <div className="mt-2"><Field id={`${id}.notes`} label="Verification notes" note /></div>
      </article>;
    })}
  </div>;
}

function Toggle({ id, label }: { id: string; label: string }) {
  const { data, setData } = useWorkspace();
  return <label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium text-slate-800">
    <input type="checkbox" data-field={id} checked={data.fields[id] === 'yes'}
      className="ml-1 size-4 accent-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800"
      onChange={e => {
        const checked = e.target.checked;
        setData(previous => {
          const fields = { ...previous.fields };
          if (checked) fields[id] = 'yes'; else delete fields[id];
          return { ...previous, fields };
        });
      }} />
    {label}
  </label>;
}
const rowTypes = {
  flights: { title: 'Qualifying flight', fields: ['Flight date', 'Departure airport', 'Destination airport', 'Total distance (NM)', 'Relevant straight-line distance (NM)', 'Number and type of landings', 'Logbook reference', 'Qualifying flight details / notes'] },
  knowledge: { title: 'Knowledge test deficiency', fields: ['ACS code', 'Subject area or topic', 'Notes'] },
  ads: { title: 'Airworthiness Directive', fields: ['AD number', 'Method of compliance', 'Recurring status', 'Next compliance requirement (date or time)', 'Logbook entry reference', 'Notes'] },
} as const;
export function RepeatableWorksheet({ kind }: { kind: keyof typeof rowTypes }) {
  const { data, setData } = useWorkspace();
  const ids = data.rows[kind] ?? [];
  const spec = rowTypes[kind];
  function add() {
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    setData(previous => ({ ...previous, rows: { ...previous.rows, [kind]: [...(previous.rows[kind] ?? []), id] } }));
  }
  function remove(id: string) {
    if (!window.confirm(`Remove this ${spec.title.toLowerCase()} and its entries?`)) return;
    setData(previous => ({
      ...previous,
      rows: { ...previous.rows, [kind]: (previous.rows[kind] ?? []).filter(row => row !== id) },
      fields: Object.fromEntries(Object.entries(previous.fields).filter(([key]) => !key.startsWith(`${kind}.${id}.`))),
    }));
  }
  const renderRow = (row: string, index: number, placeholder = false) => <div key={row} hidden={placeholder}
    data-blank-template={placeholder ? '' : undefined} data-repeat-value={!placeholder ? '' : undefined} className={`pp-entry ${card}`}>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <p className="font-semibold text-slate-950">{spec.title}{!placeholder && ` ${index + 1}`}</p>
      {!placeholder && <button type="button" data-print-exclude className={secondaryLink} onClick={() => remove(row)} aria-label={`Remove ${spec.title.toLowerCase()} ${index + 1}`}>Remove</button>}
    </div>
    <div className={worksheetGrid}>{spec.fields.map((label, i) =>
      <Field key={label} id={`${kind}.${row}.${i}`} label={label} type={label === 'Flight date' ? 'date' : label.endsWith('(NM)') ? 'number' : 'text'} note={/notes$/i.test(label)} />)}
    </div>
    {kind === 'knowledge' && <div className={worksheetGrid}>
      <Toggle id={`${kind}.${row}.review`} label="Reviewed with instructor" />
      <Toggle id={`${kind}.${row}.endorsement`} label="Applicable endorsement verified" />
    </div>}
    {kind === 'flights' && <Toggle id={`${kind}.${row}.verified`} label="Qualifying flight characteristics verified against the logbook" />}
  </div>;
  return <div className="space-y-3">
    {kind === 'knowledge' && <div><h5 className="text-base font-semibold text-slate-950">Knowledge Test Deficiency Worksheet</h5><p>Optional: record missed ACS codes for review with your instructor. No test report upload is needed.</p></div>}
    {kind === 'ads' && <h5 className="text-base font-semibold text-slate-950">Individual Airworthiness Directives</h5>}
    {!ids.length && <p data-print-exclude>No entries yet.</p>}
    {ids.map((id, index) => renderRow(id, index))}
    {renderRow('blank', 0, true)}
    <button type="button" data-print-exclude className={secondaryLink} disabled={ids.length >= 60} onClick={add}>Add {spec.title.toLowerCase()}</button>
  </div>;
}

const intervalMonths: Record<number, number> = { 0: 12, 3: 12, 5: 24, 6: 24 };
export function MaintenanceWorksheet() {
  const { data } = useWorkspace();
  return <div className="space-y-4">
    <div className={`pp-entry ${card} ${worksheetGrid}`}>
      <Field id="aircraft.registration" label="Aircraft registration (optional)" />
      <Field id="aircraft.model" label="Aircraft make and model" />
      <Field id="aircraft.time" label="Current aircraft time in service (hours)" type="number" />
      <Field id="aircraft.program" label="Applicable inspection program" />
    </div>
    <p>Record the applicable program and compare dates or time in service to signed records. Date and time outputs are preparation aids, not airworthiness determinations. Enter a different due date or time when the applicable program requires it.</p>
    {maintenanceRows.map(([subject, description], index) => {
      const id = `maintenance.${index}`;
      const current = data.fields['aircraft.time'];
      const last = data.fields[`${id}.aircraft-time`];
      const next = data.fields[`${id}.due-time`];
      const end = next !== undefined ? Number(next) : index === 1 && last !== undefined ? Number(last) + 100 : NaN;
      const applicable = data.statuses[id] !== 'na';
      const result = applicable && current !== undefined && Number.isFinite(end)
        ? `${end.toFixed(1)} hours due; ${(end - Number(current)).toFixed(1)} hours remaining on the entered figures.` : '';
      return <article className={`pp-entry ${card}`} key={subject}>
        <p><strong className="text-slate-950">{subject}</strong> · § {inspectionRefs[index]}</p>
        <p className="mb-2">{description}</p>
        <div className={worksheetGrid}>
          <Field id={`${id}.last`} type="date" label="Date last completed" />
          <Field id={`${id}.aircraft-time`} type="number" label="Time in service at completion (hours)" />
          <Field id={`${id}.due`} type="date" label="Recorded next due date" />
          <Field id={`${id}.due-time`} type="number" label="Recorded next due time in service (hours)" />
          <Field id={`${id}.reference`} label="Logbook page or entry" />
          <div className="self-end"><StatusControl id={id} label={subject} optional={optionalInspection(index)} /></div>
        </div>
        {applicable && data.fields[`${id}.last`] && (intervalMonths[index] || index === 7) && <p data-result className="my-2">
          {index === 7 ? `VOR check: ${dateReminder(data.fields[`${id}.last`], data.date, 30, 'days')}` :
            dateReminder(data.fields[`${id}.last`], data.date, intervalMonths[index], 'expiry')}
        </p>}
        {result && <p data-result className="my-2">{result}</p>}
        <div className="mt-2"><Field id={`${id}.notes`} label="Remaining time, disposition or notes" note /></div>
      </article>;
    })}
    <RepeatableWorksheet kind="ads" />
  </div>;
}

export function DateWorksheet({ topic }: { topic: 'eligibility' | 'training' | 'graduation' | 'credit' }) {
  const { data } = useWorkspace();
  const training = topic === 'training';
  const applicableTestWindow = data.training === 'part61' && (data.certificate === 'asel' || data.certificate === 'amel');
  const ids = { eligibility: 'knowledge-date', training: 'training-date', graduation: 'graduation-date', credit: 'discontinued-date' };
  const labels = { eligibility: 'Knowledge test pass date (if required)', training: 'Preparation training date', graduation: 'Part 141 graduation date', credit: 'Date the previous test stopped' };
  const value = data.fields[ids[topic]] ?? '';
  return <div className={`pp-entry ${card}`}>
    <p className="font-semibold text-slate-950">Optional date check</p>
    <p>Preparation aid only. Verify the dates, applicability, and official records independently.</p>
    <div className={`my-2 ${worksheetGrid}`}>
      <Field id={ids[topic]} label={labels[topic]} type="date" />
      {training && <Field id="application-date" label="Practical test application date" type="date" />}
    </div>
    {training ? <>
      <p><strong>Application month, § 61.39(a)(6):</strong> <span data-result>{dateReminder(value, data.fields['application-date'] ?? '', 2, 'training')}</span></p>
      <p data-inactive={!applicableTestWindow ? '' : undefined} hidden={!applicableTestWindow}><strong>Test month, § 61.109(a)(4) or (b)(4):</strong> <span data-result>{dateReminder(value, data.date, 2, 'training')}</span></p>
    </> : <p data-result>{dateReminder(value, data.date, topic === 'eligibility' ? 24 : 60, topic === 'eligibility' ? 'expiry' : 'days')}</p>}
  </div>;
}
