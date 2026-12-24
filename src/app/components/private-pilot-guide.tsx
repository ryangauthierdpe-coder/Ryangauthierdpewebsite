import { useEffect, useRef, useState } from 'react';
import { Printer } from 'lucide-react';
import { applicantFields, experienceRows, guideSections, introduction, maintenanceRows, pathways, privatePilotTitle, type Pathway } from './private-pilot-guide-content';
import { primaryLink, secondaryLink } from './site-ui';

type Block = (typeof guideSections)[number]['groups'][number]['blocks'][number];
const sectionAnchor = (id: string) => `private-pilot-${id}`;
const isRelevant = (only: Pathway[] | undefined, path: Pathway) => !only || only.includes(path);
const referenceLink = 'flex min-h-11 w-fit items-center py-1 text-emerald-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800';
const boxClass = 'size-4 shrink-0 accent-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800';

function Worksheet({ labels, notes = false }: { labels: string[]; notes?: boolean }) {
  return <div hidden data-print-only className="pp-worksheet">
    <dl>{labels.map(label => <div key={label}><dt>{label}</dt><dd /></div>)}</dl>
    {notes && <div className="pp-notes"><p>Outstanding items and notes</p><div /><div /><div /></div>}
  </div>;
}

function CheckItems({ items, logbook }: { items: Extract<Block, { kind: 'checks' }>['items']; logbook?: boolean }) {
  return <ul className="pp-checks divide-y divide-stone-200">
    {items.map(([subject, description]) => <li key={subject}>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
        <input type="checkbox" className={`${boxClass} mt-1`} />
        <span><strong className="font-semibold text-slate-950">{subject}</strong>{description && <> — {description}</>}</span>
      </label>
      {logbook && <p className="pp-logbook" hidden data-print-only>Logbook page/reference: <span /></p>}
    </li>)}
  </ul>;
}

function AuditTable({ aircraft }: { aircraft?: 'single-engine' | 'multiengine' }) {
  const headers = aircraft ? ['Requirement', 'Minimum', 'Actual', 'Logbook Page(s)', 'Verified'] :
    ['Item', 'Last Completed', 'Aircraft Time', 'Next Due', 'Logbook Page/Record'];
  const rows = aircraft ? experienceRows(aircraft) : maintenanceRows;
  return <table role="table" className="pp-audit mt-2 block w-full text-left sm:table sm:table-fixed sm:border-collapse">
    <caption className="sr-only">{aircraft ? `Initial ${aircraft} flight experience worksheet` : 'Maintenance records worksheet'}</caption>
    <colgroup>{headers.map((header, index) => <col key={header} style={{ width: (aircraft ? [43, 16, 12, 18, 11] : [42, 14, 13, 13, 18])[index] + '%' }} />)}</colgroup>
    <thead role="rowgroup" className="max-sm:sr-only">
      <tr role="row">{headers.map(header => <th role="columnheader" key={header} scope="col" className="break-words border border-stone-300 bg-[#f3f1e9] p-2 align-top font-semibold text-slate-950">{header}</th>)}</tr>
    </thead>
    <tbody role="rowgroup" className="block space-y-3 sm:table-row-group">
      {rows.map(([subject, description]) => <tr role="row" key={subject} className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-md border border-stone-300 p-3 sm:table-row sm:border-0">
        <th role="rowheader" scope="row" className="col-span-2 break-words text-left align-top font-normal sm:border sm:border-stone-300 sm:p-2">
          <span className="flex items-start gap-2">
            {!aircraft && <label className="pp-table-check inline-flex size-11 shrink-0 cursor-pointer items-center justify-center sm:-m-2 sm:mr-0">
              <input type="checkbox" aria-label={`Verify ${subject}`} className={boxClass} />
            </label>}
            <span><strong className="font-semibold text-slate-950">{subject}</strong>{!aircraft && <> — {description}</>}</span>
          </span>
        </th>
        {headers.slice(1).map((header, index) => {
          const verified = header === 'Verified';
          const minimum = header === 'Minimum';
          return <td role="cell" key={header} className="break-words align-top sm:border sm:border-stone-300 sm:p-2">
            <span aria-hidden="true" className="pp-mobile-label block font-semibold text-slate-950 sm:hidden">{header}</span>
            {verified ? <label className="pp-table-check inline-flex size-11 cursor-pointer items-center justify-center sm:-m-2">
              <input type="checkbox" aria-label={`Verify ${subject}`} className={boxClass} />
            </label> : minimum && index === 0 ? description : <span aria-hidden="true" className="pp-cell-blank block h-5 w-full border-b border-stone-300 sm:hidden" />}
          </td>;
        })}
      </tr>)}
    </tbody>
  </table>;
}

function GuideBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'checks': return <CheckItems items={block.items} logbook={block.logbook} />;
    case 'notes': return <ul className="pp-notes-list list-disc space-y-2 pl-5">{block.items.map(([subject, description]) =>
      <li key={subject}><strong className="font-semibold text-slate-950">{subject}</strong> — {description}</li>)}</ul>;
    case 'callout': return <p className="pp-callout rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 px-4 py-3 text-emerald-950">{block.text}</p>;
    case 'text': return <p>{block.text}</p>;
    case 'links': return <ul className="pp-references flex flex-wrap gap-x-5">{block.links.map(([label, href]) =>
      <li key={href} className="max-w-full"><a href={href} className={referenceLink}>{label}</a></li>)}</ul>;
    case 'fields': return <Worksheet labels={block.labels} notes={block.notes} />;
    case 'experience': return <AuditTable aircraft={block.aircraft} />;
    case 'maintenance': return <AuditTable />;
  }
}

const printStyles = `
  @page {
    size: letter portrait;
    margin: .6in .65in .65in;
    @bottom-left { content: "DPERyan.com  |  Private Pilot Checkride Preparation"; font: 9pt Arial, sans-serif; color: #000; }
    @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 9pt Arial, sans-serif; color: #000; }
  }
  :root { color-scheme: light; }
  body { margin: 0; background: #fff; color: #000; font: 10.5pt/1.38 Arial, sans-serif; overflow-wrap: anywhere; }
  h1, h3, h4, h5 { break-after: avoid; line-height: 1.18; }
  h3 { font: bold 22pt/1.16 Georgia, serif; margin: 0 0 .08in; }
  h4 { font: bold 16pt/1.2 Georgia, serif; margin: 0 0 .08in; }
  h5 { font-size: 11.5pt; margin: .13in 0 .04in; }
  p, li { orphans: 2; widows: 2; }
  p { margin: .055in 0 .095in; }
  [hidden] { display: none !important; }
  .pp-byline { font-size: 10pt; margin-bottom: .15in; }
  .pp-section { margin-top: .21in; padding-top: .11in; border-top: 1px solid #000; }
  .pp-group { margin-bottom: .13in; }
  .pp-scope { font-size: 9pt; margin: 0 0 .05in; break-after: avoid; }
  .pp-callout { border-left: 1.5pt solid #000; padding: .025in .1in; break-inside: avoid; }
  .pp-checks, .pp-references { margin: .035in 0 .09in; padding: 0; list-style: none; }
  .pp-checks > li { break-inside: avoid; margin: 0 0 .047in; }
  .pp-checks label { display: flex; gap: .08in; align-items: baseline; }
  .pp-print-box { display: inline-block; box-sizing: border-box; width: .115in; height: .115in; border: 1px solid #000; flex: none; vertical-align: baseline; }
  .pp-logbook { font-size: 9pt; margin: .015in 0 .04in .195in; }
  .pp-logbook span { display: inline-block; width: 1.6in; border-bottom: 1px solid #000; }
  .pp-notes-list { margin: .05in 0 .09in; padding-left: .19in; }
  .pp-notes-list > li { margin-bottom: .045in; }
  .pp-audit { width: 100%; table-layout: fixed; border-collapse: collapse; margin: .08in 0 .13in; font-size: 9.5pt; }
  .pp-audit caption { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .pp-audit thead { display: table-header-group; }
  .pp-audit tr { break-inside: avoid; }
  .pp-audit th, .pp-audit td { border: 1px solid #000; padding: .055in; min-height: .22in; vertical-align: top; text-align: left; }
  .pp-audit tbody th { font-weight: normal; }
  .pp-mobile-label, .pp-cell-blank { display: none; }
  .pp-table-check { margin-right: .05in; }
  .pp-worksheet { margin: .1in 0; break-inside: avoid; }
  .pp-worksheet dl { display: grid; grid-template-columns: 1fr 1fr; gap: .08in .25in; margin: 0; }
  .pp-worksheet dt { font-size: 9pt; }
  .pp-worksheet dd, .pp-notes div { height: .2in; margin: 0; border-bottom: 1px solid #000; }
  .pp-notes p { margin-top: .12in; }
  a { color: #000; text-decoration: underline; }
  .pp-references li { break-inside: avoid; margin: .03in 0 .07in; }
  .pp-references a::after { display: block; font: 9pt/1.3 Arial, sans-serif; content: attr(data-print-url); }
`;

