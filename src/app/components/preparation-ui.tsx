import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { fieldClass } from './preparation-worksheets';

export const pathwayGrid = 'mt-4 grid gap-x-5 gap-y-3 sm:grid-cols-2';
export const focusOutline = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
export const guidePanel = 'rounded-lg border border-stone-300 bg-white';

export function PathwaySelect({ label, value, options, onChange, describedBy }: {
  label: string; value: string; options: Readonly<Record<string, string>>; onChange: (value: string) => void; describedBy?: string;
}) {
  return <label className="block min-w-0 text-sm font-semibold">{label}
    <select className={`${fieldClass} !px-2 font-normal`} value={value} onChange={event => onChange(event.target.value)} aria-describedby={describedBy}>
      {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  </label>;
}

export function Callout({ important = false, children }: { important?: boolean; children: ReactNode }) {
  return <div className={`pp-callout space-y-2 rounded-r-md border-l-2 px-3 py-2.5 ${important ? 'border-amber-700 bg-amber-50 text-amber-950' : 'border-slate-500 bg-slate-50 text-slate-900'}`}>
    {children}
  </div>;
}

export function GuideDisclosure({ title, children, print = 'expanded', endorsement }: {
  title: string; children: ReactNode; print?: 'expanded' | 'filled' | 'excluded'; endorsement?: { id: string; citation: string; purpose: string };
}) {
  return <details data-print-expand={print === 'expanded' ? '' : undefined} data-print-if-filled={print === 'filled' ? '' : undefined}
    data-print-exclude={print === 'excluded' ? '' : undefined} className="group rounded-md border border-stone-300 bg-white">
    <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-3 py-2 text-sm font-semibold text-slate-950 [&::-webkit-details-marker]:hidden ${focusOutline}`}>
      <span>{title}</span><ChevronDown aria-hidden="true" size={16} className="shrink-0 group-open:rotate-180" />
    </summary>
    <div className={`space-y-2 border-t border-stone-200 px-3 py-3 ${endorsement ? 'pp-endorsement bg-slate-50' : ''}`}>
      {endorsement && <p><strong>{endorsement.purpose}</strong> · {endorsement.citation}</p>}
      {children}
    </div>
  </details>;
}

export type SectionCount = { remaining: number; items: number };

export function SectionCountMark({ count }: { count?: SectionCount }) {
  if (!count?.items) return null;
  if (!count.remaining) return <span className="shrink-0 text-emerald-800"><Check size={16} aria-hidden="true" /><span className="sr-only">Section reviewed</span></span>;
  return <span className="shrink-0 font-normal tabular-nums text-slate-700">
    <span aria-hidden="true">{count.items - count.remaining}/{count.items}</span>
    <span className="sr-only">{count.items - count.remaining} of {count.items} reviewed</span>
  </span>;
}
