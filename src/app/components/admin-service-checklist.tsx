import { useRef, useState, type RefObject } from 'react';
import { ChevronDown, Printer } from 'lucide-react';
import { Link } from 'react-router';
import { examinerEmail } from '../site-metadata';
import { appointmentOptions, getService } from '../supabase/functions/server/scheduling';
import { ADMIN_OFFICE } from '../appointment-policy';
import { adminChecklists, foreignBilateralChecklists, type AdminChecklist } from './admin-checklist-content';
import { IACRA, USAS_PORTAL } from '../official-references';
import { checklistReviews, formatReferenceDate } from '../reference-review';
import { primaryLink, secondaryLink, textLink } from './site-ui';

function EmphasizedText({ text }: { text: string }) {
  return <>{text.split('**').map((phrase, index) =>
    index % 2 === 1 ? <strong key={index} className="font-semibold text-slate-950">{phrase}</strong> : phrase
  )}</>;
}

function ChecklistPart({ part }: { part: AdminChecklist['steps'][number]['parts'][number] }) {
  switch (part.kind) {
    case 'list': {
      const List = part.ordered ? 'ol' : 'ul';
      return <div>
        {part.label && <p className="mb-2 font-semibold text-slate-950">{part.label}</p>}
        <List className={`${part.ordered ? 'checklist-numbered list-decimal' : 'checklist-bullets list-disc'} space-y-2 pl-5 marker:text-emerald-700`}>
          {part.items.map(item => <li key={item} className="pl-0.5"><EmphasizedText text={item} /></li>)}
        </List>
      </div>;
    }
    case 'table':
      return <table className="w-full table-fixed border-collapse text-left text-sm [overflow-wrap:anywhere]">
        <thead className="bg-emerald-50 text-emerald-950"><tr>{part.headers.map((header, i) => <th key={header} scope="col" className={`border border-stone-300 p-2 ${i === 0 ? 'w-[39%]' : ''}`}>{header}</th>)}</tr></thead>
        <tbody>{part.rows.map(([label, value]) => <tr key={label}>
          <th scope="row" className="border border-stone-300 p-2 align-top font-semibold text-slate-950">{label}</th>
          <td className="border border-stone-300 p-2 align-top"><EmphasizedText text={value} /></td>
        </tr>)}</tbody>
      </table>;
    case 'link':
      return <p><a href={part.reference.href} className={textLink}>{part.reference.label}</a></p>;
    case 'disclosure':
      return <details className="rounded-lg border border-stone-200 bg-white px-3">
        <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-slate-950 focus-visible:outline-2 focus-visible:outline-emerald-800">{part.label}</summary>
        <div className="space-y-3 pb-3">{part.parts.map((item, index) => <ChecklistPart key={index} part={item} />)}</div>
      </details>;
    case 'callout':
      return <p className="checklist-callout rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 px-4 py-3 text-emerald-950"><EmphasizedText text={part.text} /></p>;
    case 'quote':
      return <blockquote className="border-l-2 border-stone-300 bg-stone-50 px-4 py-3 italic">{part.text}</blockquote>;
    default:
      return <p><EmphasizedText text={part.text} /></p>;
  }
}

