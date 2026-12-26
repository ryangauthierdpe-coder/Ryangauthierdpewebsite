import { createContext, Fragment, useContext, useId, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { activeTags } from './private-pilot-applicability';
import type { Aircraft, ExperienceRow, MaintenanceRow } from './preparation-guide-model';
import { dateReminder, type Progress } from './preparation-progress';
import { secondaryLink } from './site-ui';
import { experienceTitle, guideTitleCase, requirementTitle } from './preparation-editorial';

export const fieldClass = 'mt-1 block min-h-11 w-full min-w-0 rounded-md border border-stone-400 bg-white px-3 py-2 text-sm text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
const card = 'min-w-0 rounded-lg border border-stone-200 bg-[#faf9f5] p-3 sm:p-4';
export const worksheetGrid = 'grid min-w-0 gap-3 sm:grid-cols-2';
export const WorkspaceContext = createContext<{ data: Progress; setData: Dispatch<SetStateAction<Progress>> } | null>(null);
export const useWorkspace = () => useContext(WorkspaceContext)!;

export function Field({ id, label, type = 'text', note = false, suffix, compact = false, context }: { id: string; label: string; type?: string; note?: boolean; suffix?: string; compact?: boolean; context?: string }) {
  const title = guideTitleCase(label);
  const { data, setData } = useWorkspace();
  const value = data.fields[id] ?? '';
  const update = (v: string) => setData(previous => {
    const fields = { ...previous.fields };
    if (v) fields[id] = v.slice(0, 2500);
    else delete fields[id];
    return { ...previous, fields };
  });
  return <label className={`pp-field block min-w-0 font-medium text-slate-800 ${compact ? 'pp-compact-field' : ''}`}>
    <span className={compact ? 'md:sr-only' : undefined} data-print-exclude={compact ? '' : undefined}>{title}{suffix && <span data-print-exclude className="font-normal"> {suffix}</span>}</span>
    {note ? <textarea data-field={id} className={`${fieldClass} resize-y`} rows={2} maxLength={2500} value={value} onChange={e => update(e.target.value)} />
      : <input data-field={id} aria-label={context ? `${title} — ${requirementTitle(context)}` : undefined} className={fieldClass} type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined}
        maxLength={type === 'text' ? 300 : undefined} value={value} onChange={e => update(e.target.value)} />}
  </label>;
}