export function PrivatePilotGuide() {
  const [pathway, setPathway] = useState<Pathway>('asel');
  const [printError, setPrintError] = useState(false);
  const guide = useRef<HTMLDivElement>(null);
  const printFrame = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => () => printFrame.current?.remove(), []);

  function print(all: boolean) {
    if (!guide.current) return;
    setPrintError(false);
    printFrame.current?.remove();
    const frame = document.createElement('iframe');
    frame.title = 'Private Pilot printable guide';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:-2000px;top:0;width:8.5in;height:11in;border:0;pointer-events:none';
    document.body.append(frame);
    printFrame.current = frame;
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    const cleanup = () => {
      frame.remove();
      if (printFrame.current === frame) printFrame.current = null;
    };
    if (!doc || !win) { cleanup(); setPrintError(true); return; }

    const copy = doc.importNode(guide.current, true);
    copy.querySelectorAll('[data-print-exclude]').forEach(node => node.remove());
    copy.querySelectorAll<HTMLElement>('[data-pathways]').forEach(node => {
      if (!all && !node.dataset.pathways?.split(' ').includes(pathway)) node.remove();
      else node.hidden = false;
    });
    copy.querySelectorAll<HTMLElement>('[data-print-only]').forEach(node => { node.hidden = false; });
    copy.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach(input => {
      const box = doc.createElement('span');
      box.className = 'pp-print-box';
      box.setAttribute('aria-hidden', 'true');
      input.replaceWith(box);
    });
    copy.querySelectorAll<HTMLAnchorElement>('.pp-references a').forEach(link => {
      const href = link.getAttribute('href') ?? '';
      const url = new URL(href, 'https://dperyan.com').href;
      link.href = url;
      link.dataset.printUrl = url;
    });
    const edition = copy.querySelector('[data-print-edition]');
    if (edition) edition.textContent = all ? 'All pathways · Instructor and flight school edition' : pathways[pathway];
    doc.documentElement.lang = 'en-US';
    doc.title = `${privatePilotTitle} — ${all ? 'All Pathways' : pathways[pathway]}`;
    const style = doc.createElement('style');
    style.textContent = printStyles;
    doc.head.append(style);
    doc.body.append(copy);
    win.addEventListener('afterprint', cleanup, { once: true });
    try {
      win.focus();
      win.print();
    } catch {
      cleanup();
      setPrintError(true);
    }
  }

  return <section id="private-pilot" aria-labelledby="private-pilot-title" className="scroll-mt-36 border-t border-stone-200 py-5">
    <div ref={guide} className="text-sm leading-relaxed text-slate-700">
      <header className="space-y-3">
        <h3 id="private-pilot-title" className="font-display text-3xl leading-tight text-slate-950 sm:text-4xl">{privatePilotTitle}</h3>
        <p className="pp-byline font-semibold text-emerald-900">Ryan Gauthier | FAA Designated Pilot Examiner | DPERyan.com</p>
        <p data-print-only data-print-edition hidden />
        {introduction.map((paragraph, index) => <p key={paragraph} className={index === 1 ? 'pp-callout rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 px-4 py-3 text-emerald-950' : ''}>{paragraph}</p>)}
        <Worksheet labels={applicantFields} />
      </header>

      <div data-print-exclude className="my-6 space-y-4 rounded-lg border border-stone-200 bg-white p-4 sm:p-5">
        <div>
          <label htmlFor="private-pilot-pathway" className="block font-semibold text-slate-950">Your certification pathway</label>
          <select id="private-pilot-pathway" value={pathway} onChange={event => setPathway(event.target.value as Pathway)}
            aria-describedby="private-pilot-pathway-help"
            className="mt-2 min-h-11 w-full max-w-md rounded-md border border-stone-400 bg-white px-3 text-sm text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800">
            {Object.entries(pathways).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
          <p id="private-pilot-pathway-help" className="mt-2">Common sections apply to everyone; labeled sections apply only to the identified pathways. Each item is subject to your circumstances. Changes on this page aren’t saved or submitted.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={primaryLink} onClick={() => print(false)}><Printer size={17} aria-hidden="true" className="shrink-0" /> Print Complete Private Pilot Checklist</button>
          <button type="button" className={secondaryLink} onClick={() => print(true)}>Print All Pathways</button>
        </div>
        <p>Printouts include empty checkboxes and space for handwritten flight hours, logbook references, inspection dates and notes.</p>
        {printError && <p role="alert" className="text-red-800">The print window could not open. Try again or use another browser.</p>}
      </div>

      <nav data-print-exclude aria-label="Private Pilot guide contents" className="my-5 rounded-lg border border-stone-200 bg-[#f6f4ee] p-4 sm:p-5">
        <p className="font-semibold text-slate-950">In this guide</p>
        <ul className="mt-1 grid gap-x-5 sm:grid-cols-2">
          {guideSections.map((section, index) => isRelevant(section.only, pathway) &&
            <li key={section.id}><a href={`#${sectionAnchor(section.id)}`} className={referenceLink}>{section.id === 'references' ? '' : `${index + 1}. `}{section.short}</a></li>)}
        </ul>
      </nav>

      {guideSections.map((section, index) => <section key={section.id} id={sectionAnchor(section.id)} tabIndex={-1}
        aria-labelledby={`${sectionAnchor(section.id)}-title`}
        data-pathways={section.only?.join(' ')} hidden={!isRelevant(section.only, pathway)}
        className="pp-section scroll-mt-36 border-t border-stone-200 py-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800">
        <p className="pp-scope mb-1 text-sm font-semibold text-emerald-900">{section.only ? 'Pathway-specific' : 'All pathways'}</p>
        <h4 id={`${sectionAnchor(section.id)}-title`} className="mb-4 font-display text-2xl leading-snug text-slate-950 sm:text-3xl">
          {section.id !== 'references' && `${index + 1}. `}{section.title}
        </h4>
        <div className="space-y-5">
          {section.groups.map((group, groupIndex) => <div key={group.title ?? groupIndex}
            data-pathways={group.only?.join(' ')} hidden={!isRelevant(group.only, pathway)} className="pp-group space-y-2">
            {group.title && <h5 className="text-base font-semibold text-slate-950">{group.title}</h5>}
            {group.blocks.map((block, blockIndex) => <GuideBlock block={block} key={blockIndex} />)}
          </div>)}
        </div>
      </section>)}
    </div>
  </section>;
}
