import { useRef, useState } from 'react';
import { Printer } from 'lucide-react';
import { Link } from 'react-router';
import { examinerEmail } from '../site-metadata';
import { appointmentOptions, getService } from '../supabase/functions/server/scheduling';
import { ADMIN_OFFICE } from '../appointment-policy';
import type { AdminChecklist } from './admin-checklist-content';
import { primaryLink, secondaryLink, textLink } from './site-ui';

function EmphasizedText({ text }: { text: string }) {
  return <>{text.split('**').map((phrase, index) =>
    index % 2 === 1 ? <strong key={index} className="font-semibold text-slate-950">{phrase}</strong> : phrase
  )}</>;
}

function ChecklistPart({ part }: { part: AdminChecklist['steps'][number]['parts'][number] }) {
  switch (part.kind) {
    case 'list':
      return <div>
        {part.label && <p className="mb-2 font-semibold text-slate-950">{part.label}</p>}
        <ul className="checklist-bullets list-disc space-y-2 pl-5 marker:text-emerald-700">
          {part.items.map(item => <li key={item} className="pl-0.5"><EmphasizedText text={item} /></li>)}
        </ul>
      </div>;
    case 'link':
      return <p><a href={part.reference.href} className={textLink}>{part.reference.label}</a></p>;
    case 'callout':
      return <p className="checklist-callout rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 px-4 py-3 text-emerald-950"><EmphasizedText text={part.text} /></p>;
    case 'quote':
      return <blockquote className="border-l-2 border-stone-300 bg-stone-50 px-4 py-3 italic">{part.text}</blockquote>;
    default:
      return <p><EmphasizedText text={part.text} /></p>;
  }
}

export function AdminServiceChecklist({ checklist, fee, serviceId }: { checklist: AdminChecklist; fee: string; serviceId: string }) {
  const contents = useRef<HTMLDivElement>(null);
  const printFrame = useRef<HTMLIFrameElement | null>(null);
  const [printError, setPrintError] = useState(false);
  const regulation = checklist.regulation;
  const regulationLink = (reference: { href: string; label: string }) =>
    <a className="underline underline-offset-4" href={reference.href}>{reference.label}</a>;

  function printChecklist() {
    if (!contents.current) return;
    setPrintError(false);
    printFrame.current?.remove();
    const frame = document.createElement('iframe');
    frame.title = `${checklist.title} Printable Checklist`;
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:-2px;top:0;width:1px;height:1px;border:0';
    document.body.append(frame);
    printFrame.current = frame;
    const doc = frame.contentDocument;
    const printable = frame.contentWindow;
    if (!doc || !printable) { frame.remove(); setPrintError(true); return; }

    doc.documentElement.lang = 'en';
    doc.title = `${checklist.title} — Applicant Checklist`;
    const style = doc.createElement('style');
    style.textContent = `
      @page { margin: 0.65in; }
      body { margin: 0; color: #132237; font: 11pt/1.45 system-ui, sans-serif; overflow-wrap: break-word; }
      h2, h3, h4, h5 { break-after: avoid; margin: 0.9em 0 0.45em; }
      h2 { font: bold 19pt Georgia, serif; }
      p, ul, ol, blockquote { margin: 0.45em 0 0.7em; }
      .checklist-steps { padding-left: 1.35em; }
      .checklist-steps > li { margin-bottom: 1em; }
      .checklist-bullets { list-style-type: square; padding-left: 1.25em; }
      .checklist-bullets > li { margin-bottom: 0.25em; padding-left: 0.25em; }
      .checklist-callout, blockquote { border-left: 2px solid #317560; padding: 0.35em 0.75em; }
      p, li { orphans: 2; widows: 2; }
      a { color: #174a3f; text-decoration: underline; }
    `;
    doc.head.append(style);
    doc.body.append(doc.importNode(contents.current, true));
    printable.addEventListener('afterprint', () => {
      frame.remove();
      if (printFrame.current === frame) printFrame.current = null;
    }, { once: true });
    try {
      printable.focus();
      printable.print();
    } catch {
      frame.remove();
      printFrame.current = null;
      setPrintError(true);
    }
  }

  return <section className="rounded-lg border border-stone-200 bg-[#faf9f5] p-4 sm:p-6">
    <div ref={contents} className="max-w-3xl space-y-5 text-sm leading-relaxed text-slate-700">
      <div>
        <p className="font-semibold text-slate-950">{checklist.title}</p>
        <h3 className="mt-1 font-display text-xl leading-snug text-slate-950 sm:text-2xl">Application Process &amp; Required Documentation</h3>
        <p className="mt-2 font-semibold text-emerald-900">{Array.isArray(regulation) ? <>
          14 CFR {regulation.map((reference, index) => <span key={reference.href}>
            {index > 0 && (index === regulation.length - 1 ? ' and ' : ', ')}{regulationLink(reference)}
          </span>)}
        </> : regulationLink(regulation)} · {fee} · {appointmentOptions(serviceId)}</p>
        <p className="mt-3">{checklist.intro}</p>
        <p className="mt-2">In-person appointments meet at {ADMIN_OFFICE}.{getService(serviceId)?.remote && ' Eligible Remote Technology appointments use Zoom, with joining details sent separately.'} Wait for written confirmation from Ryan.</p>
      </div>
      <div className="checklist-callout space-y-2 rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 px-4 py-3 text-emerald-950">
        <p className="font-semibold">Preliminary review is required</p>
        <p>Additional documents may be requested depending on your circumstances. <a className="font-semibold underline underline-offset-4" href={examinerEmail('Secure document review instructions')}>Contact Ryan for secure document-sharing instructions</a> before sending copies of your records. Do not send passwords, passport numbers, military ID copies, or other sensitive information through the website. Sign into IACRA yourself and never share your credentials.</p>
      </div>
      <ol className="checklist-steps list-decimal divide-y divide-stone-200 pl-6 marker:font-bold marker:text-emerald-800">
        {checklist.steps.map(step => <li key={step.title} className="space-y-3 py-4 pl-1.5 first:pt-0 last:pb-0">
          <h4 className="text-base font-semibold leading-snug text-slate-950">{step.title}</h4>
          {step.parts.map((part, index) => <ChecklistPart key={index} part={part} />)}
        </li>)}
      </ol>
      {checklist.closing?.map((part, index) => <ChecklistPart key={index} part={part} />)}
      <div className="border-t border-stone-200 pt-3">
        <h4 className="text-base font-semibold text-slate-950">FAA References</h4>
        <ul className="flex flex-wrap gap-x-4">{checklist.references.map(reference => <li key={reference.href}><a className={textLink} href={reference.href}>{reference.label}</a></li>)}</ul>
      </div>
    </div>
    {serviceId === 'remote' && <p className="mt-4 text-sm text-slate-700">Schedule below for the paid, in-person Part 61 pilot pathway. If you passed the UAG knowledge test, you can generally <a className={textLink} href="https://iacra.faa.gov/">apply directly through IACRA</a> without booking this service.</p>}
    <div className="mt-4 flex flex-wrap gap-3">
      <button type="button" className={secondaryLink} aria-label={`Print Checklist for ${checklist.title}`} onClick={printChecklist}>
        <Printer aria-hidden="true" size={17} /> Print Checklist
      </button>
      <Link className={primaryLink} to={`/schedule?service=${serviceId}`}>Schedule Appointment</Link>
    </div>
    {printError && <p role="alert" className="mt-2 text-sm text-red-800">Print preview could not open. Please try again in another browser.</p>}
  </section>;
}
