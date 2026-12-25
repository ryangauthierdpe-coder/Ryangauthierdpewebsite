import { useEffect } from 'react';
import { ArrowRight, Bookmark, ClipboardCheck, MapPin } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { COMMERCIAL_ACS, ENDORSEMENTS_AC, INSTRUMENT_ACS, PART_61, PRIVATE_ACS } from '../official-references';
import { EXAMINER_LOCATION } from '../site-metadata';
import airportMap from '../../../assets/3d0596824d53551a76219554a0024979bae2da40.png';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { guideSections, privatePilotTitle, type GuideSection } from './private-pilot-guide-content';
import { PreparationWorkspace, type Guide } from './preparation-workspace';
import { primaryLink, secondaryLink, siteWidth, textLink } from './site-ui';
import { INITIAL_PRIVATE_DURATION, PRACTICAL_TEST_FLIGHT_PLANNING } from './preparation-shared';

const prepRatings = [
  { key: 'private-pilot', title: 'Private Pilot', label: 'Full interactive guide', description: 'Comprehensive eligibility, aeronautical experience, endorsements, aircraft airworthiness, flight planning, and practical test preparation.' },
  { key: 'instrument', title: 'Instrument Rating', label: 'Applicant & CFI checklist', description: 'A starting point for IFR experience, endorsements, equipment, flight planning, and procedural preparation. Use the applicable ACS for details.' },
  { key: 'commercial', title: 'Commercial Pilot', label: 'Applicant & CFI checklist', description: 'A starting point for aeronautical experience, endorsements, professional standards, and flight proficiency. Use the applicable ACS for details.' },
] as const;

const guidePrefix = '/preparation/';
const legacy: Record<string, string> = { 'private-pilot': 'private-pilot', 'instrument-rating': 'instrument', 'commercial-pilot': 'commercial' };
const directGuide: Guide = { rating: 'private-pilot', short: 'Private Pilot', title: privatePilotTitle, sections: guideSections, acs: PRIVATE_ACS, acsLabel: 'Private Pilot for Airplane Category (FAA-S-ACS-6C)' };

function legacyGuide(rating: 'instrument' | 'commercial', short: string, acs: string, acsLabel: string, item: string): Guide {
  const sections: GuideSection[] = [
    { id: 'timeline', short: 'Preparation timeline', title: 'Preparation Timeline', groups: [{ blocks: [{ kind: 'checks', items: [
      ['Practical Test Briefing', 'Confirm that you received Ryan’s Practical Test Briefing. The preparation timeline recommends checking 10 days before the test.'],
      ['IACRA', 'Submit the appropriate IACRA application and confirm your instructor has signed it where required. The preparation timeline recommends doing this 7 days before the test.'],
      ['Documents and materials', 'Review the general preparation guidance and use your Practical Test Briefing to assemble your documents and materials.'],
    ] }] }] },
    { id: 'readiness', short: 'Ground & flight readiness', title: 'Ground & Flight Readiness', groups: [{ blocks: [{ kind: 'checks', items: [
      ['Review the applicable standards', 'Review the current FAA regulations, applicable ACS, and endorsement guidance with your instructor. If you are unsure what applies, ask Ryan before your appointment.'],
      ['Applicable ACS task areas', item],
    ] }, { kind: 'callout', text: 'Preparation aid only: This checklist does not add eligibility requirements.' }] }] },
    { id: 'planning', short: 'Flight planning', title: 'Practical Test Flight Planning', groups: [{ blocks: [{ kind: 'text', text: PRACTICAL_TEST_FLIGHT_PLANNING }] }] },
    { id: 'references', short: 'Official references', title: 'Official FAA References', groups: [{ blocks: [{ kind: 'links', links: [
      ['Current 14 CFR Part 61', PART_61], ['Applicable FAA ACS', acs], ['Current AC 61-65K', ENDORSEMENTS_AC],
    ] }] }] },
    { id: 'final-review', short: 'Private notes', title: 'Private Preparation Notes', groups: [{ blocks: [{ kind: 'fields', labels: ['Review date'], notes: true }] }] },
  ];
  return { rating, short, acs, acsLabel, title: `${short} — Applicant and CFI Pre-Test Checklist`, sections };
}
const instrument = legacyGuide('instrument', 'Instrument Rating', INSTRUMENT_ACS, 'Instrument Rating – Airplane (FAA-S-ACS-8C)',
  'Use FAA-S-ACS-8C to review the Instrument Rating task areas, including IFR planning, flight by reference to instruments, and instrument procedures.');
const commercial = legacyGuide('commercial', 'Commercial Pilot', COMMERCIAL_ACS, 'Commercial Pilot for Airplane Category',
  'Use the Commercial Pilot Airplane ACS to review the knowledge, risk management, and skill areas for the class you are seeking.');

export function PrivatePreparationPage() { return <PreparationWorkspace key="private-pilot" guide={directGuide} />; }
export function InstrumentPreparationPage() { return <PreparationWorkspace key="instrument" guide={instrument} />; }
export function CommercialPreparationPage() { return <PreparationWorkspace key="commercial" guide={commercial} />; }

const briefing = [
  ['After confirmation', 'Reserve your aircraft, review the assigned briefing, and confirm the date, time and meeting location. An appointment request is not a confirmation.'],
  ['About 7 days before', 'Aim to complete the applicable IACRA application and have your recommending instructor review and sign it as required.'],
  ['Before test day', 'Review your applicable endorsements, the aircraft’s signed maintenance records, weather and aircraft availability. Update calculations for the actual conditions.'],
];

