import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AUDIENCE_LABELS, DEFAULT_HOURS, RULE_LABELS, WEEKDAYS, dayPolicy, defaultDay, preferredWeek, type Audience, type AvailabilityPolicy, type DateRule, type PublishedDay, type RuleKind } from '../../../supabase/functions/server/availability-policy';
import { SERVICE_GROUPS } from '../supabase/functions/server/scheduling';
import { civilLabel } from '../admin-calendar-data';
import { Disclosure, Field, Modal, Select, fieldClass, panelClass } from './admin-controls';
import type { Api } from './admin-booking-forms';
import { primaryLink, secondaryLink } from './site-ui';
import { TimeInput } from './time-input';

const route = '/availability-settings';
const dateLabel = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' } as const;
const serviceOptions = SERVICE_GROUPS.flatMap(group => group.items.map(item => [item.id, item.name] as const));
const kindOptions = Object.entries(RULE_LABELS) as [RuleKind, string][];
const audienceOptions = [['public', AUDIENCE_LABELS.public], ['examiner', AUDIENCE_LABELS.examiner]] as const;
const dayText = (day: string) => civilLabel(day, dateLabel);
const ruleTime = (rule: DateRule) => rule.start ? ` · ${rule.start}–${rule.end} ET` : '';
const ruleDates = (rule: DateRule) => `${dayText(rule.from)}${rule.from === rule.to ? '' : ` through ${dayText(rule.to)}`}`;
const isTimed = (kind: RuleKind) => kind === 'partial' || kind === 'hours';
const isRange = (kind: RuleKind) => kind === 'block' || kind === 'vacation';
type Affected = { id: string; day: string; time: string };
type Review = { confirmed: Affected[]; pending: Affected[] };
type Editor = { kind: 'weekly'; weekly: AvailabilityPolicy['weekly'] } | { kind: 'rule'; rule: DateRule };

export function useAvailabilityManager(request: Api) {
  const [policy, setPolicy] = useState<AvailabilityPolicy>();
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refresh, setRefresh] = useState(0);
  const [editor, setEditor] = useState<Editor>();
  const requestRef = useRef(request);
  useEffect(() => { requestRef.current = request; }, [request]);
  useEffect(() => {
    let active = true;
    setLoad('loading');
    requestRef.current(route).then(data => {
      if (active) { setPolicy(data.policy); setLoad('ready'); }
    }).catch(() => { if (active) setLoad('error'); });
    return () => { active = false; };
  }, [refresh]);
  const newRule = (kind: RuleKind, day: string, time?: string, audience?: Audience) => {
    if (!policy) return;
    const existing = kind === 'open' || kind === 'hours' ? policy.rules.find(rule => ['open', 'hours'].includes(rule.kind) && rule.from === day) : undefined;
    const from = time && time < '23:59' ? time : DEFAULT_HOURS.start;
    const m = Number(from.slice(0, 2)) * 60 + Number(from.slice(3));
    const end = Math.min(m + 60, 1439);
    const hours = dayPolicy(policy, day).hours ?? DEFAULT_HOURS;
    const draft = existing ? { ...existing, ...(kind === 'hours' && existing.kind === 'open' ? { kind, ...hours } : {}) } : {
      id: crypto.randomUUID(), kind, from: day, to: day, start: kind === 'partial' ? from : DEFAULT_HOURS.start,
      end: kind === 'partial' ? `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}` : DEFAULT_HOURS.end,
      description: '',
    };
    setEditor({ kind: 'rule', rule: { ...draft, ...(!existing && kind === 'hours' ? hours : {}), ...((kind === 'open' || kind === 'hours') ? { audience: audience ?? existing?.audience ?? (dayPolicy(policy, day).audience === 'examiner' ? 'examiner' : 'public') } : {}) } });
  };
  return { policy, load, editor, setEditor, setPolicy, reload: () => setRefresh(i => i + 1), newRule };
}