export function AdminServiceChecklist({ checklist, fee, serviceId, shared }: { checklist: AdminChecklist; fee: string; serviceId: string; shared?: RefObject<HTMLDivElement | null> }) {
  const contents = useRef<HTMLDivElement>(null);
  const printFrame = useRef<HTMLIFrameElement | null>(null);
  const [printError, setPrintError] = useState(false);
  const regulation = checklist.regulation;
  const review = checklistReviews[checklist.reviewKey ?? serviceId]?.requirementsReview;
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
      .checklist-numbered { list-style-type: decimal; padding-left: 1.25em; }
      .checklist-callout, blockquote { border-left: 2px solid #317560; padding: 0.35em 0.75em; }
      p, li { orphans: 2; widows: 2; }
      a { color: #174a3f; text-decoration: underline; }
      table { width: 100%; border-collapse: collapse; text-align: left; }
      th, td { padding: 0.3em; border: 1px solid #818e89; vertical-align: top; }
      tr { break-inside: avoid; }
    `;
    doc.head.append(style);
    const copy = doc.importNode(contents.current, true);
    const sharedContent = shared?.current;
    if (sharedContent) copy.querySelector('.checklist-steps')?.before(doc.importNode(sharedContent, true));
    copy.querySelectorAll('details').forEach(disclosure => { disclosure.open = true; });
    doc.body.append(copy);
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

  return <section className={shared ? 'border-t border-stone-200 bg-[#faf9f5] p-3 sm:p-6' : 'rounded-lg border border-stone-200 bg-[#faf9f5] p-4 sm:p-6'}>
    <div ref={contents} className="max-w-3xl space-y-5 text-sm leading-relaxed text-slate-700">
      <div>
        <p className="font-semibold text-slate-950">{checklist.title}</p>
        <h3 className="mt-1 font-display text-xl leading-snug text-slate-950 sm:text-2xl">Application Process &amp; Required Documentation</h3>
        <p className="mt-2 font-semibold text-emerald-900">{Array.isArray(regulation) ? <>
          14 CFR {regulation.map((reference, index) => <span key={reference.href}>
            {index > 0 && (index === regulation.length - 1 ? ' and ' : ', ')}{regulationLink(reference)}
          </span>)}
        </> : regulationLink(regulation)}{!shared && <> · {fee} · {appointmentOptions(serviceId)}</>}</p>
        <p className="mt-3">{checklist.intro}</p>
        {!shared && <p className="mt-2">In-person appointments meet at {ADMIN_OFFICE}.{getService(serviceId)?.remote && ' Eligible Remote Technology appointments use Zoom, with joining details sent separately.'} Wait for written confirmation from Ryan.</p>}
      </div>
      {!shared && <div className="checklist-callout space-y-2 rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 px-4 py-3 text-emerald-950">
        <p className="font-semibold">Preliminary review is required</p>
        <p>Additional documents may be requested depending on your circumstances. <a className="font-semibold underline underline-offset-4" href={examinerEmail('Secure document review instructions')}>Contact Ryan for secure document-sharing instructions</a> before sending copies of your records. Do not send passwords, passport numbers, military ID copies, or other sensitive information through the website. Sign into IACRA yourself and never share your credentials.</p>
      </div>}
      <ol className="checklist-steps list-decimal divide-y divide-stone-200 pl-6 marker:font-bold marker:text-emerald-800">
        {checklist.steps.map(step => <li key={step.title} className="space-y-3 py-4 pl-1.5 first:pt-0 last:pb-0">
          <h4 className="text-base font-semibold leading-snug text-slate-950">{step.title}</h4>
          {step.parts.map((part, index) => <ChecklistPart key={index} part={part} />)}
        </li>)}
      </ol>
      {checklist.closing?.map((part, index) => <ChecklistPart key={index} part={part} />)}
      <div className="border-t border-stone-200 pt-3">
        <h4 className="text-base font-semibold text-slate-950">FAA References</h4>
        {review && <p className="mt-1">Requirements last verified: <time dateTime={review.verifiedOn}>{formatReferenceDate(review.verifiedOn)}</time></p>}
        <ul className="flex flex-wrap gap-x-4">{checklist.references.map(reference => <li key={reference.href}><a className={textLink} href={reference.href}>{reference.label}</a></li>)}</ul>
      </div>
    </div>
    {serviceId === 'remote' && <p className="mt-4 text-sm text-slate-700">Schedule below for the paid, in-person Part 61 pilot pathway. If you passed the UAG knowledge test, you can generally <a className={textLink} href="https://iacra.faa.gov/">apply directly through IACRA</a> without booking this service.</p>}
    <div className="mt-4 flex flex-wrap gap-3">
      <button type="button" className={secondaryLink} aria-label={`Print Checklist for ${checklist.title}`} onClick={printChecklist}>
        <Printer aria-hidden="true" size={17} /> Print Checklist
      </button>
      {!shared && <Link className={primaryLink} to={`/schedule?service=${serviceId}`}>Schedule Appointment</Link>}
    </div>
    {printError && <p role="alert" className="mt-2 text-sm text-red-800">Print preview could not open. Please try again in another browser.</p>}
  </section>;
}

export function ForeignPilotChecklists({ fee }: { fee: string }) {
  const shared = useRef<HTMLDivElement>(null);
  return <div className="max-w-4xl space-y-4">
    <p>Foreign pilot certification may be accomplished through several different FAA pathways. The appropriate process depends on the issuing authority of your existing license, the certificate and ratings you are seeking, and the applicable bilateral agreement. Select the pathway that applies to you to review its eligibility requirements and documentation checklist.</p>
    <div ref={shared} className="checklist-callout space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-950 sm:p-4">
      <h3 className="text-base font-semibold">Requirements for All Foreign Pilot Appointments</h3>
      <ul className="checklist-bullets list-disc space-y-2 pl-5">
        <li><strong>Processing fee:</strong> {fee}. Cash is preferred; Venmo is also accepted.</li>
        <li><strong>Appointment format:</strong> In person only. Remote Technology is not available for foreign pilot certification.</li>
        <li><strong>Meeting location:</strong> {ADMIN_OFFICE}.</li>
        <li><strong>FAA verification:</strong> Obtain a valid Verification of Authenticity letter before your appointment. Select the FSDO where you intend to apply or the office responsible for your examiner. For an appointment with Ryan, select Boston FSDO (EA-61). The license verification request (<strong>FAA Form AC 8060-71</strong>) is separate from the pilot certificate application. <a className={textLink} href={IACRA}>IACRA</a> is the FAA’s preferred method for requesting verification.</li>
        <li><strong>Different FSDO:</strong> If your letter identifies another FAA office, contact Ryan before scheduling. For bilateral conversions, the examiner must obtain verification directly from the FAA Airmen Certification Branch (AFB-720), not rely solely on your copy or a copy forwarded from the original office.</li>
        <li><strong>U.S. Agent for Service:</strong> If you have a foreign address of record and no U.S. physical address of record, complete your designation under 14 CFR Part 3, Subpart C in the <a className={textLink} href={USAS_PORTAL}>FAA U.S. Agent for Service portal</a>.</li>
        <li><strong>Identification:</strong> Bring original, current government-issued photo identification. Bring supplemental documentation if needed to show your signature or, when it differs from your mailing address, your actual residential address.</li>
        <li><strong>Document security:</strong> Do not upload sensitive documents or share IACRA credentials through this website. <a className={textLink} href={examinerEmail('Secure document review instructions')}>Contact Ryan for secure instructions</a> if preliminary document review is necessary.</li>
        <li><strong>Travel planning:</strong> Wait for a valid verification letter and confirmed appointment before making nonrefundable travel arrangements.</li>
      </ul>
    </div>
    <div className="space-y-2">
      {[adminChecklists.foreign!, ...foreignBilateralChecklists].map(checklist => <details key={checklist.title} className="group/pathway rounded-lg border border-stone-200 bg-white">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-950 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-emerald-800 sm:px-4 [&::-webkit-details-marker]:hidden">
          <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-emerald-800 group-open/pathway:rotate-180 motion-reduce:transition-none" />
          <span>{checklist.title}</span>
        </summary>
        <AdminServiceChecklist checklist={checklist} fee={fee} serviceId="foreign" shared={shared} />
      </details>)}
    </div>
    <Link className={primaryLink} to="/schedule?service=foreign">Schedule Appointment</Link>
  </div>;
}
