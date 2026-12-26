import { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, ExternalLink, Search, SlidersHorizontal } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { referenceLibraryName } from '../applicant-links';
import { audiences, legacyReferenceAnchors, libraryCategories, quickReferences, regulatoryGroups, searchReferenceLibrary, type CategoryId, type LibraryAudience, type ReferenceResource, type ResourceLink } from '../reference-library';
import { formatReferenceDate, libraryReview } from '../reference-review';
import { examinerEmail } from '../site-metadata';
import { PageHeading, ResourceLinks, siteWidth, textLink } from './site-ui';

const field = 'min-h-11 w-full min-w-0 rounded-md border border-stone-400 bg-white px-3 text-sm text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
const offset = 'scroll-mt-[8.5rem] lg:scroll-mt-24';
const aliases = new Map<string, string>(Object.entries(legacyReferenceAnchors));
const legacyFor = new Map([...aliases].map(([alias, id]) => [id, alias]));
const statusText = { 'future-effective': 'Future edition', superseded: 'Superseded', withdrawn: 'Withdrawn' } as const;
type Category = ReturnType<typeof searchReferenceLibrary>[number];
type CategoryFilter = CategoryId | '';

function SourceLink({ label, href }: ResourceLink) {
  if (href.startsWith('/') || href.startsWith('#')) return <Link className={`${textLink} max-w-full break-words`} to={href}>{label}</Link>;
  return <a className={`${textLink} max-w-full break-words`} href={href} target="_blank" rel="noreferrer">
    <span>{label}</span><ExternalLink size={14} aria-hidden="true" className="shrink-0" /><span className="sr-only"> (opens in a new tab)</span>
  </a>;
}

function ResourceRow({ item, compact = false }: { item: ReferenceResource; compact?: boolean }) {
  const isAc = item.code?.startsWith('AC ') && item.category === 'advisory-circulars';
  const code = isAc && item.revision && /^[A-Z]$/.test(item.revision) ? `${item.code}${item.revision}` : item.code;
  const date = item.effectiveDate ?? item.issuedDate;
  const status = item.verification?.status;
  const title = code && (isAc || compact) ? `${code} — ${item.title}` : item.title;
  return <li id={`resource-${item.id}`} className={`${offset} min-w-0 ${compact ? 'border-b border-stone-200' : 'px-4 pb-3 sm:px-5'}`}>
    <SourceLink label={title} href={item.href} />
    {!compact && <>
      <p className="text-sm text-slate-700">{[item.publisher, item.source, !isAc && code, (!isAc || item.revision?.length !== 1) && item.revision].filter(Boolean).join(' · ')}
        {date && <> · {item.effectiveDate ? 'Effective ' : 'Issued '}<time dateTime={date}>{formatReferenceDate(date)}</time></>}
        {status && status !== 'current' && <> · {statusText[status]}</>}
      </p>
      {item.description && <p className="mt-1 max-w-[75ch] text-sm leading-relaxed text-slate-800">{item.description}</p>}
      {item.applicability && <p className="mt-1 max-w-[75ch] text-sm text-slate-700">{item.applicability}</p>}
      {!!item.links?.length && <ul className="mt-1 flex flex-wrap gap-x-4">
        {item.links.map(link => <li key={link.href} className="min-w-0"><SourceLink {...link} /></li>)}
      </ul>}
    </>}
  </li>;
}