export function AvailabilityManager({ manager, request, date, onDate, compact = false }: {
  manager: ReturnType<typeof useAvailabilityManager>; request: Api; date: string;
  onDate?: (date: string) => void; compact?: boolean;
}) {
  const { policy, load, editor, setEditor, newRule } = manager;
  const [notice, setNotice] = useState('');
  const datePolicy = policy && dayPolicy(policy, date);
  const editorView = editor && policy && <AvailabilityEditor editor={editor} onChange={setEditor} policy={policy} request={request} reload={manager.reload}
    onClose={() => setEditor(undefined)} onSaved={next => { manager.setPolicy(next); setEditor(undefined); setNotice('Availability saved. Existing bookings and Google Calendar events were not changed.'); }} />;
  if (compact) return <>{notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-950">{notice}</p>}{editorView}</>;
  return <section aria-label="Availability Manager" className={`${panelClass} space-y-3 p-3 sm:p-4`}>
    <div><h3 className="text-lg font-bold">Availability Manager</h3>
      <p className="text-sm text-slate-700">Public hours are available to applicants and examiners. Examiner-only hours are private. Unavailable time cannot be booked until you adjust the rules.</p>
    </div>
    <p role="status" className="text-sm text-slate-800">{notice || (load === 'loading' ? 'Loading availability rules…' : '')}</p>
    {load === 'error' && <div className="flex flex-wrap items-center gap-2"><p role="alert" className="text-sm text-red-800">Availability rules could not be loaded.</p><button type="button" className={secondaryLink} onClick={manager.reload}>Reload Rules</button></div>}
    {policy && load === 'ready' && <>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondaryLink} onClick={() => setEditor({ kind: 'weekly', weekly: policy.weekly })}>Edit Weekly Hours</button>
        <button type="button" className={secondaryLink} onClick={() => newRule('vacation', date)}>Add Vacation</button>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7" aria-label="Saved Weekly Hours">
        {[1, 2, 3, 4, 5, 6, 0].map(index => { const day = policy.weekly[index] ?? defaultDay(index); return <li className="rounded-lg border border-slate-300 p-3 text-sm" key={index}><strong>{WEEKDAYS[index]}</strong><p>{AUDIENCE_LABELS[day.enabled ? day.audience ?? 'public' : 'unavailable']}</p>{day.enabled && <p>{day.start}–{day.end} ET</p>}</li>; })}
      </ul>
      <Field label="Date to Manage (Eastern)"><input className={fieldClass} type="date" value={date} onChange={e => { if (e.target.value) onDate?.(e.target.value); }} /></Field>
      {datePolicy && <p className="text-sm"><strong>{datePolicy.rules.some(rule => ['block', 'vacation'].includes(rule.kind)) ? 'Unavailable · Blocked' : AUDIENCE_LABELS[datePolicy.audience]}</strong>{datePolicy.hours && ` · Scheduled hours ${datePolicy.hours.start}–${datePolicy.hours.end} ET`}. Confirmed appointments and live conflicts are checked separately.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondaryLink} onClick={() => newRule('block', date)}>Block Time</button>
        <button type="button" className={secondaryLink} onClick={() => newRule('hours', date, undefined, 'examiner')}>Set Examiner-Only Hours</button>
        <button type="button" className={secondaryLink} onClick={() => newRule('open', date, undefined, 'public')}>Open to Public Booking</button>
        <button type="button" className={secondaryLink} onClick={() => newRule('hours', date)}>Adjust Operating Hours</button>
      </div>
      <Disclosure title={`Date Rules · ${policy.rules.length}`}>
        {!policy.rules.length && <p className="text-sm text-slate-700">No date rules yet. Use Block Time or Adjust Date on the calendar.</p>}
        <ul className="divide-y divide-slate-200">{[...policy.rules].sort((a, b) => a.from.localeCompare(b.from)).map(rule => <li key={rule.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <div className="min-w-0 break-words"><strong>{RULE_LABELS[rule.kind]}</strong> · {ruleDates(rule)}{ruleTime(rule)}
            {['open', 'hours'].includes(rule.kind) && ` · ${AUDIENCE_LABELS[rule.audience ?? 'public']}`}
            {rule.description && <p className="text-slate-700 [overflow-wrap:anywhere]">Private: {rule.description}</p>}</div>
          <button type="button" className={secondaryLink} aria-label={`Edit ${RULE_LABELS[rule.kind]} on ${dayText(rule.from)}`} onClick={() => setEditor({ kind: 'rule', rule })}>Edit Rule</button>
        </li>)}</ul>
      </Disclosure>
      <ApplicantPreview request={request} version={policy.version} date={date} />
    </>}
    {editorView}
  </section>;
}

function ApplicantPreview({ request, version, date }: { request: Api; version: string; date: string }) {
  const [service, setService] = useState('pp-initial-asel');
  const [selected, setSelected] = useState('');
  const [report, setReport] = useState<{ key: string; days?: PublishedDay[]; error?: boolean }>();
  const [refresh, setRefresh] = useState(0);
  const key = `${version}:${service}:${refresh}`;
  const result = report?.key === key ? report : undefined;
  const opened = result?.days?.filter(day => day.hasAvailability) ?? [];
  const current = opened.find(day => day.day === selected) ?? opened.find(day => day.day === date) ?? opened[0];
  const preview = async () => {
    setReport({ key });
    try {
      const data = await request(`/calendar/busy-times?${new URLSearchParams({ service })}`);
      if (!Array.isArray(data.days)) throw new Error();
      setReport(active => active?.key === key ? { key, days: data.days } : active);
    } catch { setReport(active => active?.key === key ? { key, error: true } : active); }
  };
  return <Disclosure title="Applicant Availability Preview">
    <p className="text-sm text-slate-700">This shows exactly what applicants see for the selected service. Examiner-only time is excluded; check internal slots in an appointment’s date and time fields.</p>
    <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
      <Select label="Service to Preview" value={service} options={serviceOptions} placeholder={null} onChange={value => { setSelected(''); setService(value); setRefresh(i => i + 1); }} />
      <button type="button" className={secondaryLink} disabled={Boolean(result && !result.days && !result.error)} onClick={() => void preview()}>{result?.days ? 'Refresh Preview' : 'Check Availability'}</button>
    </div>
    {result?.error && <p role="status" className="text-sm text-red-800">Live availability could not be verified. No times are shown to applicants.</p>}
    {result && !result.days && !result.error && <p role="status" className="text-sm">Checking live availability…</p>}
    {result?.days && (current ? <>
      <Select label="Available Date" value={current.day} options={opened.map(day => [day.day, dayText(day.day)] as const)} placeholder={null} onChange={setSelected} />
      {current.slots.length ? <ul className="flex flex-wrap gap-2">{current.slots.map(slot => <li key={slot.label} className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-950">{slot.label} ET</li>)}</ul> :
        <p className="text-sm">Applicants can request this date. The time is arranged separately.</p>}
    </> : <p role="status" className="text-sm">No dates are currently available for this service.</p>)}
  </Disclosure>;
}

function AvailabilityEditor({ editor, policy, onChange, request, onClose, onSaved, reload }: {
  editor: Editor; policy: AvailabilityPolicy; request: Api; onChange: (editor: Editor) => void;
  onClose: () => void; onSaved: (policy: AvailabilityPolicy) => void; reload: () => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{ draft: AvailabilityPolicy; key: string; impact: Review }>();
  const [stale, setStale] = useState(false);
  const rule = editor.kind === 'rule' ? editor.rule : undefined;
  const existing = rule && policy.rules.some(saved => saved.id === rule.id);
  const formId = 'availability-rule-form';
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (review) reviewHeading.current?.focus(); }, [review]);
  const save = async (draft: AvailabilityPolicy, key?: string) => {
    setBusy(true); setError('');
    try {
      const data = await request(route, 'PUT', { ...draft, review: key });
      if (data.saved) onSaved(data.policy);
      else setReview({ draft, key: data.review, impact: data.impact });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Availability could not be saved.');
      setStale((e as { status?: number })?.status === 409);
    } finally { setBusy(false); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (editor.kind === 'weekly') void save({ ...policy, weekly: editor.weekly });
    else if (rule) void save({ ...policy, rules: [...policy.rules.filter(saved => saved.id !== rule.id), { ...rule, to: isRange(rule.kind) ? rule.to : rule.from }] });
  };
  const change = (values: Partial<DateRule>) => rule && onChange({ kind: 'rule', rule: { ...rule, ...values } });
  const updateDay = (index: number, value: AvailabilityPolicy['weekly'][number]) => {
    if (editor.kind === 'weekly') onChange({ ...editor, weekly: editor.weekly.map((day, i) => i === index ? value : day) });
  };
  const conflictRule = rule && (rule.kind === 'open' || rule.kind === 'hours') && dayPolicy(policy, rule.from).blocks.length > 0;
  return <Modal title={editor.kind === 'weekly' ? 'Edit Weekly Hours' : existing ? 'Edit Date Rule' : 'Add Date Rule'} onClose={onClose} busy={busy}
    footer={<>
      {stale ? <button type="button" className={secondaryLink} onClick={() => { onClose(); reload(); }}>Reload Saved Rules</button> :
        review ? <><button type="button" className={secondaryLink} disabled={busy} onClick={() => setReview(undefined)}>Return to Editor</button>
          <button type="button" className={primaryLink} disabled={busy} onClick={() => void save(review.draft, review.key)}>{busy ? 'Saving…' : 'Save Anyway'}</button></> :
          <><button type="submit" form={formId} className={primaryLink} disabled={busy}>{busy ? 'Saving…' : 'Save Rule Changes'}</button>
            {existing && <button type="button" className={secondaryLink} disabled={busy} onClick={() => void save({ ...policy, rules: policy.rules.filter(saved => saved.id !== rule.id) })}>Remove Rule</button>}</>}
    </>}>
    {error && <p role="alert" className="text-sm font-semibold text-red-800">{error}</p>}
    {review ? <div className="space-y-3">
      <h3 tabIndex={-1} ref={reviewHeading} className="font-bold focus-visible:outline-2">Review Affected Appointments</h3>
      <p>Saving will not move, cancel, or email anyone. Confirmed appointments keep their slots. Pending requests don’t reserve time and may need a new date or time before you confirm them.</p>
      {([['Confirmed Appointments', review.impact.confirmed], ['Pending Requests', review.impact.pending]] as const).map(([title, items]) => {
        return <div key={title}><h4 className="font-semibold">{title} · {items.length}</h4><ul className="list-disc pl-5">{items.slice(0, 10).map(item => <li key={item.id}>{dayText(item.day)} · {item.time}</li>)}</ul>
          {items.length > 10 && <p>Plus {items.length - 10} more. Review the appointment list.</p>}</div>;
      })}
    </div> : <form id={formId} onSubmit={submit} className="space-y-3">
      {editor.kind === 'weekly' ? <>
        <p>The original schedule publishes weekday hours of 9 AM–5 PM. Changing a day enforces its new hours for future confirmations and reschedules. Reset restores the original behavior for that day.</p>
        <button type="button" className={secondaryLink} onClick={() => onChange({ kind: 'weekly', weekly: preferredWeek() })}>Load Preferred Week (Draft)</button>
        <p>Monday and Friday are examiner-only, Tuesday–Thursday are public, and weekends are unavailable. Hours are 9 AM–5 PM Eastern. Nothing changes until you save.</p>
        {[1, 2, 3, 4, 5, 6, 0].map(index => {
          const model = editor.weekly[index], day = model ?? defaultDay(index);
          return <fieldset key={index} className="space-y-2 rounded-lg border border-slate-300 px-3 pb-3">
            <legend className="px-1 font-bold">{WEEKDAYS[index]}</legend>
            <div className="flex flex-wrap items-end justify-between gap-2"><Select label={`${WEEKDAYS[index]} Availability`} value={day.enabled ? day.audience ?? 'public' : 'unavailable'} options={[...audienceOptions, ['unavailable', AUDIENCE_LABELS.unavailable]]} placeholder={null} onChange={value => updateDay(index, { ...day, enabled: value !== 'unavailable', audience: value === 'examiner' ? 'examiner' : undefined })} />
              {model ? <button type="button" className={secondaryLink} onClick={() => updateDay(index, null)}>Reset {WEEKDAYS[index]}</button> : <span>Original Schedule</span>}</div>
            {day.enabled && <div className="grid gap-2 sm:grid-cols-2"><TimeInput label="Opens" required value={day.start} onChange={start => updateDay(index, { ...day, start })} />
              <TimeInput label="Closes" required value={day.end} onChange={end => updateDay(index, { ...day, end })} /></div>}
          </fieldset>;
        })}
      </> : rule && <>
        <Select label="Rule Type" value={rule.kind} options={kindOptions} placeholder={null} onChange={kind => change({ kind: kind as RuleKind, ...(isTimed(kind as RuleKind) && !rule.start ? DEFAULT_HOURS : {}) })} />
        {['open', 'hours'].includes(rule.kind) && <Select label="Availability Type" value={rule.audience ?? 'public'} options={audienceOptions} placeholder={null} onChange={value => change({ audience: value === 'examiner' ? 'examiner' : 'public' })} />}
        {rule.kind === 'open' && <button type="button" className={secondaryLink} onClick={() => change({
          kind: 'hours', to: rule.from, ...(policy && dayPolicy(policy, rule.from).hours || DEFAULT_HOURS),
        })}>Set Custom Hours for This Date</button>}
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label={isRange(rule.kind) ? 'First Date (ET)' : 'Date (ET)'}><input required type="date" className={fieldClass} value={rule.from} onChange={e => change({ from: e.target.value, to: rule.to < e.target.value ? e.target.value : rule.to })} /></Field>
          {isRange(rule.kind) && <Field label="Last Date (Inclusive)"><input required type="date" min={rule.from} className={fieldClass} value={rule.to} onChange={e => change({ to: e.target.value })} /></Field>}
          {isTimed(rule.kind) && <><TimeInput label="Start Time" required value={rule.start} onChange={start => change({ start })} />
            <TimeInput label="End Time" required value={rule.end} onChange={end => change({ end })} /></>}
        </div>
        <Field label="Private Description (Optional)"><textarea maxLength={300} rows={2} className={fieldClass} value={rule.description} onChange={e => change({ description: e.target.value })} /></Field>
        <p>{rule.kind === 'open' || rule.kind === 'hours' ? 'This overrides the weekly schedule only. Blocks, confirmed appointments and Google Calendar conflicts still apply.' : 'This hides overlapping availability without changing bookings, sending mail, or creating Calendar events.'}</p>
        {conflictRule && <p className="rounded-lg bg-amber-50 p-2 text-amber-950">A saved examiner block already applies to this date and will take priority.</p>}
      </>}
    </form>}
  </Modal>;
}
