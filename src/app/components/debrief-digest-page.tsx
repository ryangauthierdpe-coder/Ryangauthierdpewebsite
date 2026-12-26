import { useEffect, useState } from 'react';
import { ArrowDown, BookOpen, ChevronDown, Clock3, Link2, Search, SlidersHorizontal } from 'lucide-react';
import { Link, useLocation, useNavigate, type To } from 'react-router';
import { digestTopic, PREPARATION_CENTER, publicResources, referenceCategory, resourceNavigation } from '../applicant-links';
import { SITE_URL } from '../site-metadata';
import { type DigestObservation } from './digest-observations';
import { aircraftClasses, applicabilityLabels, digestFilterSearch, emptyFilters, filterDigest, isNewObservation, latestCount, observationById, ratingChoices, readDigestFilters, type DigestFilters } from './digest-search';
import { instructorPerspective, legacyTopics } from './digest-topics';
import { primaryLink, siteWidth, textLink } from './site-ui';

const fieldClass = 'min-h-11 w-full min-w-0 rounded-md border border-stone-400 bg-white px-3 text-sm text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
const anchorOffset = 'scroll-mt-[8.5rem] lg:scroll-mt-24';
const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
const headingFocus = `rounded-sm ${focusClass}`;
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const legacyAnchors = new Map(Object.entries(legacyTopics).map(([fragment, topic]) => [topic, fragment]));
type Categories = ReturnType<typeof filterDigest>['categories'];
type SetFilters = (patch: Partial<DigestFilters>, replace?: boolean, jump?: boolean) => void;

function TopicNavigation({ categories, filters, setFilters, allCount }: { categories: Categories; filters: DigestFilters; setFilters: SetFilters; allCount: number }) {
  const row = (active: boolean) => `grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border-l-2 px-3 py-1.5 text-left text-sm leading-snug ${focusClass} ${active ? 'border-emerald-800 bg-emerald-50 font-semibold text-emerald-950' : 'border-transparent text-slate-800 hover:bg-stone-100'}`;
  const count = (n: number) => <span className="rounded bg-stone-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">{n}</span>;
  return <aside className="sticky top-[5.25rem] hidden max-h-[calc(100dvh-6.5rem)] self-start overflow-y-auto rounded-xl border border-stone-200 bg-white p-3 lg:block">
    <nav aria-label="Digest topics">
      <h2 className="flex items-center gap-2 px-3 pb-2 pt-1 text-sm font-semibold text-slate-950"><BookOpen size={16} aria-hidden="true" className="text-emerald-800" /> Browse by Topic</h2>
      <ul className="space-y-0.5">
        <li><button type="button" aria-pressed={!filters.topic && !filters.latest} className={row(!filters.topic && !filters.latest)} onClick={() => setFilters({ topic: '', latest: false }, false, true)}>All Topics {count(allCount)}</button></li>
        {categories.map(({ id, title, items }) => <li key={id}><button type="button" aria-pressed={filters.topic === id} className={row(filters.topic === id)} onClick={() => setFilters({ topic: id }, false, true)}>{title} {count(items.length)}</button></li>)}
      </ul>
      {!!latestCount && <div className="mt-2 border-t border-stone-200 pt-2">
        <button type="button" aria-pressed={filters.latest} className={row(filters.latest)} onClick={() => setFilters({ latest: !filters.latest, topic: '' }, false, true)}>
          <span className="flex items-center gap-2"><Clock3 size={16} aria-hidden="true" /> Latest Additions</span>
        </button>
      </div>}
    </nav>
  </aside>;
}

