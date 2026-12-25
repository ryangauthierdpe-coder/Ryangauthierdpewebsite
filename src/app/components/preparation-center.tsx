import { useEffect } from 'react';
import { ArrowRight, Bookmark, ClipboardCheck, MapPin } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { COMMERCIAL_ACS, INSTRUMENT_ACS, PRIVATE_ACS, PRIVATE_ACS_TITLE } from '../official-references';
import { EXAMINER, examinerEmail, EXAMINER_LOCATION } from '../site-metadata';
import { APPOINTMENT_LABELS, BOOKING_POLICIES } from '../booking-copy';
import { MEETING_LOCATION, PREPARATION_CENTER, preparationGuides, publicResources } from '../applicant-links';
import airportMap from '../../../assets/3d0596824d53551a76219554a0024979bae2da40.png';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { guideSections, privatePilotTitle } from './private-pilot-guide-content';
import { PreparationWorkspace, type Guide } from './preparation-workspace';
import { primaryLink, secondaryLink, siteWidth, textLink } from './site-ui';
import { INITIAL_PRIVATE_DURATION, PRACTICAL_TEST_FLIGHT_PLANNING, PREPARATION_INTAKE, PREPARATION_PRIVACY } from './preparation-shared';
import { instrumentAcsLabel, instrumentSections, instrumentTitle } from './instrument-guide-content';
import { commercialAcsLabel, commercialSections, commercialTitle } from './commercial-guide-content';
import { ADMIN_LOCATION_POLICY, TRAVEL_POLICY } from '../appointment-policy';

const prepRatings = [
  { key: 'private-pilot', title: 'Private Pilot', description: 'Comprehensive eligibility, aeronautical experience, endorsements, aircraft airworthiness, flight planning, and practical test preparation.' },
  { key: 'instrument', title: 'Instrument Rating', description: 'Pathway-specific eligibility, IFR experience, endorsements, aircraft and equipment suitability, flight planning, and test-day preparation.' },
  { key: 'commercial', title: 'Commercial Pilot', description: 'Initial and additional-rating pathways, aeronautical experience, endorsements, aircraft records, flight planning, and test-day preparation.' },
] as const;

const guidePrefix = `${PREPARATION_CENTER}/`;
const legacy: Record<string, string> = { 'private-pilot': 'private-pilot', 'instrument-rating': 'instrument', 'commercial-pilot': 'commercial' };
const directGuide: Guide = { rating: 'private-pilot', short: 'Private Pilot', title: privatePilotTitle, sections: guideSections, acs: PRIVATE_ACS, acsLabel: PRIVATE_ACS_TITLE };

const instrument: Guide = { rating: 'instrument', short: 'Instrument Rating', title: instrumentTitle, sections: instrumentSections, acs: INSTRUMENT_ACS, acsLabel: instrumentAcsLabel };
const commercial: Guide = { rating: 'commercial', short: 'Commercial Pilot', title: commercialTitle, sections: commercialSections, acs: COMMERCIAL_ACS, acsLabel: commercialAcsLabel };

export function PrivatePreparationPage() { return <PreparationWorkspace key="private-pilot" guide={directGuide} />; }
export function InstrumentPreparationPage() { return <PreparationWorkspace key="instrument" guide={instrument} />; }
export function CommercialPreparationPage() { return <PreparationWorkspace key="commercial" guide={commercial} />; }

