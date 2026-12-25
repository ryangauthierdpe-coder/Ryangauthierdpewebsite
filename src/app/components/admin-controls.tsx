import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { secondaryLink } from './site-ui';

export const fieldClass = 'block min-h-11 w-full min-w-0 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
export const panelClass = 'min-w-0 rounded-xl border border-slate-200 bg-white';
export const linkClass = 'inline-flex min-h-11 items-center rounded px-2 text-sm font-semibold text-emerald-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export const labelClass = 'block min-w-0 space-y-1 text-sm font-semibold text-slate-800';

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={labelClass}><span>{label}</span>{children}</label>;
}
export function Select({ label, value, options, onChange, placeholder = 'All', required }: {
  label: string; value: string; options: readonly (string | readonly [string, string])[]; onChange: (v: string) => void; placeholder?: string | null; required?: boolean;
}) {
  return <Field label={label}><select className={fieldClass} required={required} value={value} onChange={e => onChange(e.target.value)}>
    {placeholder !== null && <option value="">{placeholder}</option>}
    {options.map(item => typeof item === 'string' ? <option key={item}>{item}</option> : <option key={item[0]} value={item[0]}>{item[1]}</option>)}
  </select></Field>;
}
export function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return <details className={`group ${panelClass}`}><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-800">
    {title}<ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
  </summary><div className="space-y-3 border-t border-slate-200 p-4">{children}</div></details>;
}
export function Modal({ title, children, onClose, footer, busy }: { title: string; children: ReactNode; onClose: () => void; footer?: ReactNode; busy?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const node = ref.current;
    const trigger = document.activeElement;
    node?.showModal(); back.current?.focus();
    return () => { node?.close(); if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus(); };
  }, []);
  return <dialog ref={ref} aria-labelledby={id} onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
    onKeyDown={e => {
      if (e.key !== 'Tab') return;
      const stops = [...e.currentTarget.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')]
        .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length);
      const active = document.activeElement;
      if (stops.length && ((e.shiftKey && (active === stops[0] || !stops.includes(active as HTMLElement))) || (!e.shiftKey && (active === stops.at(-1) || !stops.includes(active as HTMLElement))))) {
        e.preventDefault();
        (e.shiftKey ? stops.at(-1) : stops[0])?.focus();
      }
    }}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-950 shadow-xl backdrop:bg-slate-950/55">
    <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-2 sm:px-6">
      <h2 id={id} className="text-lg font-bold [overflow-wrap:anywhere]">{title}</h2>
      <button ref={back} type="button" aria-label="Back" disabled={busy} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-2"><X className="size-5" /></button>
    </div>
    <div className="space-y-3 px-4 py-5 text-sm [overflow-wrap:anywhere] sm:px-6">{children}</div>
    <div className="flex flex-wrap gap-2 border-t border-slate-200 px-4 py-3 sm:px-6">
      <button type="button" className={secondaryLink} disabled={busy} onClick={onClose}>Back</button>{footer}
    </div>
  </dialog>;
}
