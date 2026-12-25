import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import { ArrowDown, ArrowLeft, ChevronDown, Download, Printer, Share2 } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { certificates, downloadFile, emptyProgress, portable, readPortable, REVISION, storageKey, VERSION, type Progress, type Rating } from './preparation-progress';
import { makeGuidePdf, openPrint, prepareDocument, printModes, shareGuide, type PrintMode } from './preparation-print';
import { DateWorksheet, ExperienceAudit, Field, fieldClass, MaintenanceTools, MaintenanceWorksheet, StatusControl, useWorkspace, WorkspaceContext, worksheetGrid } from './preparation-worksheets';
import { introduction, experienceRows, maintenanceRows, reviewInstructions, reviewMeaning } from './private-pilot-guide-content';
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
import { Callout, focusOutline, GuideDisclosure, guidePanel, SectionCountMark } from './preparation-ui';
import { ChatBox } from './chat-box';

export type Guide = { rating: Rating; title: string; short: string; acs: string; acsLabel: string; sections: GuideSection[] };
const privacy = 'Review each applicable requirement independently or with your instructor. Your progress is saved privately on this device and is not submitted to Ryan. If you have questions regarding your preparation or eligibility, you are welcome to reach out in advance.';
const introDescription = 'Use this interactive guide to verify your eligibility, documentation, aircraft records, and planning materials before your practical test.';
const optional = 'Preparation aid only. Review progress does not establish eligibility, certify airworthiness, or predict a practical test outcome.';
const navClass = `grid min-h-11 grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-1.5 rounded px-2 py-1.5 text-sm font-medium ${focusOutline}`;
const sectionAnchor = (guide: Guide, id: string) => `${guide.rating}-${id}`;
const pathwayNote = (only: Pathway[]) => `Applies to: ${only.map(tag => pathwayLabels[tag]).join('; ')}.`;
const standardSections: Record<string, readonly [title: string, short: string]> = {
  timeline: ['Preparation Timeline & Logistics', 'Timeline & logistics'],
  eligibility: ['Applicant Documentation & Eligibility', 'Documentation & eligibility'],
  experience: ['Aeronautical Experience', 'Aeronautical experience'],
  endorsements: ['Instructor Endorsements', 'Instructor endorsements'],
  airworthiness: ['Aircraft Airworthiness & Maintenance', 'Airworthiness & maintenance'],
  equipment: ['Aircraft & Equipment Suitability', 'Aircraft & equipment'],
  planning: ['Scenario & Flight Planning', 'Scenario & flight planning'],
  packing: ['Day-of-Test Packing Checklist', 'Day-of-test packing'],
  references: ['FAA Resources & Debrief Digest', 'FAA resources & Debrief Digest'],
};
const sectionLabels = (section: GuideSection) => standardSections[section.id] ?? [section.title, section.short];
const privateExperienceGroups = [
  ['Total Flight Experience', [0]], ['Required Flight Training (Dual Received)', [1, 3, 4, 5, 6, 7, 8, 9]], ['Required Solo Experience', [2, 10, 11, 12, 13, 14, 15]],
] as const;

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
          {supporting && <div className="space-y-2 pb-3 pl-11">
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
      return block.kind === 'observations' ? <Callout>
        <p className="font-semibold">Examiner’s Notes</p>
        <p>Common preparation issues—not additional FAA requirements.</p>{items}
      </Callout> : items;
    }
    case 'callout': return <Callout important={block.important}><p>{block.text}</p></Callout>;
    case 'callout-group': return <Callout important>
      <p className="font-semibold">{block.title}</p>
      {block.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
    </Callout>;
    case 'text': return <p>{block.text}</p>;
    case 'bullets': return <ul className="list-disc space-y-1 pl-6">{block.items.map(item => <li key={item}>{item}</li>)}</ul>;
    case 'links': return <ul className="flex flex-wrap gap-x-5">{block.links.map(([label, href]) => <li key={href} className="max-w-full">
      {href.startsWith('/') ? <Link to={href} className={textLink}>{label}</Link> : <a href={href} className={textLink}>{label}</a>}
    </li>)}</ul>;
    case 'fields': return <div className={`pp-entry ${worksheetGrid}`}>
      {block.labels.map(label => <Field key={label} id={`${section}.${slug(label)}`} label={label} type={label.toLowerCase().endsWith('date') ? 'date' : 'text'} />)}
    </div>;
    case 'experience': {
      const rows = experienceRows(block.aircraft);
      return <div className="space-y-5">{privateExperienceGroups.map(([title, indices]) => <div key={title} className="space-y-2">
        <h4 className="font-semibold text-slate-950">{title}</h4>
        <ExperienceAudit aircraft={block.aircraft} prefix={`experience.${block.aircraft}`} rows={indices.map(index => rows[index])} rowIndices={indices} />
      </div>)}</div>;
    }
    case 'experience-rows': return <ExperienceAudit aircraft={commercial ? 'commercial-airplane' : 'instrument-airplane'} prefix={commercial ? commercialExperiencePrefix(block) : instrumentExperiencePrefix(block)} rows={block.rowRange ? block.rows.slice(...block.rowRange) : block.rows} startIndex={block.rowRange?.[0]}
      renderGuidance={block.rowGuidance ? index => block.rowGuidance?.[index]?.map((part, key) => <GuideBlock key={key} block={part} section={section} rating={rating} />) : undefined} />;
    case 'supplement': return <GuideDisclosure title={block.title} print={block.optional ? 'filled' : 'expanded'} endorsement={block.endorsement}>
      {block.blocks.map((part, index) => <GuideBlock key={index} block={part} section={section} privatePath={privatePath} rating={rating} />)}
    </GuideDisclosure>;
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
  const [jumpTarget, setJumpTarget] = useState<{ section: string; focusHeading: boolean } | null>(null);
  const source = useRef<HTMLDivElement>(null);
  const quickSource = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const lastSaved = useRef(data);
  const location = useLocation();
  const isPrivate = guide.rating === 'private-pilot';
  const isInstrument = guide.rating === 'instrument';
  const isCommercial = guide.rating === 'commercial';
  const inQuickReview = view === 'quick';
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
  const percent = allItems ? Math.round(100 * (allItems - remaining) / allItems) : 0;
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
      const offset = window.matchMedia('(min-width: 1280px)').matches ? 90 : 135;
      const item = [...all].reverse().find(node => node.getBoundingClientRect().top <= offset) ?? all[0];
      if (item) setActive(item.dataset.section ?? '');
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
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

  useLayoutEffect(() => {
    if (!jumpTarget) return;
    const target = document.getElementById(sectionAnchor(guide, jumpTarget.section));
    target?.scrollIntoView({ block: 'start' });
    if (jumpTarget.focusHeading) target?.querySelector('button')?.focus({ preventScroll: true });
  }, [guide, jumpTarget]);

  function jump(section: string, focusHeading = true) {
    setView('complete');
    setActive(section);
    setData(previous => ({ ...previous, collapsed: { ...previous.collapsed, [section]: false } }));
    const id = sectionAnchor(guide, section);
    window.history.replaceState(window.history.state, '', `#${id}`);
    setJumpTarget({ section, focusHeading });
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
    try { openPrint(getDocument(kind), `${guide.title} — ${editionLabel(kind)}`); setMessage(''); }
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
        <div className={`${siteWidth} pb-5 pt-1 sm:pb-7 sm:pt-2`}>
          <Link to="/preparation" className="inline-flex min-h-11 items-center gap-2 font-semibold text-emerald-200 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200"><ArrowLeft size={17} aria-hidden="true" /> Preparation Center</Link>
          <h1 className="max-w-5xl font-display text-3xl leading-tight sm:text-4xl xl:text-5xl">{guide.title}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-200 sm:text-base">{introDescription}</p>
        </div>
      </header>
      <div data-workspace={guide.rating} className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4 sm:px-8 sm:py-6">
        <section aria-labelledby="prep-dashboard" className={`${guidePanel} p-3 sm:p-5`}>
          <div className="grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_minmax(15rem,.62fr)] md:gap-6">
            <div>
              <h2 id="prep-dashboard" className="font-display text-2xl text-slate-950">Your Preparation</h2>
              <p className="mt-1 max-w-prose text-sm leading-relaxed">{privacy}</p>
            </div>
            <div aria-live="polite" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-950">
              <div className="flex items-baseline justify-between gap-2"><span id="prep-progress-label" className="text-sm font-semibold">Review progress</span><span className="font-display text-2xl tabular-nums">{percent}%</span></div>
              <div id="prep-progress" role="progressbar" aria-labelledby="prep-progress-label" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="my-1 h-2 overflow-hidden rounded-full bg-emerald-200">
                <div className="h-full rounded-full bg-emerald-800" style={{ width: `${percent}%` }} />
              </div>
              <p className="mt-2 text-sm">{allItems - remaining} of {allItems} applicable items reviewed</p>
              <p className="text-sm">{reviewed} sections reviewed · {tracked.length - reviewed} remaining</p>
              {quickCount && <p className="mt-1 text-sm">Quick Review: {quickCount.reviewed} of {quickCount.total} reviewed</p>}
            </div>
          </div>
          {isCommercial ? <CommercialPathwayControls /> : isInstrument ? <InstrumentPathwayControls /> : <ApplicantPathwayControls privatePilot={isPrivate} certificateLabel={displayCertificate} />}
          {isPrivate && (data.training === 'unsure' || (data.training === 'part141' && ['class', 'category'].includes(data.certificate))) && <div className="mt-3 text-sm"><Callout important><p>
            {data.training === 'unsure' ? UNSURE_TRAINING_GUIDANCE : 'Confirm that your approved Part 141 curriculum and graduation certificate cover the additional rating sought. The applicable § 61.63 and Part 141 information is shown for review; selecting both does not establish eligibility.'}
          </p></Callout></div>}
          {inactiveAnchor && <p className="mt-3 rounded-md bg-slate-50 p-3 text-sm"><strong>{sectionLabels(inactiveAnchor)[0]}</strong> is not displayed for your current selections. If you followed a shared section link, check the certificate and pathway selections above.</p>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3">
            <p role="status" className={`text-sm font-semibold ${/unable|could not/i.test(save) ? 'text-amber-950' : 'text-emerald-900'}`}>{save}</p>
            <div className="flex flex-wrap items-center gap-2">
              <ChatBox inline />
              {next && <button type="button" className={primaryLink} onClick={() => jump(next.id)}>Resume Checklist <ArrowDown size={16} aria-hidden="true" /></button>}
            </div>
          </div>
          <p className="mt-2 text-sm">{isPrivate ? reviewMeaning : scope}</p>
          {isPrivate && <details className="mt-2 text-sm">
            <summary className={`min-h-11 cursor-pointer py-2.5 font-semibold ${focusOutline}`}>How to use this guide</summary>
            <div className="space-y-2 pb-2"><p>{reviewInstructions}</p>{introduction.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
          </details>}
        </section>
        <section aria-label="Guide view and printing" className={`${guidePanel} space-y-3 p-3 sm:px-5`}>
          <div role="group" aria-label="Guide view" className="inline-grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            {(['complete', 'quick'] as const).map(value => <button key={value} type="button" aria-pressed={view === value}
              className={view === value ? primaryLink : `min-h-11 rounded-md px-3 text-sm font-semibold text-slate-800 hover:bg-white ${focusOutline}`} onClick={() => setView(value)}>{value === 'complete' ? 'Complete Guide' : 'Quick Review'}</button>)}
          </div>
          <div className="flex flex-wrap items-end gap-2 border-t border-stone-200 pt-3">
            <label className="block w-full text-sm font-semibold sm:w-auto">Complete guide edition
              <select className={fieldClass} value={completeEdition} onChange={e => setCompleteEdition(e.target.value as 'blank' | 'completed')}>
                <option value="blank">Blank checklist</option><option value="completed">With my progress and entries</option>
              </select>
            </label>
            <button type="button" className={secondaryLink} onClick={() => print(completeEdition)}><Printer size={16} aria-hidden="true" /> Print Complete Guide</button>
            <button type="button" className={secondaryLink} onClick={() => print('day')}><Printer size={16} aria-hidden="true" /> Day-of-Test Checklist</button>
          </div>
        </section>
        <details className={`${guidePanel} px-4 sm:px-5`}>
          <summary className={`min-h-11 cursor-pointer rounded py-3 text-sm font-semibold text-slate-950 ${focusOutline}`}>More Options · Manage Progress</summary>
          <div className="space-y-3 border-t border-stone-200 py-4">
            <label className="block max-w-md text-sm font-semibold">Document edition
              <select className={fieldClass} value={mode} onChange={e => setMode(e.target.value as PrintMode)}>
                {(Object.keys(printModes) as PrintMode[]).map(key => <option key={key} value={key}>{editionLabel(key)}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={secondaryLink} onClick={() => pdf(mode)}><Download size={16} aria-hidden="true" /> Download PDF</button>
              {inQuickReview && <button type="button" className={secondaryLink} onClick={() => pdf('quick')}><Download size={16} aria-hidden="true" /> Quick Review PDF</button>}
              <button type="button" className={secondaryLink} onClick={share}><Share2 size={16} aria-hidden="true" /> Share Checklist</button>
              <button type="button" className={secondaryLink} onClick={() => print('all')}><Printer size={16} aria-hidden="true" /> Print All Certification Pathways</button>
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
        <div hidden={inQuickReview}>
          <nav aria-label="Mobile guide navigation" data-mobile-guide-nav
            className="sticky top-[65px] z-30 -mx-1 mb-3 flex items-center gap-2 rounded-md border border-stone-300 bg-[#faf9f5] px-2 py-1.5 shadow-sm xl:hidden">
            <label className="min-w-0 flex-1 text-sm font-semibold">
              <span className="sr-only">Jump to a section</span>
              <select className={`${fieldClass} !mt-0 !px-2`} value={current} onChange={event => jump(event.target.value, false)}>
                {sections.map((section, index) => <option key={section.id} value={section.id}>{index + 1}. {sectionLabels(section)[1]}</option>)}
              </select>
            </label>
            <span aria-label={`${percent}% reviewed`} className="shrink-0 text-sm font-semibold tabular-nums text-emerald-900">{percent}% <span className="hidden sm:inline">reviewed</span></span>
          </nav>
          <div className="grid items-start gap-4 xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-5">
          <aside className="sticky top-[81px] hidden min-w-0 xl:block">
            <div className={`${guidePanel} p-2.5`}>
              <p className="px-2 pb-1 text-sm font-semibold text-slate-950">Section navigation</p>
              <nav aria-label="Guide sections" className="max-h-[calc(100dvh-9rem)] overflow-y-auto overscroll-contain p-1">
                <ol className="space-y-0.5">{sections.map((section, index) => <li key={section.id}>
                  <a href={`#${sectionAnchor(guide, section.id)}`} onClick={e => { e.preventDefault(); jump(section.id); }}
                    aria-current={current === section.id ? 'location' : undefined}
                    className={`${navClass} ${current === section.id ? 'bg-emerald-50 text-emerald-950 ring-1 ring-inset ring-emerald-200' : 'text-slate-800 hover:bg-stone-100'}`}>
                    <span aria-hidden="true" className="tabular-nums text-slate-700">{String(index + 1).padStart(2, '0')}</span>
                    <span>{sectionLabels(section)[1]}</span>
                    <SectionCountMark count={counts[index]} />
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
              {isPrivate && <div data-print-only data-long-intro hidden>{introduction.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>}
              {guide.sections.map(section => {
                const inView = sections.includes(section);
                const index = sections.findIndex(item => item.id === section.id);
                const id = sectionAnchor(guide, section.id);
                const collapsed = Boolean(data.collapsed[section.id]);
                const count = counts.find(item => item.id === section.id);
                const [title] = sectionLabels(section);
                return <section key={section.id} id={id} data-section={section.id} data-inactive={!inView ? '' : undefined} hidden={!inView}
                  aria-labelledby={`${id}-title`} className={`${guidePanel} scroll-mt-[132px] xl:scroll-mt-[86px]`}>
                  <h2 id={`${id}-title`} className="font-display text-xl leading-snug text-slate-950 sm:text-2xl">
                    <button data-print-exclude type="button" aria-expanded={!collapsed} aria-controls={`${id}-body`}
                      onClick={() => { setActive(section.id); setData(previous => ({ ...previous, collapsed: { ...previous.collapsed, [section.id]: !collapsed } })); }}
                      className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 sm:px-5">
                      <span>{index + 1}. {title}{count && count.items > 0 && <span className="mt-1 block font-sans text-sm font-medium text-emerald-900">{count.remaining ? `${count.items - count.remaining} / ${count.items} reviewed` : 'Section reviewed'}</span>}</span>
                      <ChevronDown size={19} aria-hidden="true" className={`shrink-0 ${collapsed ? '' : 'rotate-180'}`} />
                    </button>
                    <span data-print-only hidden><span data-section-number />{title}</span>
                  </h2>
                  <div id={`${id}-body`} data-folded hidden={collapsed} className="space-y-4 border-t border-stone-200 px-4 py-3 sm:px-5">
                    {section.only && <p data-print-all hidden>{pathwayNote(section.only)}</p>}
                    {section.id === 'experience' && <Callout><p>Check each requirement after reviewing the supporting logbook entries. Actual experience is optional; a number alone does not verify training, routes, aircraft, flight characteristics, or dates.</p></Callout>}
                    {section.groups.map((group, i) => {
                      const show = appliesTo(group.only, tags);
                      const blocks = group.blocks.filter(block => block.kind !== 'flights' && block.kind !== 'reminders');
                      if (!blocks.length) return null;
                      return <div key={i} data-inactive={!show ? '' : undefined} hidden={!show} className="space-y-3">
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
          </div>
          </div>
        </div>
        <div className={`${guidePanel} px-4 py-3 text-sm sm:px-5`}>
          <p className="font-semibold text-slate-950">Guide revision: {REVISION}</p>
          <nav aria-label="Preparation resources" className="flex flex-wrap gap-x-5">
            <a href={`#${sectionAnchor(guide, 'references')}`} onClick={event => { event.preventDefault(); jump('references'); }} className={`${textLink} inline-flex min-h-11 items-center`}>FAA resources</a>
            <Link to={isPrivate ? '/debrief-digest' : `/debrief-digest?rating=${guide.rating}`} className={`${textLink} inline-flex min-h-11 items-center`}>Debrief Digest</Link>
            <Link to="/preparation#meeting-location" className={`${textLink} inline-flex min-h-11 items-center`}>Shared preparation resources</Link>
          </nav>
        </div>
        <PreparationFeedback key={guide.rating} guideTitle={guide.title} revision={REVISION}
          pathway={isCommercial ? commercialPathway(data) : isInstrument ? instrumentPathway(data) : pathwaySummary(data, displayCertificate, isPrivate)} />
      </div>
    </div>
  </WorkspaceContext.Provider>;
}
