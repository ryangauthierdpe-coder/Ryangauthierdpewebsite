export const availabilityLegend = {
  hours: { mark: 'P', label: 'Public Availability', style: 'border-teal-700 bg-teal-50 text-teal-950' },
  examiner: { mark: 'E', label: 'Examiner-Only Availability', style: 'border-sky-700 bg-sky-50 text-sky-950' },
  off: { mark: '–', label: 'Unavailable', style: 'border-slate-500 bg-white text-slate-950' },
  block: { mark: 'B', label: 'Examiner Block', style: 'border-rose-700 bg-rose-50 text-rose-950' },
  vacation: { mark: 'V', label: 'Vacation', style: 'border-violet-800 bg-violet-100 text-violet-950' },
} as const;
export type LegendKey = keyof typeof availabilityLegend;
export const availabilityVisibility: Record<LegendKey, boolean> = { hours: true, examiner: true, off: true, block: true, vacation: true };

export function AvailabilityGrid({ visibility, onVisibility }: { visibility: Record<LegendKey, boolean>; onVisibility: (key: LegendKey, active: boolean) => void }) {
  return <div className="flex flex-wrap gap-2">{(Object.keys(availabilityLegend) as LegendKey[]).map(key => {
    const { label, mark, style } = availabilityLegend[key];
    return <label key={key} className={`flex min-h-11 items-center gap-2 rounded-md border border-l-4 px-2 text-sm font-semibold ${style}`}>
      <input type="checkbox" className="size-4 accent-emerald-800 focus-visible:outline-2" checked={visibility[key]} onChange={e => onVisibility(key, e.target.checked)} /><span aria-hidden="true">{mark}</span>{label}
    </label>;
  })}</div>;
}
