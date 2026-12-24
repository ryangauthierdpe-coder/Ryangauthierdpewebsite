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
  return conditional || /when required|when applicable|if applicable|as applicable|if required|Part 141 graduation|Retest or continuation|Special documentation|Completed checklist|view-limiting|special airworthiness certificates/i.test(`${subject} ${description}`);
}
export const inspectionRefs = ['91.409(a)', '91.409(b)', '91.403', '91.207(d)', '91.207(c)', '91.413', '91.411', '91.171', '91.403', '91.417', '91.213', '61.45', '91.215 / § 91.225', '91.9'];
export const optionalInspection = (index: number) => ![2, 9, 11].includes(index);

export function Field({ id, label, type = 'text', note = false, suffix, compact = false, context }: { id: string; label: string; type?: string; note?: boolean; suffix?: string; compact?: boolean; context?: string }) {
  const { data, setData } = useWorkspace();
  const value = data.fields[id] ?? '';
  const update = (v: string) => setData(previous => {
    const fields = { ...previous.fields };
    if (v) fields[id] = v.slice(0, 2500);
    else delete fields[id];
    return { ...previous, fields };
  });
  return <label className={`pp-field block min-w-0 font-medium text-slate-800 ${compact ? 'pp-compact-field' : ''}`}>
    <span className={compact ? 'md:sr-only' : undefined} data-print-exclude={compact ? '' : undefined}>{label}{suffix && <span data-print-exclude className="font-normal"> {suffix}</span>}</span>
    {note ? <textarea data-field={id} className={`${fieldClass} resize-y`} rows={2} maxLength={2500} value={value} onChange={e => update(e.target.value)} />
      : <input data-field={id} aria-label={context ? `${label} — ${context}` : undefined} className={fieldClass} type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined}
        maxLength={type === 'text' ? 300 : undefined} value={value} onChange={e => update(e.target.value)} />}
  </label>;
}

export function StatusControl({ id, label, optional = false, separateOption = false, inputPrefix = 'review', children }: { id: string; label: string; optional?: boolean; separateOption?: boolean; inputPrefix?: string; children?: React.ReactNode }) {
  const { data, setData } = useWorkspace();
  const status = data.statuses[id] === 'na' && !optional ? '' : data.statuses[id] ?? '';
  const change = (value?: Status) => setData(previous => {
    const statuses = { ...previous.statuses };
    if (value) statuses[id] = value;
    else delete statuses[id];
    return { ...previous, statuses };
  });
  return <div className={`min-w-0 ${optional && !separateOption ? 'sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-x-2' : ''}`}>
    <label className={`pp-check-label flex min-h-11 cursor-pointer items-start gap-3 py-2.5 ${children ? '' : 'w-11 justify-center'}`}>
      <input id={`${inputPrefix}-${id}`} type="checkbox" data-review={id} data-na={status === 'na' ? '' : undefined}
        aria-label={label} checked={status === 'reviewed'} onChange={e => change(e.target.checked ? 'reviewed' : undefined)}
        className="mt-0.5 size-5 shrink-0 accent-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800" />
      {children && <span>{children}</span>}
    </label>
    {optional && !separateOption && <div className="-mt-2 ml-8 sm:mt-0 sm:ml-0"><NotApplicable id={id} label={label} /></div>}
  </div>;
}

const tableStyle = 'pp-table w-full border-collapse text-left';
const rowStyle = 'grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 border-b border-stone-200 py-2 last:border-b-0 md:table-row md:py-0';
const cellStyle = 'min-w-0 md:py-2 md:pr-3 md:align-top';

export function ExperienceAudit({ aircraft, prefix }: { aircraft: 'single-engine' | 'multiengine'; prefix: string }) {
  const references = ['', '', '(5)', '(1)', '(2)', '(2)(i)', '(2)(ii)', '(2)(ii)', '(3)', '(4)', '(5)(i)', '(5)(ii)', '(5)(ii)', '(5)(ii)', '(5)(iii)', '(5)(iii)'];
  return <div className="space-y-2">
    <p>Check each requirement after reviewing the supporting logbook entries. Actual experience is optional; a number alone does not verify training, routes, aircraft, flight characteristics, or dates.</p>
    <table role="table" aria-label={`${aircraft} experience worksheet`} className={tableStyle}>
      <thead className="pp-table-head sr-only md:not-sr-only"><tr>{['Reviewed', 'Experience requirement', 'Minimum', 'Actual (optional)'].map(title => <th scope="col" key={title} className="border-b border-stone-300 py-2 pr-2">{title}</th>)}</tr></thead>
      <tbody className="block md:table-row-group">{experienceRows(aircraft).map(([subject, minimum = ''], index) => {
      const id = `${prefix}.${index}`;
      return <tr role="row" key={id} className={rowStyle}>
        <td role="cell" className="row-span-3 align-top"><StatusControl id={id} label={subject} /></td>
        <th role="rowheader" scope="row" className={cellStyle}><label htmlFor={`review-${id}`} className="cursor-pointer text-slate-950">{subject}</label><span className="block font-normal">§ 61.109{aircraft === 'single-engine' ? '(a)' : '(b)'}{references[index]}</span></th>
        <td role="cell" className={`${cellStyle} md:w-28`}><span data-print-exclude className="md:hidden">Minimum: </span>{minimum}</td>
        <td role="cell" className={`${cellStyle} md:w-28`}><Field id={`${id}.actual`} label="Actual (optional)" context={subject} type="number" compact /></td>
      </tr>;
    })}</tbody></table>
  </div>;
}

