import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ArrowDown, ArrowLeft, ChevronDown, Download, Printer, Share2 } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { certificates, downloadFile, emptyProgress, portable, readPortable, REVISION, storageKey, VERSION, type Progress, type Rating } from './preparation-progress';
import { makeGuidePdf, openPrint, prepareDocument, printModes, shareGuide, type PrintMode } from './preparation-print';
import { DateWorksheet, ExperienceAudit, Field, fieldClass, MaintenanceTools, MaintenanceWorksheet, StatusControl, useWorkspace, WorkspaceContext, worksheetGrid } from './preparation-worksheets';
import { guidePurpose, introduction, experienceRows, maintenanceRows, reviewInstructions, reviewMeaning } from './private-pilot-guide-content';
import { appliesTo, pathwayLabels, reviewId, slug, type Block, type GuideSection, type Pathway } from './preparation-guide-model';
import { primaryLink, secondaryLink, siteWidth, textLink } from './site-ui';
import { PrivatePilotQuickReview, quickCounts } from './private-pilot-review';
import { activeTags, isGuidance, itemApplies, itemPathwayNote, knowledgeTest, packingDescription, reviewKeys } from './private-pilot-applicability';
import { ApplicantPathwayControls, knowledgeTestMessage, pathwayEdition, pathwaySummary, PracticalTestFee, UNSURE_TRAINING_GUIDANCE } from './preparation-pathway-controls';
import { PreparationFeedback } from './preparation-feedback';
import { instrumentIntro, instrumentScope } from './instrument-guide-content';
import { instrumentEdition, instrumentExperiencePrefix, instrumentMaintenanceRows, instrumentPathway, InstrumentPathwayControls, InstrumentPracticalTestFee, instrumentQuickCounts, InstrumentQuickReview, instrumentReviewKeys, instrumentTags, omittedInstrumentMaintenanceRows } from './instrument-preparation';
import { commercialIntro, commercialScope } from './commercial-guide-content';
import { commercialEdition, commercialExperiencePrefix, commercialMaintenanceRows, commercialPathway, CommercialPathwayControls, CommercialPracticalTestFee, commercialQuickCounts, CommercialQuickReview, commercialReviewKeys, commercialTags } from './commercial-preparation';

export type Guide = { rating: Rating; title: string; short: string; acs: string; acsLabel: string; sections: GuideSection[] };
const privacy = 'Your preparation checklist is private. Information entered here is saved on your device and is not submitted to Ryan. This guide is intended for independent use by applicants and their flight instructors.';
const optional = 'Preparation aid only. Review progress does not establish eligibility, certify airworthiness, or predict a practical test outcome.';
const navClass = 'flex min-h-11 items-center gap-2 rounded px-2.5 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
const sectionAnchor = (guide: Guide, id: string) => `${guide.rating}-${id}`;
const pathwayNote = (only: Pathway[]) => `Applies to: ${only.map(tag => pathwayLabels[tag]).join('; ')}.`;

