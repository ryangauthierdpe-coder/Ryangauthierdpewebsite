import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronDown, Link2 } from 'lucide-react';
import { faqIntro, faqNextSteps, faqSections, searchFaq, type FaqItem } from './faq-content';
import { PageHeading, primaryLink, readingWidth, textLink } from './site-ui';
import { publicResources } from '../applicant-links';

function ResourceLink({ label, href, onHashLink }: { label: string; href: string; onHashLink?: () => void }) {
  return href.startsWith('#')
    ? <Link className={textLink} to={href} onClick={onHashLink}>{label}</Link>
    : href.startsWith('/')
      ? <Link className={textLink} to={href}>{label}</Link>
      : <a className={textLink} href={href}>{label}</a>;
}

function Question({ item, open, onToggle, onHashLink }: { item: FaqItem; open: boolean; onToggle: () => void; onHashLink: () => void }) {
  return <div id={item.id} className="relative scroll-mt-24">
    <details open={open} className="group hover:bg-stone-100/60">
      <summary onClick={event => { event.preventDefault(); onToggle(); }}
        className="flex min-h-11 cursor-pointer list-none items-start gap-3 rounded-sm py-3 pl-2 pr-12 text-left text-base font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-800 sm:pl-3 [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-700 group-open:rotate-180 motion-safe:transition-transform" />
        <span className="min-w-0 [overflow-wrap:anywhere]">{item.question}</span>
      </summary>
      <div className="pb-4 pl-3 pr-2 sm:px-4">
        <div className="space-y-3 border-l-2 border-emerald-700 pl-3 text-base leading-relaxed text-slate-800 sm:pl-4">
          {item.answer.map((block, i) => typeof block === 'string' ? <p key={i}>{block}</p> :
            <div key={i} className={block.label ? 'rounded-md bg-emerald-50 px-4 py-3' : ''}>
              {block.label && <p className="mb-1 font-semibold text-emerald-950">{block.label}</p>}
              <ul className="list-disc space-y-1 pl-5">{block.list.map(line => <li key={line}>{line}</li>)}</ul>
            </div>)}
          {!!item.links?.length && <div className="flex flex-wrap gap-x-4">
            {item.links.map(entry => <ResourceLink key={entry.href} {...entry} onHashLink={onHashLink} />)}
          </div>}
          {!!item.references?.length && <div className="border-t border-stone-200 pt-2">
            <p className="text-sm font-semibold text-slate-900">FAA References</p>
            <ul className="list-disc pl-5">
              {item.references.map(entry => <li key={entry.href}><ResourceLink {...entry} /></li>)}
            </ul>
          </div>}
        </div>
      </div>
    </details>
    <Link to={`#${item.id}`} onClick={onHashLink} aria-label={`Direct link: ${item.question}`} title="Direct link to this question"
      className="absolute right-0 top-0 inline-flex size-11 items-center justify-center rounded-sm text-emerald-800 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-800">
      <Link2 aria-hidden="true" className="size-4" />
    </Link>
  </div>;
}

export function FAQPage() {
  const { hash, key } = useLocation();
  const [query, setQuery] = useState('');
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const searchRef = useRef<HTMLInputElement>(null);
  const active = hash.slice(1);
  const searching = Boolean(query.trim());
  const sections = useMemo(() => searchFaq(query), [query]);
  const total = sections.reduce((sum, section) => sum + section.items.length, 0);
  const reset = () => { setQuery(''); setToggled({}); };

  useEffect(() => {
    if (!active) return;
    setQuery('');
    setToggled({});
    // A filtered-out target needs a render before it can receive the jump.
    const frame = requestAnimationFrame(() => {
      const destination = document.getElementById(active);
      destination?.scrollIntoView();
      (destination?.querySelector<HTMLElement>('[data-faq-heading], summary') ?? destination)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [active, key]);

  return <div id="faq-top" tabIndex={-1} className="min-h-screen scroll-mt-24 bg-[#faf9f5]">
    <PageHeading eyebrow="Applicant Resources" title="Frequently Asked Questions" description={faqIntro} />
    <div className={`${readingWidth} py-7 sm:py-10`}>
      <div className="space-y-4 border-b border-stone-200 pb-5">
        <label className="block max-w-lg text-sm font-semibold text-slate-900">Search FAQs
          <input ref={searchRef} type="search" value={query} onChange={event => { setQuery(event.target.value); setToggled({}); }}
            placeholder="Try weather, IACRA, or EFB" className="mt-2 block min-h-11 w-full rounded-lg border border-gray-400 bg-white px-3 text-base font-normal text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-700" />
        </label>
        <nav aria-label="FAQ categories">
          <p className="mb-2 text-sm font-semibold text-slate-900">Jump to a Section</p>
          <ul className="flex flex-wrap gap-2">
            {faqSections.map(section => <li key={section.id}>
              <Link to={`#${section.id}`} onClick={reset} aria-current={active === section.id ? 'location' : undefined}
                className="inline-flex min-h-11 items-center rounded-md border border-stone-300 bg-white px-3 text-sm font-semibold text-emerald-900 hover:border-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 aria-[current=location]:border-emerald-800 aria-[current=location]:bg-emerald-50">
                {section.nav}
              </Link>
            </li>)}
          </ul>
        </nav>
      </div>

      <div aria-live="polite" aria-atomic="true" className="text-sm text-slate-700">
        {searching && <p className="pt-4">{total ? `${total} ${total === 1 ? 'question' : 'questions'} found.` : 'No FAQs match your search.'}</p>}
      </div>
      {searching && !total && <div className="mt-3 rounded-md border border-stone-200 bg-white px-4 py-2">
        <p className="text-sm text-slate-800">Try a different term or browse a section above.</p>
        <button type="button" className={textLink} onClick={() => { reset(); searchRef.current?.focus(); }}>Clear Search</button>
      </div>}

      <div className="mt-6 space-y-8">
        {sections.map(section => <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="scroll-mt-24">
          <h2 id={`${section.id}-heading`} data-faq-heading tabIndex={-1} className="mb-3 font-display text-xl leading-snug text-slate-950 sm:text-2xl">{section.title}</h2>
          <div className="divide-y divide-stone-200 border-y border-stone-200">
            {section.items.map(item => {
              const open = toggled[item.id] ?? (searching || active === item.id);
              return <Question key={item.id} item={item} open={open} onToggle={() => setToggled(previous => ({ ...previous, [item.id]: !open }))} onHashLink={reset} />;
            })}
          </div>
        </section>)}
      </div>

      <div className="mt-9 border-t border-stone-200 pt-6 text-slate-950">
        <h2 className="mb-2 font-display text-2xl">Ready for Your Next Step?</h2>
        <p className="mb-4 text-slate-700">Review the preparation resources for your appointment or check available dates when you’re ready.</p>
        <Link to={publicResources.schedule} className={primaryLink}>Check Availability</Link>
        <nav aria-label="More applicant resources" className="mt-3 flex flex-wrap gap-x-4">
          {faqNextSteps.map(entry => <ResourceLink key={entry.href} {...entry} />)}
          <Link to="#faq-top" onClick={reset} className={textLink}>Back to Top</Link>
        </nav>
      </div>
    </div>
  </div>;
}