export function DirectiveWorksheet() {
  const kind = 'ads';
  const { data, setData } = useWorkspace();
  const ids = data.rows[kind] ?? [];
  const spec = { title: 'Airworthiness Directive', fields: ['AD number', 'Method of compliance', 'Recurring status', 'Next compliance requirement (date or time)'] };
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
      <Field key={label} id={`${kind}.${row}.${i}`} label={label} />)}
    </div>
  </div>;
  return <div className="space-y-3">
    <h3 className="text-base font-semibold text-slate-950">Individual Airworthiness Directives</h3>
    {!ids.length && <p data-print-exclude>No entries yet.</p>}
    {ids.map((id, index) => renderRow(id, index))}
    {renderRow('blank', 0, true)}
    <button type="button" data-print-exclude className={secondaryLink} disabled={ids.length >= 60} onClick={add}>Add {spec.title.toLowerCase()}</button>
  </div>;
}

const intervalMonths: Record<number, number> = { 0: 12, 3: 12, 5: 24, 6: 24 };
export function MaintenanceWorksheet() {
  return <div className="space-y-2">
    <p>Use the signed maintenance records to review each applicable item. Dates and aircraft times are optional; follow the aircraft’s applicable inspection program.</p>
    <table role="table" aria-label="Aircraft inspection and maintenance worksheet" className={tableStyle}>
      <thead className="pp-table-head sr-only md:not-sr-only"><tr>{['Reviewed', 'Inspection or maintenance requirement', 'Last completed (optional)', 'Next due (optional)'].map(title => <th scope="col" className="border-b border-stone-300 py-2 pr-2" key={title}>{title}</th>)}</tr></thead>
      <tbody className="block md:table-row-group">{maintenanceRows.map(([subject, description], index) => {
        const id = `maintenance.${index}`;
        const date = [0, 2, 3, 4, 5, 6, 7, 8].includes(index);
        const time = [1, 2, 8].includes(index);
        return <tr role="row" key={subject} className={rowStyle}>
          <td role="cell" className="row-span-3 align-top">
            <StatusControl id={id} label={subject} optional={optionalInspection(index)} separateOption />
          </td>
          <th scope="row" role="rowheader" className={`${cellStyle} font-normal`}>
            <label htmlFor={`review-${id}`} className="cursor-pointer font-semibold text-slate-950">{subject}</label> <span className="whitespace-normal">· § {inspectionRefs[index]}</span>
            <p>{description}</p>
            {optionalInspection(index) && <NotApplicable id={id} label={subject} />}
          </th>
          <td role="cell" className={`${cellStyle} space-y-1 md:w-[24%]`}>
            {date && <Field id={`${id}.last`} label="Last completed date" context={subject} type="date" />}
            {time && <Field id={`${id}.aircraft-time`} label="Last completed (aircraft hours)" context={subject} type="number" />}
          </td>
          <td role="cell" className={`${cellStyle} space-y-1 md:w-[24%]`}>
            {date && <Field id={`${id}.due`} label="Next due date" context={subject} type="date" />}
            {time && <Field id={`${id}.due-time`} label="Next due (aircraft hours)" context={subject} type="number" />}
          </td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function NotApplicable({ id, label }: { id: string; label: string }) {
  const { data, setData } = useWorkspace();
  const skipped = data.statuses[id] === 'na';
  return <button type="button" data-print-exclude aria-label={`Not applicable: ${label}`} aria-pressed={skipped}
    onClick={() => setData(previous => {
      const statuses = { ...previous.statuses };
      if (statuses[id] === 'na') delete statuses[id];
      else statuses[id] = 'na';
      return { ...previous, statuses };
    })} className={`min-h-11 rounded text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-800 ${skipped ? 'font-semibold text-emerald-900 underline' : 'text-slate-700'}`}>Not applicable</button>;
}

export function MaintenanceTools() {
  const { data } = useWorkspace();
  return <div className="space-y-4">
    <h3 className="text-base font-semibold text-slate-950">Aircraft details and inspection reminders</h3>
    <div className={worksheetGrid}>
      <Field id="aircraft.registration" label="Aircraft registration (optional)" />
      <Field id="aircraft.model" label="Aircraft make and model" />
      <Field id="aircraft.time" label="Current aircraft time in service (hours)" type="number" />
      <Field id="aircraft.program" label="Applicable inspection program" />
    </div>
    <p>Reminders use dates or times from the maintenance worksheet. They are preparation aids, not airworthiness determinations.</p>
    {maintenanceRows.map(([subject], index) => {
      const id = `maintenance.${index}`;
      const current = data.fields['aircraft.time'];
      const last = data.fields[`${id}.aircraft-time`];
      const next = data.fields[`${id}.due-time`];
      const end = next !== undefined ? Number(next) : index === 1 && last !== undefined ? Number(last) + 100 : NaN;
      const applicable = data.statuses[id] !== 'na';
      const result = applicable && current !== undefined && Number.isFinite(end)
        ? `${end.toFixed(1)} hours due; ${(end - Number(current)).toFixed(1)} hours remaining on the entered figures.` : '';
      if (!result && !(applicable && data.fields[`${id}.last`] && (intervalMonths[index] || index === 7))) return null;
      return <div data-result key={subject}>
        <p><strong className="text-slate-950">{subject}</strong></p>
        {applicable && data.fields[`${id}.last`] && (intervalMonths[index] || index === 7) && <p data-result className="my-2">
          {index === 7 ? `VOR check: ${dateReminder(data.fields[`${id}.last`], data.date, 30, 'days')}` :
            dateReminder(data.fields[`${id}.last`], data.date, intervalMonths[index], 'expiry')}
        </p>}
        {result && <p data-result className="my-2">{result}</p>}
      </div>;
    })}
    <DirectiveWorksheet />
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