function Filters({ categories, filters, setFilters, count, clear, active }: {
  categories: Categories; filters: DigestFilters; setFilters: SetFilters; count: number; clear: () => void; active: boolean;
}) {
  const [open, setOpen] = useState(false);
  const labels = [
    filters.query.trim() && `Search: “${filters.query.trim()}”`,
    filters.rating !== 'all' && ratingChoices.find(([id]) => id === filters.rating)?.[1],
    filters.aircraft, categories.find(({ id }) => id === filters.topic)?.title,
    filters.latest && 'Latest Additions',
  ].filter(Boolean);
  return <section aria-label="Search and filters" className="sticky top-[65px] z-20 -mx-5 border-y border-stone-200 bg-[#faf9f5] px-5 sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:rounded-xl lg:border lg:bg-white lg:px-5 lg:py-4">
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-2 lg:hidden">
      <button type="button" aria-expanded={open} aria-controls="digest-filter-fields" className={`flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-emerald-900 ${focusClass}`} onClick={() => setOpen(!open)}>
        <SlidersHorizontal size={16} aria-hidden="true" /> Search & Filters
        {!!labels.length && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-950">{labels.length}<span className="sr-only"> active filters</span></span>}
        <ChevronDown size={15} aria-hidden="true" className={open ? 'rotate-180' : ''} />
      </button>
      <span className="text-sm font-medium tabular-nums text-slate-700">{count} {count === 1 ? 'match' : 'matches'}</span>
    </div>
    <div id="digest-filter-fields" className={`${open ? 'block' : 'hidden'} max-h-[calc(100dvh-9rem)] overflow-y-auto px-1 pb-3 lg:block lg:max-h-none lg:overflow-visible lg:pb-0`}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
        <label className="grid min-w-0 gap-1 text-sm font-semibold text-slate-950 sm:col-span-2 xl:col-span-1">
          Search Observations
          <span className="relative"><Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-slate-600" />
            <input type="search" value={filters.query} onChange={event => setFilters({ query: event.target.value }, true)} placeholder="Try ELT, fuel, or 91.185" className={`${fieldClass} pl-9 font-normal`} />
          </span>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold text-slate-950">
          Certificate or Rating
          <select value={filters.rating} onChange={event => setFilters({ rating: event.target.value as DigestFilters['rating'] })} className={`${fieldClass} font-normal`} aria-describedby="digest-rating-help">
            {ratingChoices.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold text-slate-950">
          Aircraft Class
          <select value={filters.aircraft} onChange={event => setFilters({ aircraft: event.target.value as DigestFilters['aircraft'] })} className={`${fieldClass} font-normal`} aria-describedby="digest-class-help">
            <option value="">Any Class</option>
            {aircraftClasses.map(([id, label]) => <option key={id} value={id}>{id} · {label}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold text-slate-950 lg:hidden">
          Topic
          <select value={filters.topic} onChange={event => setFilters({ topic: event.target.value as DigestFilters['topic'] })} className={`${fieldClass} font-normal`}>
            <option value="">All Topics</option>
            {categories.map(({ id, title, items }) => <option key={id} value={id}>{title} ({items.length})</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 space-y-1 text-sm leading-snug text-slate-700">
        <p id="digest-rating-help"><strong>All</strong> shows every observation. <strong>General</strong> shows broadly applicable topics, also included in each certificate or rating.</p>
        <p id="digest-class-help">Aircraft class filters include both class-specific and broadly applicable observations.</p>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 lg:hidden">
        {!!latestCount && <button type="button" aria-pressed={filters.latest} className={textLink} onClick={() => setFilters({ latest: !filters.latest, topic: '' })}>Latest Additions</button>}
        <button type="button" className={primaryLink} onClick={() => { setOpen(false); setFilters({}, false, true); }}>Show Results <ArrowDown size={16} aria-hidden="true" /></button>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-stone-200 lg:mt-3 lg:pt-1">
        <p className="py-2 text-sm text-slate-700 lg:hidden">{active ? 'Filters applied' : 'No filters applied'}</p>
        <p className="hidden py-2 text-sm font-semibold tabular-nums text-slate-950 lg:block">{count} matching {count === 1 ? 'observation' : 'observations'}</p>
        {active && <button type="button" className={textLink} onClick={clear}>Clear Filters</button>}
        {!!labels.length && <ul aria-label="Active filters" className="flex w-full flex-wrap gap-1.5 pb-2 lg:pb-0">{labels.map((label, index) => <li key={index} className="max-w-full break-words rounded bg-[#edeae0] px-2 py-1 text-sm text-slate-800">{label}</li>)}</ul>}
      </div>
    </div>
    <p role="status" className="sr-only">{count} matching {count === 1 ? 'observation' : 'observations'}{active ? '. Filters applied.' : '.'}</p>
  </section>;
}

function Observation({ item, linkTo, now, heading: Heading = 'h4' }: { item: DigestObservation; linkTo: (id: string) => To; now: number; heading?: 'h3' | 'h4' }) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  const shareUrl = new URL(digestTopic(item.id), SITE_URL).href;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('manual');
    }
  };
  return <article id={item.id} aria-labelledby={`${item.id}-heading`} className={`${anchorOffset} rounded-xl border border-stone-200 bg-white px-4 py-5 sm:px-6 sm:py-6`}>
    <div className="max-w-[72ch]">
      <Heading id={`${item.id}-heading`} tabIndex={-1} className={`font-display text-xl leading-snug text-slate-950 sm:text-2xl ${headingFocus}`}>{item.title}</Heading>
      <div className="mb-2 mt-2 flex flex-wrap items-center gap-2">
        {[...applicabilityLabels(item), ...(item.aircraft ?? [])].map(label => <span key={label} className="rounded bg-[#edeae0] px-2 py-1 text-xs font-semibold text-slate-800">{label}</span>)}
        {item.instructor && <span className="rounded bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-950">{instructorPerspective}</span>}
        {now > 0 && isNewObservation(item.added, now) && <span className="rounded bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-900">New</span>}
        {item.added && <time dateTime={item.added} className="text-sm text-slate-700">Added {dateFormat.format(new Date(item.added))}</time>}
        {item.updated && item.updated !== item.added && <time dateTime={item.updated} className="text-sm text-slate-700">Updated {dateFormat.format(new Date(item.updated))}</time>}
      </div>
      <dl className="space-y-4 text-base leading-relaxed text-slate-700">
        {[['Observation', item.notes.observation], ['Why It Matters', item.notes.why]].map(([label, content]) => content &&
          <div key={label}><dt className="mb-0.5 text-sm font-semibold text-slate-950">{label}</dt><dd>{content}</dd></div>)}
        <div>
          <dt className="mb-0.5 text-sm font-semibold text-slate-950">What to Focus On</dt>
          <dd className="space-y-2">
            <p>{item.notes.focus}</p>
            {!!item.notes.focusPoints?.length && <ul className="list-disc space-y-1 pl-6">{item.notes.focusPoints.map(point => <li key={point}>{point}</li>)}</ul>}
            {item.notes.focusDetails?.map(detail => <p key={detail}>{detail}</p>)}
          </dd>
        </div>
        <div className="border-t border-stone-200 pt-3">
          <dt className="text-sm font-semibold text-slate-950">FAA References</dt>
          <dd><ul className="flex flex-wrap gap-x-5">{item.notes.references.map(reference => <li key={reference.href} className="min-w-0 max-w-full"><a className={`${textLink} break-words py-2`} href={reference.href}>{reference.label}</a></li>)}</ul></dd>
        </div>
        {!!item.notes.background?.length && <div>
          <dt className="text-sm font-semibold text-slate-950">Examiner Perspective · Background Reading</dt>
          <dd><ul className="flex flex-wrap gap-x-5">{item.notes.background.map(source => <li key={source.name}>{source.href ? <a className={textLink} href={source.href}>{source.name}</a> : source.name}</li>)}</ul></dd>
        </div>}
        {!!item.related?.length && <div>
          <dt className="text-sm font-semibold text-slate-950">Related Observations</dt>
          <dd><ul className="flex flex-wrap gap-x-5">{item.related.map(id => {
            const related = observationById.get(id);
            return related && <li key={id}><Link to={linkTo(id)} preventScrollReset className={`${textLink} py-2`}>{related.title}</Link></li>;
          })}</ul></dd>
        </div>}
      </dl>
      <div className="mt-2 flex flex-wrap items-center gap-x-3">
        <button type="button" aria-label={`Copy Link to ${item.title}`} className={textLink} onClick={copyLink}><Link2 size={16} aria-hidden="true" />Copy Link</button>
        <span role="status" className="text-sm text-slate-700">{copyStatus === 'copied' ? 'Link copied.' : copyStatus === 'manual' ? 'Select and copy the link below.' : ''}</span>
        {copyStatus === 'manual' && <input aria-label={`Share link for ${item.title}`} readOnly value={shareUrl} onFocus={event => event.currentTarget.select()} className={fieldClass} />}
      </div>
    </div>
  </article>;
}

export function DebriefDigestPage() {
  const { hash, search, key } = useLocation();
  const navigate = useNavigate();
  const [now, setNow] = useState(0);
  useEffect(() => {
    // Dates are shown in UTC; refresh at the next UTC midnight so badges expire even on an open page.
    if (!now) { setNow(Date.now()); return; }
    const midnight = new Date(now).setUTCHours(24, 0, 0, 0);
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(1, midnight - Date.now()));
    return () => window.clearTimeout(timer);
  }, [now]);
  const fragment = hash.slice(1);
  const targetId = Object.prototype.hasOwnProperty.call(legacyTopics, fragment) ? legacyTopics[fragment] : fragment;
  const requested = readDigestFilters(search);
  const requestedResult = filterDigest(requested);
  const targetTopic = observationById.get(targetId)?.theme ?? requestedResult.categories.find(category => category.id === targetId)?.id;
  const targetFiltered = targetTopic && (
    (requested.latest && targetId === targetTopic) ||
    (requested.topic && targetTopic !== requested.topic) ||
    !requestedResult.categories.some(category => category.id === targetTopic && (targetId === targetTopic
      ? category.items.length > 0 : category.items.some(item => item.id === targetId)))
  );
  const filters = targetFiltered ? emptyFilters : requested;
  const result = targetFiltered ? filterDigest(filters) : requestedResult;
  const visible = result.categories.filter(category => category.items.length && (!filters.topic || category.id === filters.topic));
  const active = Boolean(digestFilterSearch(filters));
  const latestDate = filters.latest ? result.items[0]?.added : undefined;

  const setFilters: SetFilters = (patch, replace = false, jump = false) => {
    navigate({ search: digestFilterSearch({ ...filters, ...patch }), hash: jump ? '#digest-results' : '' }, { replace, preventScrollReset: true });
  };
  const clear = () => setFilters(emptyFilters);
  const linkTo = (id: string): To => ({
    search: visible.some(category => category.items.some(item => item.id === id)) ? digestFilterSearch(filters) : '',
    hash: `#${id}`,
  });

  useEffect(() => {
    if (!targetId) return;
    let frame = 0;
    let cancelled = false;
    const scrollToFragment = () => {
      void document.fonts.ready.then(() => {
        if (cancelled) return;
        frame = requestAnimationFrame(() => {
          const target = document.getElementById(targetId);
          if (!target) return;
          (target.matches('[tabindex]') ? target : target.querySelector<HTMLElement>('h3, h4'))?.focus({ preventScroll: true });
          target.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
      });
    };
    // Wait until the initial document has completed its native scroll restoration.
    if (document.readyState === 'complete') scrollToFragment();
    else window.addEventListener('load', scrollToFragment, { once: true });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('load', scrollToFragment);
    };
  }, [targetId, key]);

  const resultTitle = filters.topic ? result.categories.find(({ id }) => id === filters.topic)?.title
    : filters.latest ? 'Latest Additions' : 'All Topics';

  return <div className="min-h-screen bg-[#faf9f5]">
    <header className="border-b border-stone-200 bg-[#f6f4ee]">
      <div className={`${siteWidth} py-6 sm:py-8`}>
        <h1 className="font-display text-4xl leading-tight tracking-tight text-slate-950 sm:text-5xl">Debrief Digest</h1>
        <p className="mt-1 font-display text-xl leading-snug text-emerald-900 sm:text-2xl">Lessons from the Flight Deck</p>
        <p className="mt-3 max-w-[82ch] text-base leading-relaxed text-slate-700">The Debrief Digest is a growing collection of observations drawn from practical tests, flight instruction, and broader aviation experience. Its purpose is to highlight recurring challenges, encourage meaningful conversations between pilots and instructors, and promote continued development of knowledge, proficiency, judgment, and sound airmanship.</p>
        <p className="mt-2 max-w-[82ch] text-sm leading-relaxed text-slate-700">These resources are intended to supplement, not replace, applicable <Link to={referenceCategory('standards')} className={`font-semibold text-emerald-900 underline underline-offset-4 ${focusClass}`}>FAA standards</Link>, regulations, aircraft-specific procedures, or flight instruction.</p>
      </div>
    </header>
    <div className={`${siteWidth} grid gap-6 pb-10 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-7 lg:pt-6`}>
      <TopicNavigation categories={result.categories} filters={filters} setFilters={setFilters} allCount={filters.latest ? filterDigest({ ...filters, latest: false, topic: '' }).total : result.categories.reduce((sum, category) => sum + category.items.length, 0)} />
      <div className="min-w-0">
        <Filters categories={result.categories} filters={filters} setFilters={setFilters} count={result.total} clear={clear} active={active} />
        <h2 id="digest-results" tabIndex={-1} className={`${anchorOffset} mt-6 font-display text-2xl text-slate-950 sm:text-3xl ${headingFocus}`}>{resultTitle}</h2>
        {filters.latest && latestDate && <p className="mt-1 text-sm text-slate-700">Most recent dated additions · Latest published {dateFormat.format(new Date(latestDate))}</p>}
        {!result.total ? <div className="mt-4 rounded-xl border border-stone-200 bg-white p-5 text-slate-700">
          <p className="font-semibold text-slate-950">No observations match your filters.</p>
          <p className="mt-1 text-sm">Try a broader search term, choose another topic, or clear your filters to browse the full collection.</p>
          <button type="button" className={`mt-2 ${textLink}`} onClick={clear}>Clear Filters</button>
        </div> : filters.latest ? <div className="mt-5 space-y-3">
          {result.items.map(item => <Observation key={item.id} item={item} linkTo={linkTo} now={now} heading="h3" />)}
        </div> : <div className="mt-5 space-y-8">
          {visible.map(category => <section key={category.id} id={category.id} tabIndex={filters.topic ? -1 : undefined} aria-labelledby={`${category.id}-heading`} className={`${anchorOffset} relative space-y-3`}>
            {legacyAnchors.has(category.id) && <span id={legacyAnchors.get(category.id)} aria-hidden="true" className={`${anchorOffset} pointer-events-none absolute inset-x-0 top-0`} />}
            <h3 id={`${category.id}-heading`} tabIndex={filters.topic ? undefined : -1} className={filters.topic ? 'sr-only' : `font-display text-xl text-emerald-950 sm:text-2xl ${headingFocus}`}>{category.title}</h3>
            {category.items.map(item => <Observation key={item.id} item={item} linkTo={linkTo} now={now} />)}
          </section>)}
        </div>}
        <footer className="mt-8 border-t border-stone-200 pt-3">
          <nav aria-label="Related resources" className="flex flex-wrap gap-x-5">
            {[['Preparation Center', PREPARATION_CENTER], ...resourceNavigation.filter(([, path]) => path !== publicResources.digest), ['Schedule', publicResources.schedule]].map(([label, to]) => <Link key={to} to={to} className={textLink}>{label}</Link>)}
          </nav>
        </footer>
      </div>
    </div>
  </div>;
}
