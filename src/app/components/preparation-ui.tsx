import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { fieldClass, StatusControl } from './preparation-worksheets';
import { endorsementTitle, guideTitleCase, itemTitle, requirementTitle, sampleLabel } from './preparation-editorial';
import { slug, type Block, type Item } from './preparation-guide-model';

export const pathwayGrid = 'mt-4 grid gap-x-5 gap-y-3 sm:grid-cols-2';
export const focusOutline = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
export const guidePanel = 'rounded-lg border border-stone-300 bg-white';

export function PathwaySelect({ label, value, options, onChange, describedBy }: {
  label: string; value: string; options: Readonly<Record<string, string>>; onChange: (value: string) => void; describedBy?: string;
}) {
  return <label className="block min-w-0 text-sm font-semibold">{label.endsWith('?') ? label : guideTitleCase(label)}
    <select className={`${fieldClass} !px-2 font-normal`} value={value} onChange={event => onChange(event.target.value)} aria-describedby={describedBy}>
      {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{requirementTitle(name)}</option>)}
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
  return <details data-endorsement={endorsement?.id} data-print-expand={print === 'expanded' ? '' : undefined} data-print-if-filled={print === 'filled' ? '' : undefined}
    data-print-exclude={print === 'excluded' ? '' : undefined} className="group/disclosure rounded-md border border-stone-300 bg-white">
    <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-3 py-2 text-sm font-semibold text-slate-950 [&::-webkit-details-marker]:hidden ${focusOutline}`}>
      <span>{endorsement ? sampleLabel(endorsement.id) : title.endsWith('?') ? title : guideTitleCase(title)}</span><ChevronDown aria-hidden="true" size={16} className="shrink-0 group-open/disclosure:rotate-180" />
    </summary>
    <div className={`space-y-2 border-t border-stone-200 px-3 py-3 ${endorsement ? 'pp-endorsement bg-slate-50' : ''}`}>
      {endorsement && <div>
        <h4 className="pp-endorsement-heading font-semibold">{endorsementTitle(endorsement.id, endorsement.purpose)}</h4>
        <p className="font-normal text-slate-700">{endorsement.citation}</p>
      </div>}
      {children}
    </div>
  </details>;
}

export function GuideSubheading({ children, level: Heading = 'h3' }: { children: string; level?: 'h3' | 'h4' }) {
  return <Heading className="text-base font-semibold text-slate-950">{requirementTitle(children)}</Heading>;
}

export function QuickSection({ title, children }: { title: string; children: ReactNode }) {
  return <section data-section={slug(title)} className={`${guidePanel} px-4 py-2 sm:px-5`}>
    <h2 className="pt-2 font-display text-xl text-slate-950">{title}</h2>
    {children}
  </section>;
}

const sampleBlocks = (blocks: Block[]): Block[] => blocks.flatMap(block =>
  block.kind !== 'supplement' ? [] : block.endorsement ? [block] : sampleBlocks(block.blocks));

export function QuickRequirement({ id, label, source, children, useSummaryLabel = false }: {
  id: string; label: string; source?: Item; children?: ReactNode; useSummaryLabel?: boolean;
}) {
  const samples = sampleBlocks(source?.[3] ?? []);
  const title = source && (!useSummaryLabel || samples.length) ? itemTitle(source) : requirementTitle(label);
  return <li className="min-w-0">
    <StatusControl id={id} label={title} inputPrefix="quick-review"><strong className="text-slate-950">{title}</strong></StatusControl>
    {samples.length > 0 && <div className={requirementDetailsClass}>
      {samples.map(block => block.kind === 'supplement' && <GuideDisclosure key={block.endorsement?.id} title={block.title} endorsement={block.endorsement}>
        {block.blocks.map((part, index) => part.kind === 'text' ? <p key={index}>{part.text}</p> : null)}
      </GuideDisclosure>)}
    </div>}
    {children}
  </li>;
}

export const requirementDetailsClass = 'space-y-2 pb-3 pl-3 sm:pl-11';

export type SectionCount = { remaining: number; items: number };

export function SectionCountMark({ count }: { count?: SectionCount }) {
  if (!count?.items) return null;
  if (!count.remaining) return <span className="shrink-0 text-emerald-800"><Check size={16} aria-hidden="true" /><span className="sr-only">Section reviewed</span></span>;
  return <span className="shrink-0 font-normal tabular-nums text-slate-700">
    <span aria-hidden="true">{count.items - count.remaining}/{count.items}</span>
    <span className="sr-only">{count.items - count.remaining} of {count.items} reviewed</span>
  </span>;
}
