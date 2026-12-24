import { useRef } from 'react';
import { Link } from 'react-router';
import { COMMERCIAL_ACS, ENDORSEMENTS_AC, INSTRUMENT_ACS, PART_61, PRIVATE_ACS } from '../official-references';
import { secondaryLink, textLink } from './site-ui';

const general = [
  'Confirm that you received Ryan’s Practical Test Briefing. The preparation timeline recommends checking 10 days before the test.',
  'Submit the appropriate IACRA application and confirm your instructor has signed it where required. The preparation timeline recommends doing this 7 days before the test.',
  'Review the general preparation guidance on this page and use your Practical Test Briefing to assemble your documents and materials.',
  'Review the current FAA regulations, applicable ACS, and endorsement guidance with your instructor. If you are unsure what applies, ask Ryan before your appointment.',
];

const ratings = [
  { id: 'private-pilot', title: 'Private Pilot', acs: PRIVATE_ACS, items: [
    'Use the Private Pilot Airplane ACS to review the knowledge, risk management, and skill areas for the class you are seeking.',
  ] },
  { id: 'instrument-rating', title: 'Instrument Rating', acs: INSTRUMENT_ACS, items: [
    'Use FAA-S-ACS-8C to review the Instrument Rating task areas, including IFR planning, flight by reference to instruments, and instrument procedures.',
  ] },
  { id: 'commercial-pilot', title: 'Commercial Pilot', acs: COMMERCIAL_ACS, items: [
    'Use the Commercial Pilot Airplane ACS to review the knowledge, risk management, and skill areas for the class you are seeking.',
  ] },
];

function printChecklist(title: string, checklist: HTMLElement | null) {
  if (!checklist) return;
  const frame = document.createElement('iframe');
  frame.title = `${title} printable checklist`;
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.append(frame);
  const doc = frame.contentDocument;
  const printable = frame.contentWindow;
  if (!doc || !printable) { frame.remove(); return; }
  doc.title = `${title} Pre-test Checklist`;
  const style = doc.createElement('style');
  style.textContent = 'body { font: 12pt/1.5 system-ui; margin: 1rem; } li { margin-bottom: .5rem; } li::marker { content: "□  "; }';
  doc.head.append(style);
  doc.body.append(doc.importNode(checklist, true));
  printable.addEventListener('afterprint', () => frame.remove(), { once: true });
  printable.focus();
  printable.print();
}

function RatingChecklist({ rating }: { rating: typeof ratings[number] }) {
  const checklist = useRef<HTMLDivElement>(null);
  return <section id={rating.id} className="scroll-mt-36 border-t border-stone-200 py-4">
    <div ref={checklist}>
      <h3 className="font-display text-xl text-slate-950">{rating.title} — Applicant and CFI Pre-Test Checklist</h3>
      <ul className="my-3 list-disc space-y-2 pl-5 text-gray-800">{[...general, ...rating.items].map(item => <li key={item}>{item}</li>)}</ul>
      <p className="text-sm text-gray-700"><strong>Preparation aid only:</strong> This checklist does not add eligibility requirements. See <a className="font-semibold underline" href={PART_61}>current 14 CFR Part 61</a>, the <a className="font-semibold underline" href={rating.acs}>applicable FAA ACS</a>, and <a className="font-semibold underline" href={ENDORSEMENTS_AC}>current AC 61-65K</a>.</p>
    </div>
    <button type="button" className={`${secondaryLink} mt-4`} onClick={() => printChecklist(rating.title, checklist.current)}>Print {rating.title} Checklist</button>
  </section>;
}

export function PreparationChecklists() {
  return <div className="mb-7 space-y-2">
    <h2 className="text-2xl text-slate-950 sm:text-3xl">Preparation by Certificate or Rating</h2>
    <nav aria-label="Jump to a preparation checklist" className="flex flex-wrap gap-x-5">
      {ratings.map(rating => <a key={rating.id} className={textLink} href={`#${rating.id}`}>{rating.title}</a>)}
      <Link className={textLink} to="/faq">FAQ</Link>
      <Link className={textLink} to="/references">FAA References</Link>
    </nav>
    {ratings.map(rating => <RatingChecklist key={rating.id} rating={rating} />)}
  </div>;
}