const briefing = [
  [APPOINTMENT_LABELS.confirmed, 'After you receive written confirmation, reserve your aircraft and verify the date, time, and meeting location. Review the assigned briefing when you receive it.'],
  ['About 7 Days Before', 'Aim to complete the applicable IACRA application and have your recommending instructor review and sign it as required.'],
  ['Before Test Day', 'Review your applicable endorsements, the aircraft’s signed maintenance records, weather and aircraft availability. Update calculations for the actual conditions.'],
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
        <p className="text-sm font-semibold tracking-widest text-emerald-200">Checkride Resources</p>
        <h1 className="mt-2 font-display text-4xl tracking-tight sm:text-6xl">Preparation Center</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-200">{PREPARATION_PRIVACY}</p>
      </div>
    </header>
    <div className={`${siteWidth} space-y-9 py-7 sm:py-10`}>
      <section id="rating-checklists" aria-labelledby="prep-ratings" className="scroll-mt-24">
        <h2 id="prep-ratings" className="font-display text-3xl text-slate-950">Choose Your Guide</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {prepRatings.map(({ key, title, description }) => <Link to={preparationGuides[key].href} key={key}
            className={`group flex min-h-44 flex-col rounded-lg border p-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800 ${key === 'private-pilot' ? 'border-emerald-700 bg-emerald-50' : 'border-stone-300 bg-white hover:border-emerald-700'}`}>
            <p className="text-sm font-semibold text-emerald-900">Full Interactive Guide</p>
            <h3 className="mt-2 flex items-center justify-between gap-2 font-display text-2xl text-slate-950"><span>{title}</span><ArrowRight size={19} className="shrink-0 text-emerald-900" aria-hidden="true" /></h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{description}</p>
          </Link>)}
        </div>
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
        <section id="preparation-timeline" className="scroll-mt-24 rounded-lg border border-stone-300 bg-white p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl text-slate-950"><ClipboardCheck size={22} aria-hidden="true" className="text-emerald-800" /> Shared Preparation Timeline</h2>
          <ol className="mt-3 divide-y divide-stone-200">{briefing.map(([when, what]) => <li key={when} className="py-3 text-sm"><strong className="block text-emerald-950">{when}</strong><p className="mt-1 leading-relaxed">{what}</p></li>)}</ol>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link className={secondaryLink} to={publicResources.schedule}>{APPOINTMENT_LABELS.availability}</Link>
            <Link className={textLink} to={MEETING_LOCATION}>View Meeting Location</Link>
          </div>
        </section>
        <section aria-labelledby="resources-heading" className="rounded-lg border border-stone-300 bg-white p-5 sm:p-6">
          <h2 id="resources-heading" className="flex items-center gap-2 font-display text-2xl text-slate-950"><Bookmark size={21} aria-hidden="true" className="text-emerald-800" /> Before Test Day</h2>
          {[
            ['required-documents', 'Documents and Endorsements', 'Bring your applicable pilot certificate, identification, medical qualification and signed training records. Follow your rating guide for conditional documents.'],
            ['flight-planning', 'Flight Planning', PRACTICAL_TEST_FLIGHT_PLANNING],
            ['day-of-test', 'What to Expect', `${INITIAL_PRIVATE_DURATION} Arrive about 15 minutes early unless instructed otherwise.`],
          ].map(([id, title, desc]) => <div key={id} id={id} className="mt-3 scroll-mt-24 border-t border-stone-200 pt-3 text-sm"><h3 className="font-semibold text-slate-950">{title}</h3><p className="mt-1 leading-relaxed">{desc}</p></div>)}
          <p className="mt-3 border-t border-stone-200 pt-3 text-sm leading-relaxed">{PREPARATION_INTAKE}</p>
          <nav aria-label="Related preparation resources" className="mt-2 flex flex-wrap gap-x-4"><Link to={BOOKING_POLICIES} className={textLink}>Payment & Booking Policies</Link><Link to={publicResources.faq} className={textLink}>Frequently Asked Questions</Link><Link to={publicResources.references} className={textLink}>FAA Reference Library</Link><Link to={publicResources.digest} className={textLink}>Debrief Digest</Link></nav>
        </section>
      </div>
      <section id="meeting-location" className="scroll-mt-24 rounded-lg border border-stone-300 bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-3xl text-slate-950"><MapPin size={23} aria-hidden="true" className="shrink-0 text-emerald-800" /> Where to Meet on Test Day</h2>
        <p className="mt-2 text-sm">{TRAVEL_POLICY} Follow the location in your written confirmation.</p>
        <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
          <div className="space-y-3 text-sm leading-relaxed">
            <p><strong>Practical Test Meeting Location at WST:</strong><br />{EXAMINER.testTerminal}, {EXAMINER.base}<br />{EXAMINER.testAddress}</p>
            <p>{ADMIN_LOCATION_POLICY} The office is distinct from the practical test meeting location.</p>
            <p>At WST, transient aircraft parking is on the ramp in front of the terminal in spaces marked “T.” Enter through the door on the left marked “General Aviation”; the conference room is inside.</p>
            <a href={examinerEmail()} className={primaryLink}>Contact Ryan with Questions</a>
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
