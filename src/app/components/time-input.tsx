import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { bookingRange } from '../supabase/functions/server/scheduling';
import { displayTime, minutesOf, parseTimeEntry, quarterHours, suggestedRange, timeRangeLabel } from '../time-entry';
import { Field, fieldClass, labelClass } from './admin-controls';

const errorMessage = 'Enter a valid time, such as 1:00 PM or 13:00.';
type TimeInputProps = {
  label: string; value: string; onChange: (value: string) => void; name?: string;
  zone?: string; required?: boolean; describedBy?: string; focusTime?: string; quickTimes?: readonly string[];
  onInvalidChange?: (invalid: boolean) => void;
};

export function TimeInput({ label, value, onChange, name, zone = 'Eastern Time', required, describedBy,
  focusTime = '09:00', quickTimes, onInvalidChange }: TimeInputProps) {
  const id = useId();
  const [text, setText] = useState(() => value ? displayTime(value) : '');
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = useRef<HTMLDivElement>(null);
  const parsed = parseTimeEntry(text);
  const invalid = Boolean(text.trim() && !parsed);
  useEffect(() => {
    setText(value ? displayTime(value) : '');
    input.current?.setCustomValidity('');
  }, [value]);
  useEffect(() => {
    if (!open) return;
    const option = options.current?.querySelectorAll<HTMLElement>('[role="option"]')[active];
    option?.focus({ preventScroll: true });
    if (option && options.current) {
      const box = options.current;
      if (option.offsetTop < box.scrollTop || option.offsetTop + option.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = option.offsetTop;
    }
  }, [active, open]);
  const commit = (next: string) => {
    setText(next ? displayTime(next) : '');
    onInvalidChange?.(false);
    input.current?.setCustomValidity('');
    if (next !== value) onChange(next);
  };
  const show = () => {
    setActive(Math.min(95, Math.round(minutesOf(parsed || focusTime) / 15)));
    setOpen(true);
  };
  const choose = (next: string) => {
    commit(next);
    setOpen(false);
    trigger.current?.focus();
  };
  const fullLabel = `${label} (${zone})`;
  return <div className="min-w-0 space-y-1" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
  }} onKeyDown={event => {
    if (open && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
  }}>
    <label className={labelClass} htmlFor={id}>{fullLabel}</label>
    <div className="relative flex min-w-0">
      <input ref={input} id={id} name={name} className={`${fieldClass} rounded-r-none`} inputMode="text" autoComplete="off" spellCheck={false}
        placeholder="e.g. 1:00 PM" maxLength={12} value={text} required={required} aria-invalid={touched && invalid || undefined}
        aria-describedby={[describedBy, touched && invalid ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined}
        onChange={event => {
          const raw = event.target.value;
          const bad = Boolean(raw.trim() && !parseTimeEntry(raw));
          setText(raw);
          event.currentTarget.setCustomValidity(bad ? errorMessage : '');
          onInvalidChange?.(bad);
        }} onBlur={event => {
          setTouched(true);
          const raw = event.currentTarget.value.trim();
          const next = parseTimeEntry(raw);
          if (next || !raw) commit(next ?? '');
        }} onInvalid={() => setTouched(true)} onKeyDown={event => {
          if (event.key === 'ArrowDown' && event.altKey) { event.preventDefault(); show(); }
          else if (event.key === 'Enter') {
            const raw = event.currentTarget.value;
            const next = parseTimeEntry(raw);
            if (raw.trim() && !next) { event.preventDefault(); setTouched(true); input.current?.reportValidity(); }
            else if ((next ?? '') !== value || raw !== (value ? displayTime(value) : '')) { event.preventDefault(); commit(next ?? ''); }
          }
        }} />
      <button ref={trigger} type="button" className="inline-flex min-h-11 w-11 shrink-0 items-center justify-center rounded-r-lg border border-l-0 border-slate-400 bg-white text-slate-800 hover:bg-slate-100 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-emerald-800"
        aria-label={`Choose ${fullLabel}`} aria-expanded={open} aria-haspopup="listbox" aria-controls={open ? `${id}-choices` : undefined}
        onClick={() => open ? setOpen(false) : show()} onKeyDown={event => {
          if (!open && event.key === 'ArrowDown') { event.preventDefault(); show(); }
        }}><ChevronDown className="size-4" aria-hidden="true" /></button>
      {open && <div ref={options} id={`${id}-choices`} role="listbox" aria-label={`${fullLabel} in 15-minute increments`}
        className="absolute inset-x-0 top-full z-30 mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-lg border border-slate-400 bg-white p-1 shadow-lg"
        onKeyDown={event => {
          const next = ({ ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: 95, PageDown: active + 5, PageUp: active - 5 })[event.key];
          if (next !== undefined) { event.preventDefault(); setActive(Math.max(0, Math.min(95, next))); }
        }}>
        {quarterHours.map((slot, index) => <button key={slot} role="option" aria-selected={value === slot} tabIndex={active === index ? 0 : -1}
          type="button" className={`block min-h-11 w-full rounded px-2 text-left text-sm hover:bg-slate-100 focus-visible:bg-emerald-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-800 ${value === slot ? 'bg-emerald-100 font-semibold' : ''}`}
          onClick={() => choose(slot)}>{displayTime(slot)}</button>)}
      </div>}
    </div>
    {quickTimes?.length ? <div className="flex flex-wrap gap-1" role="group" aria-label={`Common Times for ${fullLabel}`}>
      {quickTimes.map(time => <button type="button" key={time} aria-pressed={value === time} onClick={() => commit(time)}
        className={`min-h-11 rounded-md border border-slate-300 px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-800 ${value === time ? 'bg-emerald-100 text-emerald-950' : 'bg-white text-slate-800 hover:bg-slate-100'}`}>{displayTime(time)}</button>)}
    </div> : null}
    {touched && invalid && <p id={`${id}-error`} role="alert" className="text-sm text-red-900">{errorMessage}</p>}
  </div>;
}

export function AppointmentTimeRange({ day, time, onChange, hours, required, prefix = '', names }: {
  day: string; time: string; onChange: (value: string) => void; hours?: number; required?: boolean; prefix?: string; names?: readonly [string, string];
}) {
  const [first, last] = time.split(' - ');
  const start = parseTimeEntry(first ?? '') ?? '';
  const end = parseTimeEntry(last ?? '') ?? '';
  return <div className="grid min-w-0 gap-3 sm:grid-cols-2">
    <TimeInput label={`${prefix}Start Time`} name={names?.[0]} value={start} required={required || Boolean(end)} onChange={next => {
      if (next === start) return;
      const suggestion = suggestedRange(day, next, hours);
      onChange(suggestion || timeRangeLabel(next, hours && next ? '' : end));
    }} />
    <TimeInput label={`${prefix}End Time`} name={names?.[1]} value={end} required={required || Boolean(start)} focusTime="13:00"
      onChange={next => onChange(timeRangeLabel(start, next))} />
    {start && end && day && !bookingRange(day, time) && <p className="text-sm text-amber-900 sm:col-span-2">Enter a valid range on the same Eastern Time date.</p>}
    {start && !end && day && hours && !suggestedRange(day, start, hours) && <p className="text-sm text-amber-900 sm:col-span-2">The standard duration does not fit at this start time. Choose another start time or enter the agreed end time.</p>}
  </div>;
}

export function DateAndTimeInput({ label, value, onChange, maxDate, help }: {
  label: string; value: string; onChange: (value: string) => void; maxDate?: string; help?: string;
}) {
  const [date = '', time = ''] = value.split('T');
  const id = useId();
  const change = (d: string, t: string) => onChange(d || t ? `${d}T${t}` : '');
  return <fieldset className="min-w-0 space-y-2">
    <legend className="text-sm font-semibold">{label}</legend>
    <div className="grid items-start gap-2 sm:grid-cols-2">
      <Field label={`${label} Date`}><input className={fieldClass} type="date" max={maxDate} required={Boolean(time)} value={date}
        onChange={event => change(event.target.value, time)} /></Field>
      <TimeInput label={`${label} Time`} required={Boolean(date)} value={time} onChange={next => change(date, next)} describedBy={help ? id : undefined} />
    </div>
    {help && <p id={id} className="text-sm text-slate-700">{help}</p>}
  </fieldset>;
}
