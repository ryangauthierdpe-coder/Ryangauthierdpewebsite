import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock3, Plus } from 'lucide-react';
import { category, statusLabel, type Booking } from '../admin-data';
import { addDays, bookedRange, busyLabel, busyOnDay, calendarLocation, calendarMatch, calendarPeriod, civilLabel, clockLabel, closed, defaultCalendarFilters, entryLabel, localMinute, moveDate, remote, serviceKind, shortService, startDraftTime, timelineLanes, type BusyBlock, type CalendarFilters, type CalendarMode, type CalendarSeed } from '../admin-calendar-data';
import { easternDate, isDate } from '../supabase/functions/server/scheduling';
import { Disclosure, Field, fieldClass, panelClass } from './admin-controls';
import type { Api } from './admin-booking-forms';
import { primaryLink, secondaryLink } from './site-ui';
import { AvailabilityManager, type useAvailabilityManager } from './availability-manager';
import { AvailabilityGrid, availabilityLegend, availabilityVisibility, type LegendKey } from './availability-states';
import { dayPolicy, RULE_LABELS } from '../../../supabase/functions/server/availability-policy';
import { TimeInput } from './time-input';

const filterOptions: [keyof CalendarFilters, string][] = [
  ['confirmed', 'Confirmed'], ['pending', 'Pending Requests'], ['practical', 'Practical Tests'], ['admin', 'Administrative Services'],
  ['follow', 'Retests & Continuations'], ['remote', 'Remote Technology'], ['closed', 'Cancelled & Completed'], ['busy', 'Google Calendar Busy Blocks'],
];
const palettes = {
  practical: 'border-emerald-700 bg-emerald-50 text-emerald-950',
  admin: 'border-indigo-700 bg-indigo-50 text-indigo-950',
  follow: 'border-violet-700 bg-violet-50 text-violet-950',
  pending: 'border-dashed border-amber-700 bg-amber-50 text-amber-950',
  closed: 'border-slate-400 bg-white text-slate-800',
  busy: 'border-slate-500 bg-slate-200 text-slate-950',
};
const dayShort = { weekday: 'short', month: 'short', day: 'numeric' } as const;
const dayFull = { ...dayShort, weekday: 'long', month: 'long', year: 'numeric' } as const;
const iconButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-950 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-800';
const compactEntry = 'block w-full min-w-0 rounded-md border border-l-4 p-1.5 text-left text-sm leading-tight focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-800';
const theme = (b: Booking) => palettes[closed(b) ? 'closed' : b.status === 'pending' ? 'pending' : serviceKind(b)];
const typeLabel = (b: Booking) => serviceKind(b) === 'admin' ? 'Administrative' : serviceKind(b) === 'follow' ? category(b) : 'Practical Test';