function GuideBlock({ block, section, privatePath, rating }: { block: Block; section: string; privatePath?: Progress; rating: Rating }) {
  const instrument = rating === 'instrument';
  const commercial = rating === 'commercial';
  switch (block.kind) {
    case 'checks': return <ul className={section === 'timeline' && !commercial ? 'list-disc space-y-1 pl-5' : 'pp-checks divide-y divide-stone-200'}>
      {block.items.map(([subject, description, displayLabel = subject, supporting]) => {
        const id = reviewId(section, subject);
        const show = !privatePath || itemApplies(id, privatePath);
        const printNote = privatePath && itemPathwayNote(id);
        const tailored = privatePath && section === 'packing' ? packingDescription(subject, description, privatePath) : description;
        const words = <><strong className="text-slate-950">{displayLabel}</strong>{description && (tailored === description ? <> — {description}</> :
          <><span data-print-not-all> — {tailored}</span><span data-print-all hidden> — {description}</span></>)}</>;
        return <li key={id} hidden={!show} data-inactive={!show ? '' : undefined} className="min-w-0">
          {!commercial && isGuidance(section, subject) ? <p className={section === 'timeline' ? undefined : 'py-2'}>{words}</p>
            : <StatusControl id={id} label={displayLabel}>{words}</StatusControl>}
          {printNote && <p data-print-all hidden>{printNote}</p>}
          {supporting && <div className="space-y-2 pb-3 pl-4 sm:pl-11">
            {supporting.map((part, index) => <GuideBlock key={index} block={part} section={section} rating={rating} privatePath={privatePath} />)}
          </div>}
          {id === 'packing.practical-test-fee' && (commercial ? <CommercialPracticalTestFee /> : instrument ? <InstrumentPracticalTestFee /> : privatePath && <PracticalTestFee />)}
        </li>;
      })}
    </ul>;
    case 'notes':
    case 'observations': {
      const items = <ul className="list-disc space-y-2 pl-5">{block.items.map(([subject, description]) =>
        <li key={subject}><strong className="text-slate-950">{subject}</strong> — {description}</li>)}</ul>;
      return block.kind === 'observations' ? <aside className="pp-callout space-y-2 rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 p-4">
        <p className="font-semibold text-emerald-950">Examiner’s Notes</p>
        <p>Common preparation issues—not additional FAA requirements.</p>{items}
      </aside> : items;
    }
    case 'callout': return <p className="pp-callout rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 p-4 text-emerald-950">{block.text}</p>;
    case 'callout-group': return <aside className="pp-callout space-y-2 rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 p-4 text-emerald-950">
      <p className="font-semibold">{block.title}</p>
      {block.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
    </aside>;
    case 'text': return <p>{block.text}</p>;
    case 'bullets': return <ul className="list-disc space-y-1 pl-6">{block.items.map(item => <li key={item}>{item}</li>)}</ul>;
    case 'links': return <ul className="flex flex-wrap gap-x-5">{block.links.map(([label, href]) => <li key={href} className="max-w-full">
      {href.startsWith('/') ? <Link to={href} className={textLink}>{label}</Link> : <a href={href} className={textLink}>{label}</a>}
    </li>)}</ul>;
    case 'fields': return <div className={`pp-entry ${worksheetGrid}`}>
      {block.labels.map(label => <Field key={label} id={`${section}.${slug(label)}`} label={label} type={label.toLowerCase().endsWith('date') ? 'date' : 'text'} />)}
    </div>;
    case 'experience': return <ExperienceAudit aircraft={block.aircraft} prefix={`experience.${block.aircraft}`} rows={experienceRows(block.aircraft)} />;
    case 'experience-rows': return <ExperienceAudit aircraft={commercial ? 'commercial-airplane' : 'instrument-airplane'} prefix={commercial ? commercialExperiencePrefix(block) : instrumentExperiencePrefix(block)} rows={block.rowRange ? block.rows.slice(...block.rowRange) : block.rows} startIndex={block.rowRange?.[0]}
      renderGuidance={block.rowGuidance ? index => block.rowGuidance?.[index]?.map((part, key) => <GuideBlock key={key} block={part} section={section} rating={rating} />) : undefined} />;
    case 'supplement': return <details data-print-expand={!block.optional ? '' : undefined} data-print-if-filled={block.optional ? '' : undefined}
      className="rounded-md border border-stone-300 px-3">
      <summary className="min-h-11 cursor-pointer rounded py-2.5 font-semibold focus-visible:outline-2 focus-visible:outline-emerald-800">{block.title}</summary>
      <div className="space-y-2 border-t border-stone-200 py-3">{block.blocks.map((part, index) => <GuideBlock key={index} block={part} section={section} privatePath={privatePath} rating={rating} />)}</div>
    </details>;
    case 'maintenance': return <MaintenanceWorksheet rows={commercial ? commercialMaintenanceRows : instrument ? instrumentMaintenanceRows : maintenanceRows} omit={instrument ? omittedInstrumentMaintenanceRows : undefined} />;
    case 'knowledge': {
      const show = !privatePath || knowledgeTest(privatePath) !== 'exempt';
      return <div hidden={!show} data-inactive={!show ? '' : undefined}><Field id="knowledge.codes" label="Missed ACS codes (optional)" note /></div>;
    }
    case 'flights':
    case 'reminders': return null;
  }
}

function SectionNotes({ section }: { section: GuideSection }) {
  const { data } = useWorkspace();
  const id = `${section.id}.notes`;
  const hasNotes = Boolean(data.fields[id]?.trim());
  return <details data-print-if-filled className="border-t border-stone-200">
    <summary data-print-exclude className="min-h-11 cursor-pointer py-2.5 font-semibold text-emerald-900 focus-visible:outline-2 focus-visible:outline-emerald-800">{hasNotes ? 'View or edit notes' : 'Add notes'}</summary>
    <Field id={id} label="Private section notes" note />
  </details>;
}

function OptionalTools({ sections, tags, data }: { sections: GuideSection[]; tags: ReadonlySet<Pathway>; data: Progress }) {
  return <details data-print-if-filled className="rounded-lg border border-stone-300 bg-white px-4">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold text-slate-950 focus-visible:outline-2 focus-visible:outline-emerald-800">Optional Preparation Tools</summary>
    <div className="space-y-4 border-t border-stone-200 py-4">
      <p>Use these tools if they help. None are needed to review or check off items.</p>
      {sections.flatMap(section => section.groups.flatMap(group => group.blocks.flatMap(block => {
        if (block.kind !== 'reminders') return [];
        const show = appliesTo(section.only, tags) && appliesTo(group.only, tags) &&
          (block.topic !== 'eligibility' || knowledgeTest(data) !== 'exempt');
        return [<div key={block.topic} data-inactive={!show ? '' : undefined} hidden={!show} data-print-if-filled><DateWorksheet topic={block.topic} /></div>];
      })))}
      <div data-print-if-filled><MaintenanceTools rows={maintenanceRows} /></div>
    </div>
  </details>;
}

function initialState(rating: Rating) {
  try {
    const raw = localStorage.getItem(storageKey(rating));
    const progress = raw && readPortable(raw, rating);
    return { progress: progress || emptyProgress(), message: progress ? 'Previous preparation restored' :
      raw ? 'Saved progress could not be read. It will not be replaced until you make a change.' : 'Progress is saved on this device when you make a change' };
  } catch {
    return { progress: emptyProgress(), message: 'Unable to save locally' };
  }
}

export function PreparationWorkspace({ guide }: { guide: Guide }) {
  const [initial] = useState(() => initialState(guide.rating));
  const [data, setData] = useState(initial.progress);
  const [save, setSave] = useState(initial.message);
  const [message, setMessage] = useState('');
  const [mode, setMode] = useState<PrintMode>('blank');
  const [completeEdition, setCompleteEdition] = useState<'blank' | 'completed'>('blank');
  const [view, setView] = useState<'complete' | 'quick'>('complete');
  const [active, setActive] = useState('');
  const source = useRef<HTMLDivElement>(null);
  const quickSource = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const lastSaved = useRef(data);
  const location = useLocation();
  const isPrivate = guide.rating === 'private-pilot';
  const isInstrument = guide.rating === 'instrument';
  const isCommercial = guide.rating === 'commercial';
  const fullGuide = isPrivate || isInstrument || isCommercial;
  const inQuickReview = fullGuide && view === 'quick';
  const tags = isCommercial ? commercialTags(data) : isInstrument ? instrumentTags(data) : activeTags(data);
  const sections = guide.sections.filter(section => appliesTo(section.only, tags) && section.groups.some(group => appliesTo(group.only, tags)));
  const visibleReviewIds = new Set<string>();
  const counts = sections.map(section => {
    const items = isCommercial ? commercialReviewKeys(section, tags) : isInstrument ? instrumentReviewKeys(section, tags) : reviewKeys(section, tags, data);
    items.forEach(id => visibleReviewIds.add(id));
    return { id: section.id, remaining: items.filter(id => data.statuses[id] !== 'reviewed').length, items: items.length };
  });
  const quickCount = inQuickReview ? (isCommercial ? commercialQuickCounts : isInstrument ? instrumentQuickCounts : quickCounts)(data, visibleReviewIds) : undefined;
  const tracked = counts.filter(count => count.items);
  const allItems = counts.reduce((n, count) => n + count.items, 0);
  const remaining = counts.reduce((n, count) => n + count.remaining, 0);
  const percent = quickCount ? Math.round(100 * quickCount.reviewed / quickCount.total) : allItems ? Math.round(100 * (allItems - remaining) / allItems) : 0;
  const reviewed = tracked.filter(count => !count.remaining).length;
  const next = counts.find(count => count.remaining);
  const current = sections.find(section => section.id === active)?.id ?? sections[0]?.id;
  const inactiveAnchor = guide.sections.find(section => sectionAnchor(guide, section.id) === location.hash.slice(1) && !sections.includes(section));
  const displayCertificate = isPrivate ? certificates[data.certificate] : guide.short;
  const edition = isCommercial ? commercialEdition(data) : isInstrument ? instrumentEdition(data) : pathwayEdition(data, displayCertificate, isPrivate);
  const editionLabel = (kind: PrintMode) => kind === 'quick' && !isPrivate ? `${guide.short} Quick Review` : printModes[kind];
  const intro = isCommercial ? commercialIntro : instrumentIntro;
  const scope = isCommercial ? commercialScope : instrumentScope;

  useEffect(() => {
    if (data === lastSaved.current) return;
    lastSaved.current = data;
    try {
      localStorage.setItem(storageKey(guide.rating), JSON.stringify(portable(guide.rating, data)));
      setSave('Progress saved on this device');
    } catch {
      setSave('Unable to save locally. Export progress to keep a backup.');
    }
  }, [data, guide.rating]);

  const visible = sections.map(section => section.id).join('|');
  useEffect(() => {
    const update = () => {
      if (!source.current || inQuickReview) return;
      const start = source.current.querySelector<HTMLElement>('[data-section]:not([hidden])');
      if (!start || start.getBoundingClientRect().top > window.innerHeight) return;
      const all = [...source.current.querySelectorAll<HTMLElement>('[data-section]:not([hidden])')];
      const item = [...all].reverse().find(node => node.getBoundingClientRect().top <= 150) ?? all[0];
      if (item) setActive(item.dataset.section ?? '');
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [visible, inQuickReview]);

  useEffect(() => {
    const requested = location.hash.slice(1);
    const id = guide.rating === 'private-pilot' && requested === 'private-pilot-readiness' ? 'private-pilot-observations'
      : guide.rating === 'instrument' && requested === 'instrument-readiness' ? 'instrument-references'
        : guide.rating === 'instrument' && requested === 'instrument-final-review' ? 'instrument-packing'
          : guide.rating === 'commercial' && requested === 'commercial-readiness' ? 'commercial-references'
            : guide.rating === 'commercial' && requested === 'commercial-final-review' ? 'commercial-packing' : requested;
    const section = guide.sections.find(item => sectionAnchor(guide, item.id) === id);
    if (!section) return;
    setActive(section.id);
    setData(previous => previous.collapsed[section.id] ? { ...previous, collapsed: { ...previous.collapsed, [section.id]: false } } : previous);
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(frame);
  }, [location.hash, guide]);

  function jump(section: string) {
    setActive(section);
    setData(previous => ({ ...previous, collapsed: { ...previous.collapsed, [section]: false } }));
    const id = sectionAnchor(guide, section);
    window.history.replaceState(window.history.state, '', `#${id}`);
    requestAnimationFrame(() => {
      const target = document.getElementById(id);
      target?.scrollIntoView({ block: 'start' });
      target?.querySelector('button')?.focus({ preventScroll: true });
    });
  }
  function foldAll(collapsed: boolean) {
    setData(previous => ({ ...previous, collapsed: { ...previous.collapsed, ...Object.fromEntries(sections.map(section => [section.id, collapsed])) } }));
  }
  function reset() {
    if (!window.confirm('Reset this guide’s local preparation? Export a backup first if you want to keep your entries.')) return;
    const blank = emptyProgress();
    try {
      localStorage.removeItem(storageKey(guide.rating));
      lastSaved.current = blank;
      setSave('Checklist reset on this device');
    } catch {
      setSave('Unable to clear local storage');
    }
    setData(blank);
    setMessage('');
  }
  function filename(ext: 'json' | 'pdf') {
    return `DPERyan-${guide.short.replace(/\s+/g, '-')}-Preparation-${new Date().toISOString().slice(0, 10)}.${ext}`;
  }
  function exportProgress() {
    downloadFile(new Blob([JSON.stringify(portable(guide.rating, data), null, 2)], { type: 'application/json' }), filename('json'));
    setMessage('Progress backup downloaded. It may contain your notes; share it only with people you choose.');
  }
  async function importProgress(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const selected = input.files?.[0];
    input.value = '';
    if (!selected) return;
    try {
      const restored = selected.size <= 1_000_000 && readPortable(await selected.text(), guide.rating);
      if (!restored) { setMessage('This file is not a valid backup for this rating and checklist version. Existing progress was kept.'); return; }
      if (JSON.stringify(data) !== JSON.stringify(emptyProgress()) && !window.confirm('Replace the current preparation progress for this rating with this backup?')) {
        setMessage('Import canceled. Existing progress was kept.');
        return;
      }
      setData(restored);
      setMessage('Preparation backup imported.');
    } catch {
      setMessage('Unable to read that file. Existing progress was kept.');
    }
  }
  function getDocument(kind: PrintMode) {
    const documentSource = kind === 'quick' ? quickSource.current : source.current;
    if (!documentSource) throw Error('Guide is not ready');
    return prepareDocument(documentSource, kind, edition, editionLabel(kind));
  }
  function print(kind: PrintMode) {
    try { openPrint(getDocument(kind), `${guide.short} — ${editionLabel(kind)}`); setMessage(''); }
    catch { setMessage('Unable to open the print dialog. Use Download PDF under More Options instead.'); }
  }
  function pdf(kind: PrintMode) {
    try { const result = makeGuidePdf(getDocument(kind), filename('pdf')); downloadFile(result, result.name); setMessage('PDF downloaded.'); }
    catch { setMessage('Unable to generate the PDF. Use Print / Save as PDF instead.'); }
  }
  async function share() {
    try { setMessage(await shareGuide(makeGuidePdf(getDocument(inQuickReview ? 'quick' : 'completed'), filename('pdf')))); }
    catch { setMessage('Unable to share. Select the completed guide and use Download PDF to share it manually.'); }
  }

  return <WorkspaceContext.Provider value={{ data, setData }}>
    <div className="min-h-screen bg-[#faf9f5] text-slate-800">
      <header className="border-b border-slate-700 bg-[#0f2034] text-white">
        <div className={`${siteWidth} py-5 sm:py-8`}>
          <Link to="/preparation" className="inline-flex min-h-11 items-center gap-2 font-semibold text-emerald-200 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200"><ArrowLeft size={17} aria-hidden="true" /> Preparation Center</Link>
          <p className="mt-3 text-sm font-semibold tracking-widest text-emerald-200">APPLICANT WORKSPACE</p>
          <h1 className="mt-2 max-w-4xl font-display text-3xl leading-tight sm:text-5xl">{guide.title}</h1>
          <p className="mt-3 max-w-2xl text-base text-slate-200">{isPrivate ? guidePurpose : intro}</p>
        </div>
      </header>
      <div data-workspace={guide.rating} className={`${siteWidth} space-y-5 py-6 sm:py-8`}>
        <section aria-labelledby="prep-dashboard" className="rounded-lg border border-stone-300 bg-white p-4 sm:p-6">
          <div className="grid gap-4 md:grid-cols-[1fr_minmax(13rem,.42fr)]">
            <div>
              <h2 id="prep-dashboard" className="font-display text-2xl text-slate-950">Your preparation</h2>
              {isPrivate && <p className="mt-2 text-sm leading-relaxed">{privacy}</p>}
              {isPrivate && <p className="mt-2 text-sm leading-relaxed">{reviewInstructions}</p>}
            </div>
            <div aria-live="polite" className="rounded-md bg-emerald-50 px-4 py-3 text-emerald-950">
              <div className="flex items-baseline justify-between gap-3"><label htmlFor="prep-progress" className="font-semibold">{inQuickReview ? 'Quick Review progress' : 'Review progress'}</label><span className="font-display text-2xl">{percent}%</span></div>
              <progress id="prep-progress" value={percent} max={100} className="my-1 h-3 w-full accent-emerald-800" />
              <p className="text-sm">{quickCount ? `${quickCount.reviewed} of ${quickCount.total}` : `${allItems - remaining} of ${allItems}`} checklist items reviewed</p>
              {!inQuickReview && <p className="text-sm">{reviewed} sections reviewed · {tracked.length - reviewed} remaining</p>}
            </div>
          </div>
          {isCommercial ? <CommercialPathwayControls /> : isInstrument ? <InstrumentPathwayControls /> : <ApplicantPathwayControls privatePilot={isPrivate} certificateLabel={displayCertificate} />}
          {isPrivate && (data.training === 'unsure' || (data.training === 'part141' && ['class', 'category'].includes(data.certificate))) && <p className="mt-3 rounded-md border border-emerald-800 bg-emerald-50 p-3 text-sm">
            {data.training === 'unsure' ? UNSURE_TRAINING_GUIDANCE : 'Confirm that your approved Part 141 curriculum and graduation certificate cover the additional rating sought. The applicable § 61.63 and Part 141 information is shown for review; selecting both does not establish eligibility.'}
          </p>}
          {inactiveAnchor && <p className="mt-3 rounded-md bg-emerald-50 p-3 text-sm"><strong>{inactiveAnchor.title}</strong> is not displayed for your current selections. If you followed a shared section link, check the certificate and pathway selections above.</p>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-3">
            <p role="status" className="text-sm font-semibold text-emerald-900">{save}</p>
            {next && !inQuickReview && <button type="button" className={primaryLink} onClick={() => jump(next.id)}>Resume incomplete section <ArrowDown size={16} aria-hidden="true" /></button>}
          </div>
          <p className="mt-2 text-sm">{isPrivate ? reviewMeaning : scope}</p>
        </section>
        {fullGuide && <section aria-label="Guide view and printing" className="space-y-3 rounded-lg border border-stone-300 bg-white p-4 sm:px-6">
          <div role="group" aria-label="Guide view" className="flex flex-wrap gap-2">
            {(['complete', 'quick'] as const).map(value => <button key={value} type="button" aria-pressed={view === value}
              className={view === value ? primaryLink : secondaryLink} onClick={() => setView(value)}>{value === 'complete' ? 'Complete Guide' : 'Quick Review'}</button>)}
          </div>
          <div className="flex flex-wrap items-end gap-2 border-t border-stone-200 pt-3">
            <label className="block text-sm font-semibold">Complete guide edition
              <select className={fieldClass} value={completeEdition} onChange={e => setCompleteEdition(e.target.value as 'blank' | 'completed')}>
                <option value="blank">Blank checklist</option><option value="completed">With my progress and entries</option>
              </select>
            </label>
            <button type="button" className={secondaryLink} onClick={() => print(completeEdition)}><Printer size={16} aria-hidden="true" /> Print Complete Guide</button>
            <button type="button" className={secondaryLink} onClick={() => print('day')}><Printer size={16} aria-hidden="true" /> Day-of-Test Checklist</button>
            {inQuickReview && <button type="button" className={secondaryLink} onClick={() => pdf('quick')}><Download size={16} aria-hidden="true" /> Quick Review PDF</button>}
          </div>
        </section>}
        <details className="rounded-lg border border-stone-300 bg-white px-4 sm:px-6">
          <summary className="min-h-11 cursor-pointer rounded py-3 font-semibold text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">{fullGuide ? 'More Options · Manage Progress' : 'Print, share, or manage progress'}</summary>
          <div className="space-y-3 border-t border-stone-200 py-4">
            <label className="block max-w-md text-sm font-semibold">Document edition
              <select className={fieldClass} value={mode} onChange={e => setMode(e.target.value as PrintMode)}>
                {(Object.keys(printModes) as PrintMode[]).filter(key => fullGuide || key === 'blank' || key === 'completed').map(key => <option key={key} value={key}>{editionLabel(key)}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              {!fullGuide && <button type="button" className={primaryLink} onClick={() => print(mode)}><Printer size={16} aria-hidden="true" /> Print / Save as PDF</button>}
              <button type="button" className={secondaryLink} onClick={() => pdf(mode)}><Download size={16} aria-hidden="true" /> Download PDF</button>
              <button type="button" className={secondaryLink} onClick={share}><Share2 size={16} aria-hidden="true" /> Share Checklist</button>
              {fullGuide && <button type="button" className={secondaryLink} onClick={() => print('all')}><Printer size={16} aria-hidden="true" /> Print All Certification Pathways</button>}
            </div>
            <p className="text-sm">For the full worksheet layout, choose Save as PDF in your browser’s print dialog. Share Checklist uses {inQuickReview ? 'your current Quick Review' : 'your completed guide'}. If your device cannot share a PDF directly, it downloads the file for you to attach yourself.</p>
            <div className="flex flex-wrap gap-2 border-t border-stone-200 pt-3">
              <button type="button" className={secondaryLink} onClick={exportProgress}>Export Progress</button>
              <button type="button" className={secondaryLink} onClick={() => file.current?.click()}>Import Progress</button>
              <button type="button" className={secondaryLink} onClick={reset}>Reset Checklist</button>
              <input ref={file} type="file" accept=".json,application/json" hidden onChange={importProgress} />
            </div>
            <p className="text-sm">Your progress is stored locally within this browser. It does not automatically synchronize across devices and may be lost if you clear your browser data. Use Export Progress to create a portable backup.</p>
            <p className="text-sm">You can email the JSON file to yourself or transfer it to another device, then import it under the same rating. It may contain your worksheet entries and private notes; handle it accordingly. Checklist version {VERSION}.</p>
          </div>
        </details>
        {message && <p role="status" className="rounded-md bg-[#f1f3ed] p-3 text-sm font-semibold">{message}</p>}
        {isPrivate && <div hidden={!inQuickReview}><PrivatePilotQuickReview ref={quickSource} data={data} visibleIds={visibleReviewIds} acs={guide.acs} acsLabel={guide.acsLabel} /></div>}
        {isInstrument && <div hidden={!inQuickReview}><InstrumentQuickReview ref={quickSource} visibleIds={visibleReviewIds} acs={guide.acs} /></div>}
        {isCommercial && <div hidden={!inQuickReview}><CommercialQuickReview ref={quickSource} visibleIds={visibleReviewIds} acs={guide.acs} /></div>}
        <div hidden={inQuickReview} className={inQuickReview ? 'hidden' : 'grid items-start gap-5 lg:grid-cols-[minmax(10rem,.27fr)_minmax(0,1fr)] lg:gap-7'}>
          <aside className="min-w-0 lg:sticky lg:top-20">
            <div className="rounded-lg border border-stone-300 bg-white p-3">
              <p className="px-1 font-semibold text-slate-950">Section navigation</p>
              <label className="block text-sm lg:hidden">
                <span className="sr-only">Jump to a section</span>
                <select className={fieldClass} value={current} onChange={e => jump(e.target.value)}>
                  {sections.map((section, index) => <option key={section.id} value={section.id}>{index + 1}. {section.short}</option>)}
                </select>
              </label>
              <nav aria-label="Guide sections" className="mt-2 hidden max-h-[min(61vh,37rem)] overflow-y-auto lg:block">
                <ol className="space-y-0.5">{sections.map((section, index) => <li key={section.id}>
                  <a href={`#${sectionAnchor(guide, section.id)}`} onClick={e => { e.preventDefault(); jump(section.id); }}
                    aria-current={current === section.id ? 'location' : undefined}
                    className={`${navClass} ${current === section.id ? 'border-l-2 border-emerald-700 bg-emerald-50 text-emerald-950' : 'text-slate-700 hover:bg-stone-100'}`}>
                    <span className="shrink-0 tabular-nums">{String(index + 1).padStart(2, '0')}</span><span>{section.short}</span>
                  </a>
                </li>)}</ol>
              </nav>
            </div>
          </aside>
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap gap-2">
              <button type="button" className={secondaryLink} onClick={() => foldAll(false)}>Expand All</button>
              <button type="button" className={secondaryLink} onClick={() => foldAll(true)}>Collapse All</button>
            </div>
            <div ref={source} className="space-y-3 text-sm leading-relaxed">
              <header data-print-only hidden>
                <h1>{guide.title}</h1>
                <p>Ryan Gauthier | FAA Designated Pilot Examiner | DPERyan.com</p>
                <p data-print-edition />
                {isPrivate && data.certificate === 'category' && <p data-print-not-all>Additional category: {knowledgeTestMessage[knowledgeTest(data)]}</p>}
                {isPrivate && data.training === 'unsure' && <p data-print-not-all>{UNSURE_TRAINING_GUIDANCE}</p>}
                <p>Applicable ACS: <a href={guide.acs}>{guide.acsLabel}</a></p>
                {isPrivate && <p>{optional}</p>}
                {isPrivate && <><p>{reviewInstructions}</p><p>{reviewMeaning}</p></>}
                {!isPrivate && <p>{scope}</p>}
                <p data-long-intro>{isPrivate ? privacy : intro}</p>
              </header>
              {isPrivate && <><details data-print-exclude className="rounded-lg border border-stone-300 bg-white px-4">
                <summary className="min-h-11 cursor-pointer rounded py-3 font-semibold focus-visible:outline-2 focus-visible:outline-emerald-800">How to use this guide</summary>
                <div className="space-y-2 pb-4">{introduction.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
              </details><div data-print-only data-long-intro hidden>{introduction.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div></>}
              {guide.sections.map(section => {
                const inView = sections.includes(section);
                const index = sections.findIndex(item => item.id === section.id);
                const id = sectionAnchor(guide, section.id);
                const collapsed = Boolean(data.collapsed[section.id]);
                const count = counts.find(item => item.id === section.id);
                return <section key={section.id} id={id} data-section={section.id} data-inactive={!inView ? '' : undefined} hidden={!inView}
                  aria-labelledby={`${id}-title`} className="scroll-mt-24 rounded-lg border border-stone-300 bg-white">
                  <h2 id={`${id}-title`} className="font-display text-xl leading-snug text-slate-950 sm:text-2xl">
                    <button data-print-exclude type="button" aria-expanded={!collapsed} aria-controls={`${id}-body`}
                      onClick={() => { setActive(section.id); setData(previous => ({ ...previous, collapsed: { ...previous.collapsed, [section.id]: !collapsed } })); }}
                      className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 sm:px-5">
                      <span>{index + 1}. {section.title}{count && count.items > 0 && <span className="mt-1 block font-sans text-sm font-medium text-emerald-900">{count.remaining ? `${count.items - count.remaining} / ${count.items} reviewed` : 'Section reviewed'}</span>}</span>
                      <ChevronDown size={19} aria-hidden="true" className={`shrink-0 ${collapsed ? '' : 'rotate-180'}`} />
                    </button>
                    <span data-print-only hidden><span data-section-number />{section.title}</span>
                  </h2>
                  <div id={`${id}-body`} data-folded hidden={collapsed} className="space-y-4 border-t border-stone-200 px-4 py-3 sm:px-5">
                    {section.only && <p data-print-all hidden>{pathwayNote(section.only)}</p>}
                    {section.groups.map((group, i) => {
                      const show = appliesTo(group.only, tags);
                      const blocks = group.blocks.filter(block => block.kind !== 'flights' && block.kind !== 'reminders');
                      if (!blocks.length) return null;
                      return <div key={group.title ?? i} data-inactive={!show ? '' : undefined} hidden={!show} className="space-y-3">
                        {group.title && <h3 className="text-base font-semibold text-slate-950">{group.title}</h3>}
                        {group.only && <p data-print-all hidden>{pathwayNote(group.only)}</p>}
                        {blocks.map((block, b) => <GuideBlock key={b} block={block} section={section.id} privatePath={isPrivate ? data : undefined} rating={guide.rating} />)}
                      </div>;
                    })}
                    <SectionNotes section={section} />
                  </div>
                </section>;
              })}
              {isPrivate && <OptionalTools sections={guide.sections} tags={tags} data={data} />}
            </div>
            <p className="mt-4 text-sm">Guide revision: {REVISION}. <Link to="/preparation#meeting-location" className={textLink}>Shared arrival information</Link></p>
          </div>
        </div>
        <PreparationFeedback key={guide.rating} guideTitle={guide.title} revision={REVISION}
          pathway={isCommercial ? commercialPathway(data) : isInstrument ? instrumentPathway(data) : pathwaySummary(data, displayCertificate, isPrivate)} />
      </div>
    </div>
  </WorkspaceContext.Provider>;
}
