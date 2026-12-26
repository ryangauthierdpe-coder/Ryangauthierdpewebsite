import { useEffect } from 'react';
import { ArrowRight, CalendarCheck, ClipboardCheck, MapPin, Plane, Route } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { EXAMINER, examinerEmail, EXAMINER_LOCATION } from '../site-metadata';
import { APPOINTMENT_LABELS, BOOKING_POLICIES } from '../booking-copy';
import { MEETING_LOCATION, PREPARATION_CENTER, preparationGuides, publicResources } from '../applicant-links';
import airportMap from '../../../assets/dpe-wst-parking.webp';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { primaryLink, secondaryLink, siteWidth, textLink } from './site-ui';
import { EXAMINER_FLIGHT_PLANNING, INITIAL_PRIVATE_DURATION, PREPARATION_PRIVACY } from './preparation-shared';
import { ADMIN_LOCATION_POLICY } from '../appointment-policy';

const prepRatings = [
  { key: 'private-pilot', title: 'Private Pilot', description: 'Comprehensive eligibility, aeronautical experience, endorsements, aircraft airworthiness, flight planning, and practical test preparation.' },
  { key: 'instrument', title: 'Instrument Rating', description: 'Pathway-specific eligibility, IFR experience, endorsements, aircraft and equipment suitability, flight planning, and test-day preparation.' },
  { key: 'commercial', title: 'Commercial Pilot', description: 'Initial and additional-rating pathways, aeronautical experience, endorsements, aircraft records, flight planning, and test-day preparation.' },
] as const;

const guidePrefix = `${PREPARATION_CENTER}/`;
const legacy: Record<string, string> = { 'private-pilot': 'private-pilot', 'instrument-rating': 'instrument', 'commercial-pilot': 'commercial' };

const briefing = [
  [CalendarCheck, 'After Confirmation', 'Reserve your aircraft and verify the date, time, and meeting location in your written confirmation.'],
  [Route, 'Approximately 10 Days Before', 'Expect your personalized practical test scenario, if one is required.'],
  [ClipboardCheck, 'About a Week Before', 'Aim to complete IACRA, as applicable, and review the preparation guide with your instructor.'],
  [Plane, 'Before Test Day', 'Verify documents, endorsements, and aircraft records. Complete flight planning and review weather and aircraft suitability.'],
] as const;
const essentials = [
  ['arrival', 'Arrival', 'Arrive approximately 15 minutes early, unless otherwise instructed.'],
  ['duration', 'Duration', INITIAL_PRIVATE_DURATION],
  ['required-documents', 'Documents', 'Bring all applicable materials identified in your preparation guide.'],
  ['advance-submissions', 'Advance Submissions', 'You do not need to send Ryan completed preparation checklists, logbooks, endorsements, aircraft records, or flight planning in advance. Complete the applicable FAA application and follow any service-specific administrative instructions.'],
] as const;