export function AdminCalendar({ mode, date, onDate, onDay, bookings, request, onOpen, onCreate, manager }: {
  mode: CalendarMode; date: string; onDate: (day: string) => void; onDay: (day: string) => void;
  bookings: Booking[]; request: Api; onOpen: (b: Booking, trigger: HTMLButtonElement) => void; onCreate: (seed: CalendarSeed) => void;
  manager: ReturnType<typeof useAvailabilityManager>;
}) {
  const [filters, setFilters] = useState(defaultCalendarFilters);
  const [proposed, setProposed] = useState('');
  const [invalidQuickTime, setInvalidQuickTime] = useState(false);
  const [availabilityFilters, setAvailabilityFilters] = useState(availabilityVisibility);
  const [busyResult, setBusyResult] = useState<{ start: string; end: string; records: Booking[]; blocks?: BusyBlock[] }>();
  const requestRef = useRef(request);
  useEffect(() => { requestRef.current = request; }, [request]);
  const { start, end, days } = calendarPeriod(date, mode);
  const today = easternDate();
  const busyEnabled = filters.busy;
  useEffect(() => {
    if (!busyEnabled) return;
    let current = true;
    setBusyResult(undefined);
    void requestRef.current(`/bookings/calendar-blocks?${new URLSearchParams({ from: start, to: end })}`).then(data => {
      if (current) setBusyResult({ start, end, records: bookings, blocks: Array.isArray(data.blocks) ? data.blocks : undefined });
    }).catch(() => { if (current) setBusyResult({ start, end, records: bookings }); });
    return () => { current = false; };
  }, [start, end, busyEnabled, bookings]);
  const report = busyResult?.start === start && busyResult.end === end && busyResult.records === bookings ? busyResult : undefined;
  const blocks = busyEnabled ? report?.blocks ?? [] : [];
  const valid = bookings.filter(b => b.selectedDate >= start && b.selectedDate < end && calendarMatch(b, filters));
  const inDay = (day: string) => valid.filter(b => b.selectedDate === day).sort((a, b) =>
    (Date.parse(bookedRange(a)?.start ?? '') || Infinity) - (Date.parse(bookedRange(b)?.start ?? '') || Infinity) || a.name.localeCompare(b.name));
  const dayBlocks = (day: string) => blocks.flatMap(block => busyOnDay(block, day) ?? []).sort((a, b) => a.start - b.start);
  const title = mode === 'Month' ? civilLabel(date, { month: 'long', year: 'numeric' }) : mode === 'Day' ? civilLabel(date, dayFull) :
    `${civilLabel(start, { month: 'short', day: 'numeric' })} – ${civilLabel(addDays(end, -1), { month: 'short', day: 'numeric', year: 'numeric' })}`;
  const availabilityFor = (day: string, dense = false) => {
    if (!manager.policy || manager.load !== 'ready') return null;
    const { hours, rules, audience } = dayPolicy(manager.policy, day);
    const adjustment = rules.find(rule => rule.kind === 'open' || rule.kind === 'hours');
    const blocks = rules.filter(rule => rule.kind !== 'open' && rule.kind !== 'hours');
    const fullBlock = blocks.some(rule => rule.kind !== 'partial');
    const key: LegendKey = audience === 'examiner' ? 'examiner' : hours ? 'hours' : 'off';
    const items: { key: LegendKey; text: string; rule?: typeof rules[number] }[] = [
      ...(!fullBlock ? [{ key, text: `${availabilityLegend[key].label}${hours ? ` · ${hours.start}–${hours.end} ET` : ''}`, rule: adjustment }] : []),
      ...blocks.map(rule => ({ key: rule.kind === 'vacation' ? 'vacation' as const : 'block' as const, text: `${rule.kind === 'vacation' ? RULE_LABELS.vacation : 'Unavailable'} · ${rule.kind === 'partial' ? `${rule.start}–${rule.end} ET` : 'All Day'}`, rule })),
    ];
    const shown = items.filter(item => availabilityFilters[item.key]);
    if (!shown.length) return null;
    return <ul aria-label={`Availability for ${civilLabel(day, dayFull)}`} className={dense ? 'flex flex-wrap gap-0.5 px-1 pb-1' : 'space-y-2'}>
      {shown.map(({ key, text, rule }) => <li key={rule?.id ?? key} className={dense ? 'min-w-0' : undefined}>
        {dense ? <span title={text} className={`inline-flex min-w-4 justify-center rounded border px-0.5 text-xs font-bold ${availabilityLegend[key].style}`}>
          <span aria-hidden="true">{availabilityLegend[key].mark}</span><span className="sr-only">{text}</span>
        </span> : rule ? <button type="button" onClick={() => manager.setEditor({ kind: 'rule', rule })} aria-label={`Edit ${text}`}
          className={`${compactEntry} ${availabilityLegend[key].style} min-h-11 p-3`}><strong>{text}</strong>{rule.description && <span className="block break-words">Private: {rule.description}</span>}</button> :
          <div className={`${compactEntry} ${availabilityLegend[key].style} p-3 font-semibold`}>{text}</div>}
      </li>)}
    </ul>;
  };
  const entry = (b: Booking, dense = false) => (
    <button type="button" key={b.bookingId} aria-label={entryLabel(b)} title={entryLabel(b)} onClick={e => onOpen(b, e.currentTarget)}
      className={`${compactEntry} ${theme(b)} min-h-11 ${dense ? '' : 'p-3'}`}>
      <strong className={dense ? 'block truncate' : 'block [overflow-wrap:anywhere]'}>{b.name}</strong>
      <span className={dense ? 'block truncate' : 'block [overflow-wrap:anywhere]'}>{shortService(b)} · {statusLabel(b)}</span>
      {!dense && <span className="block [overflow-wrap:anywhere]">{bookedRange(b) ? `${b.selectedTime} ET` : 'No valid recorded time'} · {calendarLocation(b)} · {typeLabel(b)}</span>}
    </button>
  );
  const timed = days.map(day => ({
    day, appointments: inDay(day), busy: dayBlocks(day),
    manual: availabilityFilters.block && manager.policy && manager.load === 'ready' ?
      dayPolicy(manager.policy, day).blocks.flatMap(block => { const interval = busyOnDay(block, day); return interval && !interval.allDay ? [interval] : []; }) : [],
    positions: inDay(day).flatMap(b => {
      const range = !closed(b) && bookedRange(b);
      return range ? [{ booking: b, from: localMinute(Date.parse(range.start)), to: localMinute(Date.parse(range.end)) }] : [];
    }),
  }));
  const extra = timed.flatMap(d => [...d.positions, ...[...d.busy, ...d.manual].filter(b => !b.allDay)]);
  const first = Math.min(420, ...extra.map(b => Math.floor(b.from / 60) * 60));
  const last = Math.min(1440, Math.max(1140, ...extra.map(b => Math.ceil(b.to / 60) * 60)));
  const px = 0.95;
  const ticks = Array.from({ length: (last - first) / 60 }, (_, i) => first + i * 60);

  return <div className="space-y-3">
    <section aria-label="Calendar navigation" className={`${panelClass} space-y-3 p-3 sm:p-4`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><p className="text-sm font-semibold text-emerald-800">{mode} View · Eastern Time</p><h3 aria-live="polite" className="mt-1 text-xl font-bold sm:text-2xl">{title}</h3></div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={iconButton} aria-label={`Previous ${mode.toLowerCase()}`} onClick={() => onDate(moveDate(date, mode, -1))}><ChevronLeft aria-hidden="true" className="size-5" /></button>
          <button type="button" className={secondaryLink} onClick={() => onDate(today)}>Today</button>
          <button type="button" className={iconButton} aria-label={`Next ${mode.toLowerCase()}`} onClick={() => onDate(moveDate(date, mode, 1))}><ChevronRight aria-hidden="true" className="size-5" /></button>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Go to Date (Eastern)"><input type="date" className={fieldClass} value={date} onChange={e => { if (isDate(e.target.value)) onDate(e.target.value); }} /></Field>
        {mode === 'Day' && <TimeInput label="Quick Start Time (Optional)" value={proposed} onChange={setProposed} onInvalidChange={setInvalidQuickTime} />}
        <button type="button" className={primaryLink} disabled={mode === 'Day' && invalidQuickTime} onClick={() => onCreate({ date, ...(mode === 'Day' && { time: startDraftTime(proposed) }) })}><Plus aria-hidden="true" className="size-4" /> Request for This Date</button>
        <button type="button" className={secondaryLink} disabled={manager.load !== 'ready' || mode === 'Day' && invalidQuickTime} onClick={() => manager.newRule(mode === 'Day' && proposed ? 'partial' : 'block', date, mode === 'Day' ? proposed : undefined)}>Block Time</button>
        <button type="button" className={secondaryLink} disabled={manager.load !== 'ready'} onClick={() => manager.newRule('hours', date, undefined, 'examiner')}>Set Examiner-Only Hours</button>
        <button type="button" className={secondaryLink} disabled={manager.load !== 'ready'} onClick={() => manager.newRule('open', date, undefined, 'public')}>Open to Public Booking</button>
        <button type="button" className={secondaryLink} disabled={manager.load !== 'ready'} onClick={() => manager.newRule('hours', date)}>Adjust Operating Hours</button>
      </div>
      <p className="text-sm text-slate-700">Empty time is not verified availability. Pending requests never hold a slot.</p>
    </section>
    {manager.load === 'error' && <button type="button" className={secondaryLink} onClick={manager.reload}>Reload Availability Rules</button>}
    <AvailabilityManager manager={manager} request={request} date={date} compact />
    <Disclosure title={`Edit Event Legend and Filters${filterOptions.some(([k]) => filters[k] !== defaultCalendarFilters[k]) ? ' · Modified' : ''}`}>
      <div className="grid gap-x-3 sm:grid-cols-2 lg:grid-cols-4">{filterOptions.map(([key, label]) =>
        <label key={key} className="flex min-h-11 min-w-0 items-center gap-2 text-sm font-medium"><input className="size-4 shrink-0 accent-emerald-800 focus-visible:outline-2" type="checkbox" checked={filters[key]} onChange={e => setFilters(f => ({ ...f, [key]: e.target.checked }))} />{label}</label>)}</div>
      <AvailabilityGrid visibility={availabilityFilters} onVisibility={(key, active) => setAvailabilityFilters(current => ({ ...current, [key]: active }))} />
    </Disclosure>
    <ul aria-label="Calendar Key" className="flex flex-wrap gap-1.5 text-sm">
      {Object.entries(availabilityLegend).map(([key, item]) => <li key={key} className={`rounded-md border border-l-4 px-2 py-1 ${item.style}`}><span aria-hidden="true">{item.mark} · </span>{item.label}</li>)}
      {([['practical', 'Confirmed · Practical Test'], ['admin', 'Confirmed · Administrative'], ['follow', 'Confirmed · Retest / Continuation'], ['pending', 'Pending Request · No Hold'], ['closed', 'Cancelled or Completed'], ['busy', 'Google Calendar Conflict']] as const).map(([key, label]) =>
        <li key={key} className={`rounded-md border border-l-4 px-2 py-1 ${palettes[key]}`}>{label}</li>)}
    </ul>
    {busyEnabled && !report?.blocks && <p role="status" className={`${panelClass} px-3 py-2 text-sm text-slate-800`}>{report ? 'Google Calendar busy blocks could not be loaded. Booking records are still shown.' : 'Reading Google Calendar busy blocks…'}</p>}
    {mode === 'Day' ? <div className={`${panelClass} p-3 sm:p-4`}>
      <div className="mb-3 flex items-center gap-2"><Clock3 className="size-4 text-emerald-800" aria-hidden="true" /><h4 className="font-bold">Daily Schedule</h4></div>
      <div className="space-y-2">
        {availabilityFor(date)}
        {[...inDay(date).map(b => ({ time: closed(b) ? Infinity : Date.parse(bookedRange(b)?.start ?? '') || Infinity, content: entry(b) })),
          ...dayBlocks(date).map((block, i) => ({ time: block.start, content: <div key={`busy-${i}`} className={`${compactEntry} ${palettes.busy} min-h-11 p-3`}>
            <strong className="block">Google Calendar Conflict</strong>{block.allDay ? 'All Day' : busyLabel(block.start, block.end)}
          </div> }))].sort((a, b) => a.time - b.time).map(item => item.content)}
        {!inDay(date).length && !dayBlocks(date).length && <p className="text-sm text-slate-700">No appointments or busy blocks to display.</p>}
      </div>
    </div> : mode === 'Month' ? <div aria-label="Monthly appointment overview" className={`${panelClass} overflow-hidden`}>
      <div className="grid grid-cols-7 bg-slate-100 text-center text-sm font-bold text-slate-800">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <div key={day} className="py-2">{day}</div>)}</div>
      <div className="grid grid-cols-7 border-l border-t border-slate-200">{timed.map(({ day, appointments, busy }) => {
        const counts = [
          [appointments.filter(b => b.status === 'confirmed').length, 'Confirmed'],
          [appointments.filter(b => b.status === 'pending').length, 'Pending'],
          [appointments.filter(closed).length, 'Closed'],
          [busy.length, 'Busy'],
        ] as const;
        return <div key={day} className={`min-w-0 border-b border-r border-slate-200 px-1 pb-2 ${day.slice(0, 7) !== date.slice(0, 7) ? 'bg-slate-50' : ''}`}>
          <button type="button" className={`flex min-h-11 w-full items-center rounded px-2 text-left text-sm font-bold hover:bg-emerald-50 focus-visible:outline-2 ${day === today ? 'bg-emerald-100 text-emerald-950' : ''}`} aria-current={day === today ? 'date' : undefined} aria-label={`View ${civilLabel(day, dayFull)}`} onClick={() => onDay(day)}>{Number(day.slice(8))}</button>
          {availabilityFor(day, true)}
          <div className="flex flex-wrap gap-x-2 px-1 pb-1 text-sm leading-snug text-slate-700">{counts.filter(([count]) => count).map(([count, label]) => <span key={label}>{count} {label}</span>)}</div>
          {appointments[0] && entry(appointments[0], true)}
          {appointments.length > 1 && <button type="button" className="min-h-11 w-full rounded px-1 text-left text-sm font-semibold text-emerald-800 hover:underline focus-visible:outline-2" onClick={() => onDay(day)}>+{appointments.length - 1} More</button>}
        </div>;
      })}</div>
    </div> : <div aria-label="Weekly time grid" className={`${panelClass} overflow-hidden`}>
      <div className="grid grid-cols-[3.4rem_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-100 text-sm">
        <span className="self-center text-center font-bold text-slate-700">ET</span>
        {days.map(day => <button key={day} type="button" aria-current={day === today ? 'date' : undefined} onClick={() => onDay(day)} className={`min-h-11 border-l border-slate-200 px-1 py-2 font-bold hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${day === today ? 'bg-emerald-100 text-emerald-950' : ''}`}>{civilLabel(day, dayShort)}</button>)}
      </div>
      <div className="grid grid-cols-[3.4rem_repeat(7,minmax(0,1fr))] border-b border-slate-200 pt-1">
        <span className="col-start-1" aria-label="Availability" />
        {days.map(day => <div key={day} className="min-w-0">{availabilityFor(day, true)}</div>)}
      </div>
      {timed.some(({ appointments, busy, manual }) => appointments.some(b => closed(b) || !bookedRange(b)) || [...busy, ...manual].some(b => b.allDay)) &&
        <div className="grid grid-cols-[3.4rem_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50 text-sm">
          <span className="p-1 text-center font-semibold text-slate-700">Other</span>{timed.map(({ day, appointments, busy, manual }) => <div key={day} className="min-w-0 space-y-1 border-l border-slate-200 p-1">
            {busy.some(b => b.allDay) && <div className={`${compactEntry} ${palettes.busy} [overflow-wrap:anywhere]`}>Google Conflict · All Day</div>}
            {appointments.filter(b => closed(b) || !bookedRange(b)).map(b => entry(b, true))}
          </div>)}
        </div>}
      <div className="grid grid-cols-[3.4rem_repeat(7,minmax(0,1fr))]">
        <div aria-hidden="true" className="relative bg-slate-50 text-center text-sm text-slate-700">{ticks.map(m => <span key={m} className="absolute inset-x-0" style={{ top: (m - first) * px }}>{clockLabel(m).replace(':00', '')}</span>)}</div>
        {timed.map(({ day, busy, manual, positions }) => <div key={day} className={`relative min-w-0 border-l border-slate-200 ${day === today ? 'bg-emerald-50/40' : ''}`} style={{ height: (last - first) * px + 40 }}>
          {ticks.map(m => <span key={m} className="pointer-events-none absolute inset-x-0 border-t border-slate-200" style={{ top: (m - first) * px }} />)}
          {busy.filter(b => !b.allDay).map((b, i) => <div key={i} aria-label={`Unavailable · ${busyLabel(b.start, b.end)}`} title={busyLabel(b.start, b.end)}
            className={`absolute inset-x-0 overflow-hidden border-l-4 px-1 text-sm leading-tight ${palettes.busy}`} style={{ top: (b.from - first) * px, height: Math.max(17, (b.to - b.from) * px) }}>Google Busy</div>)}
          {manual.filter(b => !b.allDay).map((b, i) => <div key={`manual-${i}`} aria-label={`Examiner Block · ${busyLabel(b.start, b.end)}`} title={`Examiner Block · ${busyLabel(b.start, b.end)}`}
            className={`absolute inset-x-0 overflow-hidden border-r-4 px-1 text-sm leading-tight ${availabilityLegend.block.style}`} style={{ top: (b.from - first) * px, height: Math.max(17, (b.to - b.from) * px) }}>Examiner Block</div>)}
          {timelineLanes(positions, 47).map(({ entry: { booking: b, from, to }, lane, count }) => <button
            type="button" key={b.bookingId} aria-label={entryLabel(b)} title={entryLabel(b)} onClick={e => onOpen(b, e.currentTarget)}
            className={`${compactEntry} ${theme(b)} absolute z-10 flex min-h-11 flex-col items-start overflow-hidden`}
            style={{ top: (from - first) * px, height: Math.max(44, (to - from) * px), left: `${lane / count * 100}%`, width: `${100 / count}%` }}>
            <strong className="block w-full shrink-0 truncate">{b.name}</strong><span className="block w-full shrink-0 truncate">{b.status === 'pending' ? 'Pending' : statusLabel(b)} · {shortService(b)}</span>
            <span className="block w-full shrink-0 truncate">{b.selectedTime}</span><span className="block w-full shrink-0 truncate">{remote(b) ? 'Zoom' : calendarLocation(b)}</span>
          </button>)}
        </div>)}
      </div>
    </div>}
  </div>;
}