export function StatusControl({ id, label, inputPrefix = 'review', children }: { id: string; label: string; inputPrefix?: string; children?: React.ReactNode }) {
  const { data, setData } = useWorkspace();
  const change = (checked: boolean) => setData(previous => {
    const statuses = { ...previous.statuses };
    if (checked) statuses[id] = 'reviewed';
    else delete statuses[id];
    return { ...previous, statuses };
  });
  const checked = data.statuses[id] === 'reviewed';
  return <label className={`pp-check-label flex min-h-11 min-w-0 cursor-pointer items-start gap-3 rounded px-2 py-2.5 ${children ? checked ? 'bg-emerald-50' : 'hover:bg-stone-50' : 'w-11 justify-center'}`}>
      <input id={`${inputPrefix}-${id}`} type="checkbox" data-review={id}
        aria-label={label} checked={checked} onChange={e => change(e.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800" />
      {children && <span>{children}</span>}
  </label>;
}

const tableStyle = 'pp-table w-full border-collapse text-left';
const rowStyle = 'grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 border-b border-stone-200 py-2 last:border-b-0 has-checked:bg-emerald-50 md:table-row md:py-0';
const cellStyle = 'min-w-0 md:py-2 md:pr-3 md:align-top';

function WorksheetToggle({ open, toggle, tableId }: { open: boolean; toggle: () => void; tableId: string }) {
  return <button data-print-exclude type="button" aria-expanded={open} aria-controls={tableId} className={secondaryLink} onClick={toggle}>
    {open ? 'Hide Optional Worksheet Fields' : 'Show Optional Worksheet Fields'}
  </button>;
}

export function ExperienceAudit({ aircraft, prefix, rows, startIndex = 0, rowIndices, renderGuidance }: { aircraft: Aircraft | 'instrument-airplane' | 'commercial-airplane'; prefix: string; rows: ExperienceRow[]; startIndex?: number; rowIndices?: readonly number[]; renderGuidance?: (index: number) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const tableId = useId();
  return <div className="space-y-2">
    <WorksheetToggle open={open} toggle={() => setOpen(!open)} tableId={tableId} />
    <table id={tableId} role="table" aria-label={`${aircraft} experience worksheet`} className={tableStyle}>
      <thead className="pp-table-head sr-only md:not-sr-only"><tr>{['Reviewed', 'Experience Requirement', 'Minimum', 'Actual (optional)'].map((title, index) => <th scope="col" key={title} data-worksheet-field={index === 3 ? '' : undefined} hidden={index === 3 && !open} className="border-b border-stone-300 py-2 pr-2">{title}</th>)}</tr></thead>
      <tbody className="block md:table-row-group">{rows.map((row, rowIndex) => {
      const [, minimum, reference, display] = row;
      const title = experienceTitle(row);
      const index = rowIndices?.[rowIndex] ?? startIndex + rowIndex;
      const id = `${prefix}.${index}`;
      const guidance = renderGuidance?.(index);
      return <Fragment key={id}><tr role="row" className={rowStyle}>
        <td role="cell" className="row-span-3 align-top"><StatusControl id={id} label={title} /></td>
        <th role="rowheader" scope="row" className={`${cellStyle} font-normal`}>
          <label htmlFor={`review-${id}`} className="cursor-pointer font-semibold text-slate-950">{title}</label>
          {display && <p>{display.description}</p>}
          <span className="block text-slate-700">§ {reference}</span>
        </th>
        <td role="cell" className={`${cellStyle} font-semibold tabular-nums text-slate-950 md:w-28`}><span data-print-exclude className="font-normal md:hidden">Minimum: </span>{minimum}</td>
        <td data-worksheet-field hidden={!open} role="cell" className={`${cellStyle} md:w-28`}><Field id={`${id}.actual`} label="Actual (optional)" context={title} type="number" compact /></td>
      </tr>{guidance && <tr data-worksheet-guidance role="row" className="block border-b border-stone-200 md:table-row">
        <td role="cell" colSpan={open ? 4 : 3} className="block min-w-0 pb-3 pt-1 md:table-cell">
          <div className="space-y-2">{guidance}</div>
        </td>
      </tr>}</Fragment>;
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
    <button type="button" data-print-exclude className={secondaryLink} disabled={ids.length >= 60} onClick={add}>Add {spec.title}</button>
  </div>;
}

const intervalMonths: Record<number, number> = { 0: 12, 3: 12, 5: 24, 6: 24 };
export function MaintenanceWorksheet({ rows, omit }: { rows: MaintenanceRow[]; omit?: ReadonlySet<number> }) {
  const [open, setOpen] = useState(false);
  const tableId = useId();
  return <div className="space-y-2">
    <p>Use the signed maintenance records to review each item and determine which requirements apply. Dates and aircraft times are optional; follow the aircraft’s applicable inspection program.</p>
    <WorksheetToggle open={open} toggle={() => setOpen(!open)} tableId={tableId} />
    <table id={tableId} role="table" aria-label="Aircraft inspection and maintenance worksheet" className={tableStyle}>
      <thead className="pp-table-head sr-only md:not-sr-only"><tr>{['Reviewed', 'Inspection or Maintenance Requirement', 'Last Completed (optional)', 'Next Due (optional)'].map((title, index) => <th scope="col" data-worksheet-field={index >= 2 ? '' : undefined} hidden={index >= 2 && !open} className="border-b border-stone-300 py-2 pr-2" key={title}>{title}</th>)}</tr></thead>
      <tbody className="block md:table-row-group">{rows.map(([subject, description, reference, tracking], index) => {
        if (omit?.has(index)) return null;
        const id = `maintenance.${index}`;
        const date = tracking === 'date' || tracking === 'both';
        const time = tracking === 'hours' || tracking === 'both';
        return <tr role="row" key={subject} className={rowStyle}>
          <td role="cell" className="row-span-3 align-top">
            <StatusControl id={id} label={requirementTitle(subject)} />
          </td>
          <th scope="row" role="rowheader" className={`${cellStyle} font-normal`}>
            <label htmlFor={`review-${id}`} className="cursor-pointer font-semibold text-slate-950">{requirementTitle(subject)}</label><span className="block font-normal text-slate-700">§ {reference}</span>
            <p>{description}</p>
          </th>
          <td data-worksheet-field hidden={!open} role="cell" className={`${cellStyle} space-y-1 md:w-[24%]`}>
            {date && <Field id={`${id}.last`} label="Last completed date" context={subject} type="date" />}
            {time && <Field id={`${id}.aircraft-time`} label="Last completed (aircraft hours)" context={subject} type="number" />}
          </td>
          <td data-worksheet-field hidden={!open} role="cell" className={`${cellStyle} space-y-1 md:w-[24%]`}>
            {date && <Field id={`${id}.due`} label="Next due date" context={subject} type="date" />}
            {time && <Field id={`${id}.due-time`} label="Next due (aircraft hours)" context={subject} type="number" />}
          </td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

export function MaintenanceTools({ rows }: { rows: MaintenanceRow[] }) {
  const { data } = useWorkspace();
  return <div className="space-y-4">
    <h3 className="text-base font-semibold text-slate-950">Aircraft Details and Inspection Reminders</h3>
    <div className={worksheetGrid}>
      <Field id="aircraft.registration" label="Aircraft registration (optional)" />
      <Field id="aircraft.model" label="Aircraft make and model" />
      <Field id="aircraft.time" label="Current aircraft time in service (hours)" type="number" />
      <Field id="aircraft.program" label="Applicable inspection program" />
    </div>
    <p>Reminders use dates or times from the maintenance worksheet. They are preparation aids, not airworthiness determinations.</p>
    {rows.map(([subject], index) => {
      const id = `maintenance.${index}`;
      const current = data.fields['aircraft.time'];
      const last = data.fields[`${id}.aircraft-time`];
      const next = data.fields[`${id}.due-time`];
      const end = next !== undefined ? Number(next) : index === 1 && last !== undefined ? Number(last) + 100 : NaN;
      const result = current !== undefined && Number.isFinite(end)
        ? `${end.toFixed(1)} hours due; ${(end - Number(current)).toFixed(1)} hours remaining on the entered figures.` : '';
      const hasDateReminder = data.fields[`${id}.last`] && (intervalMonths[index] || index === 7);
      if (!result && !hasDateReminder) return null;
      return <div data-result key={subject}>
        <p><strong className="text-slate-950">{requirementTitle(subject)}</strong></p>
        {Boolean(hasDateReminder) && <p data-result className="my-2">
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
  const tags = activeTags(data);
  const applicableTestWindow = tags.has('asel') || tags.has('amel');
  const ids = { eligibility: 'knowledge-date', training: 'training-date', graduation: 'graduation-date', credit: 'discontinued-date' };
  const labels = { eligibility: 'Knowledge test pass date (if required)', training: 'Preparation training date', graduation: 'Part 141 graduation date', credit: 'Date the previous test stopped' };
  const value = data.fields[ids[topic]] ?? '';
  return <div className={`pp-entry ${card}`}>
    <p className="font-semibold text-slate-950">Optional date check</p>
    <p>Preparation aid only. Verify the dates, applicability, and official records independently.</p>
    {topic === 'credit' && <p>Compare the discontinuance date with the date you expect to pass the remaining portion, not just the date you plan to resume. Check any separate § 61.39(g) and (h) deadline as well.</p>}
    <div className={`my-2 ${worksheetGrid}`}>
      <Field id={ids[topic]} label={labels[topic]} type="date" />
      {training && <Field id="application-date" label="Practical test application date" type="date" />}
    </div>
    {training ? <>
      <p><strong>Application month, § 61.39(a)(6):</strong> <span data-result>{dateReminder(value, data.fields['application-date'] ?? '', 2, 'training')}</span></p>
      <p data-inactive={!applicableTestWindow ? '' : undefined} hidden={!applicableTestWindow}><strong>Test month, when § 61.109 applies:</strong> <span data-result>{dateReminder(value, data.date, 2, 'training')}</span></p>
    </> : <p data-result>{dateReminder(value, data.date, topic === 'eligibility' ? 24 : 60, topic === 'eligibility' ? 'expiry' : 'days')}</p>}
  </div>;
}
