import { useRef } from 'react';
import { Link } from 'react-router';
import { COMMERCIAL_ACS, ENDORSEMENTS_AC, INSTRUMENT_ACS, PRIVATE_ACS } from '../official-references';

const general = [
  'Confirm that you received Ryan’s Practical Test Briefing. The preparation timeline recommends checking 10 days before the test.',
  'Submit the appropriate IACRA application and confirm your instructor has signed it where required. The preparation timeline recommends doing this 7 days before the test.',
  'Review identity and pilot documents, applicable medical eligibility, knowledge test report if required, logbook totals, and signed endorsements.',
  'Review aircraft documents, applicable inspection and maintenance records, performance, weight and balance, and flight planning materials.',
  'For a retest or continuation, bring the applicable notice or letter and confirm the remaining portions with Ryan.',
];

const ratings = [
  { id: 'private-pilot', title: 'Private Pilot', acs: PRIVATE_ACS, items: [
    'Review the Private Pilot Airplane ACS for the class sought. With your CFI, verify applicable experience and practical test endorsements.',
    'Prepare the assigned VFR flight plan, including weather, airspace, fuel planning, performance, and personal minimums.',
  ] },
  { id: 'instrument-rating', title: 'Instrument Rating', acs: INSTRUMENT_ACS, items: [
    'Review FAA-S-ACS-8C and verify instrument experience, training, and endorsements with your CFII.',
    'Review the assigned IFR planning scenario, alternate selection, applicable chart and approach procedures, and the aircraft’s installed navigation equipment.',
  ] },
  { id: 'commercial-pilot', title: 'Commercial Pilot', acs: COMMERCIAL_ACS, items: [
    'Review the Commercial Pilot Airplane ACS for the class sought and check applicable experience and endorsements against the logbook with your CFI.',
    'Review the assigned scenario, commercial privileges and limitations, and applicable class-specific maneuvers and aircraft systems.',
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
  return <section id={rating.id} className="scroll-mt-20 rounded-lg border border-gray-200 bg-white p-5 sm:p-6">
    <div ref={checklist}>
      <h3 className="text-xl font-bold text-emerald-900">{rating.title} — Applicant and CFI Pre-Test Checklist</h3>
      <ul className="my-3 list-disc space-y-2 pl-5 text-gray-800">{[...general, ...rating.items].map(item => <li key={item}>{item}</li>)}</ul>
      <p className="text-sm text-gray-700"><strong>Review with your instructor:</strong> Confirm which requirements apply to your application, especially added ratings, substitutions, or prior test credit. Use the <a className="font-semibold underline" href={rating.acs}>applicable FAA ACS</a> and <a className="font-semibold underline" href={ENDORSEMENTS_AC}>current AC 61-65K</a>.</p>
    </div>
    <button type="button" className="mt-4 min-h-11 rounded-lg border border-emerald-700 px-4 font-semibold text-emerald-900 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-700" onClick={() => printChecklist(rating.title, checklist.current)}>Print {rating.title} Checklist</button>
  </section>;
}

export function PreparationChecklists() {
  return <div className="mb-12 space-y-4">
    <h2 className="text-2xl font-bold">Preparation by Certificate or Rating</h2>
    <nav aria-label="Jump to a preparation checklist" className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-emerald-800">
      {ratings.map(rating => <a key={rating.id} className="inline-flex min-h-11 items-center underline" href={`#${rating.id}`}>{rating.title}</a>)}
      <Link className="inline-flex min-h-11 items-center underline" to="/faq">FAQ</Link>
      <Link className="inline-flex min-h-11 items-center underline" to="/references">FAA References</Link>
    </nav>
    {ratings.map(rating => <RatingChecklist key={rating.id} rating={rating} />)}
  </div>;
}