export function PreparationCenter() {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const hash = location.hash.slice(1);
    const destination = Object.prototype.hasOwnProperty.call(legacy, hash) ? legacy[hash] :
      hash.startsWith('private-pilot-') && guideSections.some(section => `private-pilot-${section.id}` === hash) ? `private-pilot#${hash}` : '';
    if (destination) void navigate(`${guidePrefix}${destination}`, { replace: true });
  }, [location.hash, navigate]);

  return <div className="min-h-screen bg-[#faf9f5] text-slate-800">
    <header className="bg-[#0f2034] text-white">
      <div className={`${siteWidth} py-10 sm:py-16`}>
        <p className="text-sm font-semibold tracking-widest text-emerald-200">CHECKRIDE RESOURCES</p>
        <h1 className="mt-2 font-display text-4xl tracking-tight sm:text-6xl">Preparation Center</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-200">Choose your certificate or rating, review the requirements with your instructor, and use the checklist at your own pace. No account or advance document submission is required.</p>
      </div>
    </header>
    <div className={`${siteWidth} space-y-9 py-7 sm:py-10`}>
      <section id="rating-checklists" aria-labelledby="prep-ratings" className="scroll-mt-24">
        <h2 id="prep-ratings" className="font-display text-3xl text-slate-950">Choose your guide</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {prepRatings.map(({ key, title, label, description }) => <Link to={`${guidePrefix}${key}`} key={key}
            className={`group flex min-h-44 flex-col rounded-lg border p-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800 ${key === 'private-pilot' ? 'border-emerald-700 bg-emerald-50' : 'border-stone-300 bg-white hover:border-emerald-700'}`}>
            <p className="text-sm font-semibold text-emerald-900">{label}</p>
            <h3 className="mt-2 flex items-center justify-between gap-2 font-display text-2xl text-slate-950"><span>{title}</span><ArrowRight size={19} className="shrink-0 text-emerald-900" aria-hidden="true" /></h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{description}</p>
          </Link>)}
        </div>
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section id="preparation-timeline" className="scroll-mt-24 rounded-lg border border-stone-300 bg-white p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl text-slate-950"><ClipboardCheck size={22} aria-hidden="true" className="text-emerald-800" /> Shared preparation timeline</h2>
          <ol className="mt-3 divide-y divide-stone-200">{briefing.map(([when, what]) => <li key={when} className="py-3 text-sm"><strong className="block text-emerald-950">{when}</strong><p className="mt-1 leading-relaxed">{what}</p></li>)}</ol>
          <Link className={secondaryLink} to="/schedule">Check Availability</Link>
        </section>
        <section aria-labelledby="resources-heading" className="rounded-lg border border-stone-300 bg-white p-5 sm:p-6">
          <h2 id="resources-heading" className="flex items-center gap-2 font-display text-2xl text-slate-950"><Bookmark size={21} aria-hidden="true" className="text-emerald-800" /> Before test day</h2>
          {[
            ['required-documents', 'Documents and endorsements', 'Bring your applicable pilot certificate, identification, medical qualification and signed training records. Follow your rating guide for conditional documents.'],
            ['flight-planning', 'Flight planning', PRACTICAL_TEST_FLIGHT_PLANNING],
            ['day-of-test', 'What to expect', `${INITIAL_PRIVATE_DURATION} Arrive about 15 minutes early unless instructed otherwise.`],
          ].map(([id, title, desc]) => <div key={id} id={id} className="mt-3 scroll-mt-24 border-t border-stone-200 pt-3 text-sm"><h3 className="font-semibold text-slate-950">{title}</h3><p className="mt-1 leading-relaxed">{desc}</p></div>)}
          <div className="mt-2 flex flex-wrap gap-x-4"><Link to="/faq#booking-policies" className={textLink}>Payment & booking policies</Link><Link to="/references" className={textLink}>FAA references</Link><Link to="/debrief-digest" className={textLink}>Debrief Digest</Link></div>
        </section>
      </div>
      <section id="meeting-location" className="scroll-mt-24 rounded-lg border border-stone-300 bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-3xl text-slate-950"><MapPin size={23} aria-hidden="true" className="shrink-0 text-emerald-800" /> Where to meet on test day</h2>
        <p className="mt-2 text-sm">{EXAMINER_LOCATION} Follow your individual appointment briefing if it specifies a different location.</p>
        <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
          <div className="space-y-3 text-sm leading-relaxed">
            <p><strong>Practical test meeting location:</strong><br /> Main Terminal Building, Westerly State Airport (WST)<br />56 Airport Road, Westerly, RI 02891</p>
            <p><strong>Office address:</strong> 58 Airport Road, Westerly, RI 02891. This is distinct from the terminal meeting location.</p>
            <p>At WST, transient aircraft parking is on the ramp in front of the terminal in spaces marked “T.” Enter through the door on the left marked “General Aviation”; the conference room is inside.</p>
            <a href="mailto:RyanGauthierDPE@gmail.com" className={primaryLink}>Contact Ryan with questions</a>
          </div>
          <figure>
            <ImageWithFallback src={airportMap} alt="Westerly State Airport transient parking and terminal entrance" loading="lazy" className="w-full rounded-md border border-stone-200" />
            <figcaption className="mt-2 text-sm">Yellow box: transient parking. Green line: path to the terminal entrance.</figcaption>
          </figure>
        </div>
      </section>
    </div>
  </div>;
}
