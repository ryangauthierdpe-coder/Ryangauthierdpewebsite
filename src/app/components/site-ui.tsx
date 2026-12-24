import { Link } from 'react-router';

export const siteWidth = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
export const primaryLink = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800';
export const secondaryLink = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800';
export const textLink = 'inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800';

export function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="border-b border-stone-200 bg-[#f6f4ee]">
    <div className={`${siteWidth} py-9 sm:py-12`}>
      <p className="mb-2 text-sm font-semibold tracking-wide text-emerald-800">{eyebrow}</p>
      <h1 className="font-display text-4xl leading-tight tracking-tight text-slate-950 sm:text-5xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-700">{description}</p>
    </div>
  </header>;
}

const resources = [
  ['Preparation', '/preparation'], ['FAQ', '/faq'], ['FAA References', '/references'], ['Debrief Digest', '/debrief-digest'],
];

export function ResourceLinks() {
  return <nav aria-label="Applicant resources" className="flex flex-wrap gap-x-5 border-t border-stone-200 pt-2">
    {resources.map(([title, path]) => <Link key={path} to={path} className={textLink}>{title}</Link>)}
    <Link to="/schedule" className={textLink}>Check Availability</Link>
  </nav>;
}
