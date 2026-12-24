import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { digestObservations, digestThemes, ratings } from './digest-observations';
import { PageHeading, readingWidth, textLink } from './site-ui';

const indexedThemes = digestThemes.map(([id, title]) => ({ id, title, observations: digestObservations
  .filter(item => item.theme === id)
  .map(item => ({ ...item, searchable: [
    title, item.title, ...item.ratings, item.id.replace(/-/g, ' '), item.notes.observation,
    item.notes.focus, ...item.notes.references.map(reference => reference.label), ...item.notes.sources.map(source => source.name),
  ].join(' ').toLowerCase() })) }));
const choices = ['All', ...ratings] as const;
const referenceLink = `${textLink} min-w-0 break-words py-2`;

export function DebriefDigestPage() {
  const [query, setQuery] = useState('');
  const [rating, setRating] = useState<(typeof choices)[number]>('All');
  const { hash } = useLocation();
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const results = indexedThemes.map(theme => ({ ...theme, observations: theme.observations.filter(item =>
    (rating === 'All' || item.ratings.some(label => label === rating || (rating !== 'General' && label === 'General'))) &&
    terms.every(term => item.searchable.includes(term)),
  ) })).filter(theme => theme.observations.length);
  const total = results.reduce((count, theme) => count + theme.observations.length, 0);

  useEffect(() => {
    const id = (window.location.hash || hash).slice(1);
    if (!id || (!digestObservations.some(item => item.id === id) && !digestThemes.some(([theme]) => theme === id))) return;
    const target = document.getElementById(id);
    if (target?.closest('[hidden]')) {
      setQuery('');
      setRating('All');
    }
    let frame = 0;
    let cancelled = false;
    const scrollToTopic = () => {
      // Lazy route content can mount before the browser finishes restoring scroll on a deep link.
      void document.fonts.ready.then(() => {
        if (!cancelled) frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
      });
    };
    if (document.readyState === 'complete') scrollToTopic();
    else window.addEventListener('load', scrollToTopic, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('load', scrollToTopic);
      cancelAnimationFrame(frame);
    };
  }, [hash]);

  return (
    <div className="min-h-screen bg-[#faf9f5]">
      <PageHeading eyebrow="Examiner’s notebook" title="Debrief Digest" description="An examiner's perspective on recurring checkride challenges." />
      <div className={`${readingWidth} py-7 sm:py-10`}>
        <p className="max-w-[68ch] text-base leading-relaxed text-slate-700">
          These anonymous observations and shared examiner insights are meant to supplement your preparation and start a conversation with your instructor. They don’t replace the current <Link to="/references" className="font-semibold text-emerald-800 underline underline-offset-4">Airman Certification Standards</Link>, establish new requirements, or provide a comprehensive study guide.
        </p>
        <div className="mt-6 space-y-4 border-y border-stone-200 py-4">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-900">Filter by rating</legend>
            <div className="flex flex-wrap gap-2">
              {choices.map(choice => <button type="button" key={choice} aria-pressed={rating === choice} onClick={() => setRating(choice)} className={`min-h-11 rounded-full border px-3.5 text-sm font-semibold ${rating === choice ? 'border-emerald-900 bg-emerald-900 text-white' : 'border-stone-300 bg-white text-slate-800 hover:bg-stone-100'}`}>{choice}</button>)}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <label className="block w-full max-w-xs text-sm font-semibold text-slate-900">Search observations
              <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try weather or landings" className="mt-1 block min-h-11 w-full rounded-md border border-stone-400 bg-white px-3 font-normal text-slate-900" />
            </label>
            <p role="status" className="self-center text-sm text-slate-700 sm:self-end sm:pb-3">{total} {total === 1 ? 'observation' : 'observations'}</p>
          </div>
        </div>
        {results.length > 0 ? (
          <nav aria-label="Jump to a Digest theme" className="mt-4">
            <p className="text-sm font-semibold text-slate-900">In this notebook</p>
            <div className="flex flex-wrap gap-x-5">{results.map(theme => <a key={theme.id} className={textLink} href={`#${theme.id}`}>{theme.title}</a>)}</div>
          </nav>
        ) : <div className="py-6 text-slate-700"><p>No observations match those filters.</p><button type="button" className={textLink} onClick={() => { setQuery(''); setRating('All'); }}>Clear filters</button></div>}
        <div className="space-y-9 pt-7 sm:space-y-12 sm:pt-9">
          {indexedThemes.map(theme => {
            const result = results.find(item => item.id === theme.id);
            return <section key={theme.id} id={theme.id} hidden={!result} aria-labelledby={`${theme.id}-heading`} className="scroll-mt-20">
              <h2 id={`${theme.id}-heading`} className="pb-3 font-display text-2xl leading-snug text-slate-950 sm:text-3xl">{theme.title}</h2>
              {theme.observations.map(item => {
                const age = Date.now() - Date.parse(item.added ?? '');
                return <article key={item.id} id={item.id} hidden={!result?.observations.includes(item)} aria-labelledby={`${item.id}-heading`} className="scroll-mt-20 border-t border-stone-200 py-5 sm:py-6">
                  <h3 id={`${item.id}-heading`} className="font-display text-lg leading-snug text-slate-950 sm:text-xl">{item.title}</h3>
                  <div className="mb-3 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                    {item.ratings.map(label => <span key={label} className="rounded bg-[#edeae0] px-2 py-0.5 text-xs font-semibold text-slate-800">{label === 'General' ? 'All ratings' : label}</span>)}
                    {item.added && age >= 0 && age < 90 * 86400000 && <span className="text-xs font-semibold text-emerald-800">Recently added · <time dateTime={item.added}>{new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(item.added))}</time></span>}
                  </div>
                  <dl className="space-y-3 text-base leading-relaxed text-slate-700">
                    <div><dt className="inline font-semibold text-slate-950">Observation:</dt> <dd className="inline">{item.notes.observation}</dd></div>
                    <div><dt className="inline font-semibold text-slate-950">What to focus on:</dt> <dd className="inline">{item.notes.focus}</dd></div>
                    <div>
                      <dt className="text-sm font-semibold text-slate-950">References</dt>
                      <dd><ul className="flex flex-wrap gap-x-4">{item.notes.references.map(reference => <li key={reference.href} className="min-w-0"><a className={referenceLink} href={reference.href}>{reference.label}</a></li>)}</ul></dd>
                    </div>
                    {item.notes.sources.length > 0 && <div className="text-sm">
                      <dt className="inline font-semibold text-slate-950">Shared examiner insight:</dt>{' '}
                      <dd className="inline">{item.notes.sources.map((source, index) => <span key={source.name}>
                        {index > 0 && '; '}{source.href ? <a className={referenceLink} href={source.href}>{source.name}</a> : <>{source.name} (source link pending)</>}
                      </span>)}</dd>
                    </div>}
                  </dl>
                </article>;
              })}
            </section>;
          })}
        </div>
        <footer className="mt-5 border-t border-stone-200 pt-5 text-sm leading-relaxed text-slate-700">
          <p>This page is updated with observations from recent practical tests. Always consult the current ACS, FAR/AIM, and relevant Advisory Circulars for complete guidance.</p>
          <nav aria-label="Related resources" className="mt-2 flex flex-wrap gap-x-5">
            {[['Preparation Guide', '/preparation'], ['FAQ', '/faq'], ['FAA References', '/references'], ['Schedule', '/schedule']].map(([label, to]) => <Link key={to} to={to} className={textLink}>{label}</Link>)}
          </nav>
        </footer>
      </div>
    </div>
  );
}