function ResourceCategory({ category }: { category: Category }) {
  const { id, title, items } = category;
  const rows = items.filter(item => !item.group);
  const interpretations = items.filter(item => item.group === 'selected-interpretations');
  const hasSections = items.some(item => item.group && item.group in regulatoryGroups);
  return <section id={id} className={`${offset} relative space-y-3`} aria-labelledby={`${id}-heading`}>
    {legacyFor.has(id) && <span id={legacyFor.get(id)} aria-hidden="true" className={`${offset} absolute inset-x-0 top-0`} />}
    <h2 id={`${id}-heading`} tabIndex={-1} className={`font-display text-2xl text-slate-950 ${focus}`}>{title}</h2>
    {id === 'legal-interpretations' && <p className="text-sm leading-relaxed text-slate-700">Chief Counsel letters address specific questions and facts. They are not regulations or general educational guidance. Review the current rule and check the FAA database for later interpretations before relying on a letter.</p>}
    {id === 'airworthiness' && <p className="text-sm leading-relaxed text-slate-700">Review the aircraft’s approved POH/AFM, supplements, limitations, equipment lists, weight-and-balance records, and maintenance documentation. Generic references do not replace approved aircraft-specific documents.</p>}
    {id === 'charts-and-navigation' && <p className="text-sm leading-relaxed text-slate-700">Verify current charts, notices, and operational information through appropriate official sources.</p>}
    {id === 'weather-resources' && <p className="text-sm leading-relaxed text-slate-700">These links are not a complete preflight weather briefing. For background study, see the <Link className={textLink} to={{ hash: '#resource-awh', search: '' }}>Aviation Weather Handbook</Link>.</p>}
    {id === 'medical-and-basicmed' && <p className="text-sm leading-relaxed text-slate-700">Use the FAA or an aviation medical examiner for questions about individual eligibility.</p>}
    {!!rows.length && <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">{rows.map(item => <ResourceRow key={item.id} item={item} />)}</ul>}
    {hasSections && <div className="rounded-xl border border-stone-200 bg-white px-4 py-4 sm:px-5">
      <h3 className="text-base font-semibold text-slate-950">Commonly Referenced Regulations</h3>
      {Object.entries(regulatoryGroups).map(([group, label]) => {
        const groupItems = items.filter(item => item.group === group);
        return !!groupItems.length && <div key={group} className="mt-3">
          <h4 className="text-sm font-semibold text-slate-900">{label}</h4>
          <ul className="grid gap-x-5 lg:grid-cols-2">{groupItems.map(item => <ResourceRow key={item.id} item={item} compact />)}</ul>
        </div>;
      })}
    </div>}
    {!!interpretations.length && <div className="space-y-2">
      <h3 className="text-base font-semibold text-slate-950">Selected Certification Interpretations</h3>
      <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">{interpretations.map(item => <ResourceRow key={item.id} item={item} />)}</ul>
    </div>}
  </section>;
}

export function ReferencesPage() {
  const { latestAudit, comprehensiveReview } = libraryReview;
  const { hash, search, key } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const params = new URLSearchParams(search);
  const target = aliases.get(hash.slice(1)) ?? hash.slice(1);
  const requestedCategory = libraryCategories.find(([id]) => id === params.get('category'))?.[0] ?? '';
  const requestedQuery = params.get('q') ?? '';
  const requestedAudience = audiences.find(([id]) => id === params.get('audience'))?.[0] ?? 'all';
  const targetCategory = libraryCategories.find(([id]) => id === target)?.[0];
  const currentResults = searchReferenceLibrary(requestedQuery, requestedAudience);
  const matchesTarget = currentResults.some(group => (!requestedCategory || group.id === requestedCategory) &&
    ((group.id === target && group.items.length) || group.items.some(item => `resource-${item.id}` === target)));
  const resetForLink = Boolean(targetCategory || target.startsWith('resource-')) && !matchesTarget;
  const query = resetForLink ? '' : requestedQuery;
  const audience = resetForLink ? 'all' : requestedAudience;
  const category = resetForLink ? '' : requestedCategory;
  const results = resetForLink ? searchReferenceLibrary('', 'all') : currentResults;
  const total = results.reduce((count, group) => count + group.items.length, 0);
  const visible = results.filter(group => group.items.length && (!category || group.id === category));
  const count = category ? (results.find(group => group.id === category)?.items.length ?? 0) : total;
  const activeCategory = category || targetCategory || '';
  const active = !!(query || category || audience !== 'all');

  const update = (changes: { query?: string; audience?: LibraryAudience; category?: CategoryFilter }, options: { jump?: boolean; replace?: boolean } = {}) => {
    const next = { query, audience, category, ...changes };
    const qs = new URLSearchParams();
    if (next.query) qs.set('q', next.query);
    if (next.audience !== 'all') qs.set('audience', next.audience);
    if (next.category) qs.set('category', next.category);
    navigate({ search: qs.toString(), hash: options.jump ? '#reference-results' : '' }, { replace: options.replace, preventScrollReset: true });
  };
  const clear = () => update({ query: '', audience: 'all', category: '' });

  useEffect(() => {
    if (!target) return;
    let frame = 0;
    const reveal = () => {
      frame = requestAnimationFrame(() => {
        const element = document.getElementById(target);
        if (!element) return;
        const heading = element.matches('h2') ? element : element.querySelector<HTMLElement>('h2, a');
        heading?.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    };
    if (document.readyState === 'complete') reveal();
    else window.addEventListener('load', reveal, { once: true });
    return () => { window.removeEventListener('load', reveal); cancelAnimationFrame(frame); };
  }, [target, key]);

  return <div className="min-h-screen bg-[#faf9f5]">
    <PageHeading eyebrow="Pilot Resources" editorial={false} title={referenceLibraryName} description="Explore official FAA publications, certification standards, regulations, guidance, and aviation resources to support practical test preparation, flight instruction, and continued development as a pilot." />
    <div className={`${siteWidth} py-5`}>
      <div className="mb-4 space-y-1 text-sm text-slate-700">
        {comprehensiveReview && <p><strong className="text-slate-950">Last Comprehensive Reference Review:</strong>{' '}
          <time dateTime={comprehensiveReview.reviewedOn}>{formatReferenceDate(comprehensiveReview.reviewedOn)}</time></p>}
        {(!comprehensiveReview || latestAudit.reviewedOn > comprehensiveReview.reviewedOn) && <p>
          <strong className="text-slate-950">Latest Partial Reference Review:</strong>{' '}
          <time dateTime={latestAudit.reviewedOn}>{formatReferenceDate(latestAudit.reviewedOn)}</time>. {latestAudit.scope}
        </p>}
        <p>References are reviewed periodically. Always consult the official source for the applicable edition and effective date.</p>
      </div>
      <section id="frequently-used-references" className={`${offset} relative rounded-xl border border-stone-200 bg-white px-4 py-3 sm:px-5`} aria-labelledby="quick-references-heading">
        <span id="faa-resources" aria-hidden="true" className={`${offset} absolute inset-x-0 top-0`} />
        <h2 id="quick-references-heading" tabIndex={-1} className={`text-base font-semibold text-slate-950 ${focus}`}>Frequently Used References</h2>
        <ul className="mt-1 grid gap-x-5 sm:grid-cols-2 xl:grid-cols-4">
          {quickReferences.map(({ label, resource }) => <li key={resource.id} className="min-w-0"><SourceLink label={label} href={resource.href} /></li>)}
        </ul>
      </section>
    </div>
    <div className={`${siteWidth} grid gap-5 pb-10 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-7`}>
      <aside className="sticky top-[5.25rem] hidden max-h-[calc(100dvh-6.5rem)] self-start overflow-y-auto rounded-xl border border-stone-200 bg-white p-3 lg:block">
        <nav aria-label="Reference Library categories">
          <h2 className="flex items-center gap-2 px-3 pb-2 pt-1 text-sm font-semibold text-slate-950"><BookOpen size={16} aria-hidden="true" className="text-emerald-800" /> Browse by Category</h2>
          <ul className="space-y-0.5">
            {[{ id: '', title: 'All Categories', count: total }, ...results.map(group => ({ id: group.id, title: group.title, count: group.items.length }))].map(item =>
              <li key={item.id}><button type="button" aria-pressed={activeCategory === item.id} onClick={() => update({ category: item.id as CategoryFilter }, { jump: true })}
                className={`grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border-l-2 px-3 py-1.5 text-left text-sm leading-snug ${focus} ${activeCategory === item.id ? 'border-emerald-800 bg-emerald-50 font-semibold text-emerald-950' : 'border-transparent text-slate-800 hover:bg-stone-100'}`}>
                {item.title}<span className="rounded bg-stone-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">{item.count}</span>
              </button></li>)}
          </ul>
        </nav>
      </aside>
      <div className="min-w-0">
        <section aria-label="Search and filters" className="sticky top-[65px] z-20 -mx-5 border-y border-stone-200 bg-[#faf9f5] px-5 sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:rounded-xl lg:border lg:bg-white lg:px-5 lg:py-4">
          <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-2 lg:hidden">
            <button type="button" aria-expanded={open} aria-controls="reference-filter-fields" className={`flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-emerald-900 ${focus}`} onClick={() => setOpen(!open)}>
              <SlidersHorizontal size={16} aria-hidden="true" /> Search &amp; Filters <ChevronDown size={16} aria-hidden="true" className={open ? 'rotate-180' : ''} />
            </button>
            <span className="text-sm font-medium tabular-nums text-slate-700">{count} {count === 1 ? 'match' : 'matches'}</span>
          </div>
          <div id="reference-filter-fields" className={`${open ? 'block' : 'hidden'} max-h-[calc(100dvh-9rem)] overflow-y-auto px-1 pb-3 lg:block lg:max-h-none lg:overflow-visible lg:pb-0`}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1 text-sm font-semibold text-slate-950">Search Resources
                <span className="relative"><Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-slate-600" />
                  <input type="search" value={query} placeholder="Try PHAK, ELT, or 61.129" className={`${field} pl-9 font-normal`} onChange={event => update({ query: event.target.value }, { replace: true })} />
                </span>
              </label>
              <label className="grid min-w-0 gap-1 text-sm font-semibold text-slate-950">Audience
                <select value={audience} aria-describedby="reference-audience-help" className={`${field} font-normal`} onChange={event => update({ audience: event.target.value as LibraryAudience })}>
                  {audiences.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <label className="grid min-w-0 gap-1 text-sm font-semibold text-slate-950 lg:hidden">Category
                <select value={category} className={`${field} font-normal`} onChange={event => update({ category: event.target.value as CategoryFilter })}>
                  <option value="">All Categories ({total})</option>
                  {results.map(group => <option key={group.id} value={group.id}>{group.title} ({group.items.length})</option>)}
                </select>
              </label>
            </div>
            <p id="reference-audience-help" className="mt-3 text-sm text-slate-700">Audience filters also include references useful to all readers.</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 border-t border-stone-200">
              <p className="hidden py-2 text-sm font-semibold text-slate-950 lg:block">{count} matching {count === 1 ? 'resource' : 'resources'}</p>
              <button type="button" className={`${textLink} lg:hidden`} onClick={() => { setOpen(false); update({}, { jump: true }); }}>Show Results</button>
              {active && <button type="button" className={textLink} onClick={clear}>Clear Filters</button>}
            </div>
          </div>
          <p role="status" className="sr-only">{count} matching {count === 1 ? 'resource' : 'resources'}.</p>
        </section>
        <h2 id="reference-results" tabIndex={-1} className={`${offset} mt-5 font-display text-2xl text-slate-950 ${focus}`}>Library Results</h2>
        {count ? <div className="mt-4 space-y-8">{visible.map(group => <ResourceCategory key={group.id} category={group} />)}</div>
          : <div className="mt-4 rounded-xl border border-stone-200 bg-white p-5">
            <p className="font-semibold text-slate-950">No resources match your filters.</p>
            <p className="mt-1 text-sm text-slate-700">Try a shorter search, choose another category, or clear your filters.</p>
            <button type="button" onClick={clear} className={textLink}>Clear Filters</button>
          </div>}
        <footer className="mt-8 border-t border-stone-200 pt-4">
          <a className={textLink} href={examinerEmail('FAA Reference Library Feedback')}>Report a Broken Link or Discrepancy</a>
          <ResourceLinks />
        </footer>
      </div>
    </div>
  </div>;
}