export function PreparationCenter() {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const hash = location.hash.slice(1);
    if (Object.prototype.hasOwnProperty.call(legacy, hash)) {
      void navigate(`${guidePrefix}${legacy[hash]}`, { replace: true });
    } else if (hash.startsWith('private-pilot-')) {
      let active = true;
      void import('./private-pilot-guide-content').then(({ guideSections }) => {
        if (active && guideSections.some(section => `private-pilot-${section.id}` === hash)) {
          void navigate(`${guidePrefix}private-pilot#${hash}`, { replace: true });
        }
      });
      return () => { active = false; };
    }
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
      <section id="preparation-timeline" className="scroll-mt-24" aria-labelledby="timeline-heading">
        <h2 id="timeline-heading" className="font-display text-3xl text-slate-950">Preparing for Your Practical Test</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{briefing.map(([Icon, when, what], i) =>
          <li key={when} className={`rounded-lg border p-4 ${i === 1 ? 'border-emerald-700 bg-emerald-50' : 'border-stone-300 bg-white'}`}>
            <span aria-hidden="true" className="flex items-center gap-2 font-semibold text-emerald-900"><Icon size={20} /> {String(i + 1).padStart(2, '0')}</span>
            <h3 className="mt-2 font-semibold text-slate-950">{when}</h3><p className="mt-1 text-sm leading-relaxed">{what}</p>
          </li>)}</ol>
        <p className="mt-3 rounded-md border-l-4 border-emerald-700 bg-white px-4 py-3 text-sm leading-relaxed">For shorter-notice appointments, I’ll send it as soon as practical. If you haven’t received it by one week before your test, please <a href={examinerEmail()} className="font-semibold text-emerald-900 underline focus-visible:outline-2">contact me</a>.</p>
        <div className="mt-2 flex flex-wrap gap-x-4"><Link className={secondaryLink} to={publicResources.schedule}>{APPOINTMENT_LABELS.availability}</Link><Link className={textLink} to={MEETING_LOCATION}>View Meeting Location</Link></div>
      </section>
      <section id="flight-planning" aria-labelledby="flight-planning-heading" className="scroll-mt-24">
        <h2 id="flight-planning-heading" className="font-display text-2xl text-slate-950">Flight Planning</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1.35fr]">
          <article className="rounded-lg border border-stone-300 bg-white p-5">
            <h3 className="font-semibold text-slate-950">Assigned Cross-Country Scenario</h3>
            <p className="mt-2 text-sm leading-relaxed">Use the passengers, baggage, destination, and planning assumptions in your personalized assignment.</p>
          </article>
          <article className="rounded-lg bg-[#0f2034] p-5 text-white">
            <h3 className="font-semibold">Actual Practical Test Flight — Examiner Loading Information</h3>
            <dl className="mt-4 flex flex-wrap items-end gap-x-7 gap-y-3">
              <div><dt className="text-sm text-emerald-200">Examiner Weight</dt><dd className="font-display text-5xl font-bold tabular-nums">{EXAMINER_FLIGHT_PLANNING.weightLbs} <span className="text-xl">lbs</span></dd></div>
              <div><dt className="text-sm text-emerald-200">Examiner Equipment</dt><dd className="text-lg font-semibold">Headset only</dd></div>
            </dl>
            <p className="mt-3 text-sm">{EXAMINER_FLIGHT_PLANNING.baggage.replace('baggage', 'examiner baggage')}</p>
            <p className="mt-3 border-t border-slate-600 pt-3 text-sm leading-relaxed text-slate-200">Use these figures for weight-and-balance calculations for the actual practical test flight with Ryan, not the hypothetical assigned scenario.</p>
          </article>
        </div>
      </section>
      <section id="day-of-test" aria-labelledby="resources-heading" className="scroll-mt-24 rounded-lg border border-stone-300 bg-white p-5 sm:p-6">
        <h2 id="resources-heading" className="font-display text-2xl text-slate-950">Test-Day Essentials</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">{essentials.map(([id, title, desc]) => <div key={id} id={id} className="scroll-mt-24 rounded-md bg-stone-50 p-3 text-sm"><dt className="font-semibold text-slate-950">{title}</dt><dd className="mt-1 leading-relaxed">{desc}</dd></div>)}</dl>
        <nav aria-label="Related preparation resources" className="mt-2 flex flex-wrap gap-x-4"><Link to={BOOKING_POLICIES} className={textLink}>Payment & Booking Policies</Link><Link to={publicResources.faq} className={textLink}>Frequently Asked Questions</Link><Link to={publicResources.references} className={textLink}>FAA Reference Library</Link><Link to={publicResources.digest} className={textLink}>Debrief Digest</Link></nav>
      </section>
      <section id="meeting-location" className="scroll-mt-24 rounded-lg border border-stone-300 bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-3xl text-slate-950"><MapPin size={23} aria-hidden="true" className="shrink-0 text-emerald-800" /> Where to Meet on Test Day</h2>
        <p className="mt-2 text-sm">{EXAMINER_LOCATION} Follow the meeting instructions in your written confirmation.</p>
        <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
          <div className="space-y-3 text-sm leading-relaxed">
            <p><strong>Practical Test Meeting Location at WST:</strong><br />{EXAMINER.testTerminal}, {EXAMINER.base}<br />{EXAMINER.testAddress}</p>
            <p>{ADMIN_LOCATION_POLICY} The office is distinct from the practical test meeting location.</p>
            <p>At WST, transient aircraft parking is on the ramp in front of the terminal in spaces marked “T.” Enter through the door on the left marked “General Aviation”; the conference room is inside.</p>
            <a href={examinerEmail()} className={primaryLink}>Contact Ryan with Questions</a>
          </div>
          <figure>
            <ImageWithFallback src={airportMap} alt="Westerly State Airport transient parking and terminal entrance" width={1064} height={793} loading="lazy" decoding="async" className="w-full rounded-md border border-stone-200" />
            <figcaption className="mt-2 text-sm">Yellow box: transient parking. Green line: path to the terminal entrance.</figcaption>
          </figure>
        </div>
      </section>
    </div>
  </div>;
}
