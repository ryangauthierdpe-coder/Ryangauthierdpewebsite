import { useRef, useState, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { ArrowRight, CalendarCheck, ChevronDown, ClipboardCheck, Plane, Plus } from 'lucide-react';
import { ContactModal } from './contact-modal';
import { adminChecklists } from './admin-checklist-content';
import { AdminServiceChecklist, ForeignPilotChecklists } from './admin-service-checklist';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { secondaryLink, siteWidth, textLink } from './site-ui';
import { appointmentOptions, getService, RT_DESCRIPTION, RT_REQUIREMENTS, SERVICE_GROUPS } from '../supabase/functions/server/scheduling';
import { PRACTICAL_TEST_CREDIT_SUMMARY, RETEST_FEE_DISTINCTION, RETEST_POLICY } from '../retest-policy';
import { APPOINTMENT_LABELS, BOOKING_POLICIES, CANCELLATION_FEE_NOTICE, CANCELLATION_REASONS, RETEST_FEES_HEADING } from '../booking-copy';
import { EXAMINER, EXAMINER_INTRO } from '../site-metadata';
import { FAA_DESIGNEE_LOCATOR } from '../official-references';
import { applicantResource, serviceAnchor } from '../applicant-links';
import { ADMIN_LOCATION_POLICY } from '../appointment-policy';
import heroImage from '../../../assets/dpe-runway-hero.webp';
import heroMobile from '../../../assets/dpe-runway-hero-640.webp';
import examinerImage from '../../../assets/dpe-examiner.webp';
import logo from '../../../assets/dpe-winged-emblem.webp';
import logoCompact from '../../../assets/dpe-winged-emblem-384.webp';

const steps = [
  { title: 'Select Your Service', description: 'Select the practical test or administrative certification service you need. Review the applicable fees and service information.', action: 'View Services', icon: Plane, href: '/#services-section' },
  { title: 'Request an Appointment', description: 'Review live availability, select a date and time, and submit your appointment request. Appointments are subject to confirmation.', action: 'Check Availability', icon: CalendarCheck, href: '/schedule' },
  { title: 'Prepare for Your Appointment', description: 'Use the applicable preparation guide or administrative service checklist to review your requirements, documentation, and test-day expectations.', action: 'View Preparation Resources', icon: ClipboardCheck, href: '/preparation' },
];
const adminNotes: Record<string, string[]> = {
  "foreign": [
    "Issuance of private pilot certificates and ratings at the private pilot certification level on the basis of the applicant's foreign license qualification in accordance with § 61.75.",
    "Issuance of a private pilot, commercial pilot, or ATP certificate on the basis of a Bilateral Aviation Safety Agreement (BASA) Implementation Procedures for Licensing (IPL) in accordance with § 61.71(c).",
    "Conversion of a European Union Part-Flight Crew Licensing (EU Part-FCL) pilot license to an FAA pilot certificate using the FAA/European Union Aviation Safety Agency (EASA) Technical Implementation Procedures—Licensing (TIP-L). Certificates issued will be at the private pilot certification level.",
  ],
  "military": [
    "Issuance of commercial pilot certificates and ratings to qualified military pilot applicants as authorized (e.g., § 61.73).",
    "Issue or upgrade pilot certificates bearing type ratings based on the applicant's military pilot qualifications.",
    "Issuance of a flight instructor certificate and appropriate ratings from current and former U.S. military instructor pilots or U.S. military pilot examiners who meet the eligibility requirements as set forth in § 61.73(g) and 61.199(a)3."
  ],
  "cfi-renewal": [
    "Administrative validation of flight instructor recent experience in accordance with 14 CFR § 61.197(b)(2), where a practical test is not required. This includes renewal of unexpired flight instructor certificates issued before December 1, 2024, when applicable."
  ],
  "ground-instructor": [
    "Issuance of a ground instructor certificate for the basic, advanced, or instrument ratings, as per § 61.213."
  ],
  "sic": [
    "Addition of an aircraft type rating limited to second-in-command privileges to an FAA pilot certificate under 14 CFR § 61.55."
  ],
  "soe": [
    "Removal of the supervised operating experience limitation from an aircraft type rating issued under 14 CFR § 61.64(f)(2), after the pilot documents the experience required by § 61.64(g)."
  ],
  "remote": [
    "Initial issuance of an FAA Remote Pilot Certificate with a small unmanned aircraft systems rating under 14 CFR §§ 107.61 and 107.63. This appointment is for eligible Part 61 pilots using the initial training pathway."
  ],
  "night": [
    "Removal of the “Night Flying Prohibited” limitation from an FAA pilot certificate under 14 CFR § 61.110 after the pilot documents completion of the applicable night flight training."
  ]
};
const currency = (fee: number) => `$${fee.toLocaleString('en-US')}`;
const shortName = (name: string) => name.replace(/^(Private Pilot|Commercial Pilot|Instrument Rating) - /, '');
const practicalReferences: Record<string, string> = {
  'pp-initial-asel': '§ 61.109(a)', 'pp-initial-amel': '§ 61.109(b)', 'pp-added-class': '§ 61.63',
  'ir-airplane': '§ 61.65', 'cp-initial-asel': '§ 61.129(a)', 'cp-initial-amel': '§ 61.129(b)', 'cp-added-class': '§ 61.63',
};

export function HomePage() {
  const [contactSubject, setContactSubject] = useState('');
  const contactTrigger = useRef<HTMLButtonElement>(null);
  const openContact = (event: MouseEvent<HTMLButtonElement>, subject: string) => {
    contactTrigger.current = event.currentTarget;
    setContactSubject(subject);
  };
  const { hash } = useLocation();
  return <div className="bg-[#faf9f5] text-slate-900">
    <ContactModal isOpen={Boolean(contactSubject)} onClose={() => setContactSubject('')} subject={contactSubject} trigger={contactTrigger} />
    <section aria-labelledby="hero-name" className="relative isolate overflow-hidden border-b border-slate-800 bg-[#0b192b] text-white">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <ImageWithFallback src={heroImage} srcSet={`${heroMobile} 640w, ${heroImage} 1080w`} sizes="100vw" alt="" fetchPriority="high" width={1080} height={720} className="size-full object-cover object-[50%_35%] md:brightness-110" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,18,34,.04)_0%,rgba(7,18,34,.19)_17%,rgba(9,22,39,.88)_43%,#0b192b_87%)] md:bg-[linear-gradient(90deg,#0b192b_0%,rgba(11,25,43,.96)_18%,rgba(11,25,43,.84)_36%,rgba(11,25,43,.23)_63%,transparent_100%)]" />
        <div className="absolute inset-0 hidden bg-[linear-gradient(0deg,rgba(7,18,34,.50),transparent_30%)] md:block" />
      </div>
      <div className={`${siteWidth} flex min-h-[34rem] items-end pb-10 pt-40 sm:pb-12 md:min-h-[33rem] md:items-center md:py-16 lg:min-h-[36rem]`}>
        <div className="w-full max-w-[41rem]">
          <ImageWithFallback src={logo} srcSet={`${logoCompact} 384w, ${logo} 536w`} sizes="(min-width: 1024px) 192px, (min-width: 640px) 176px, 144px" alt="Ryan Gauthier DPE winged emblem" width="536" height="173" className="mb-5 h-auto w-36 drop-shadow-[0_5px_13px_rgba(0,0,0,.48)] sm:mb-6 sm:w-44 lg:w-48" />
          <h1 id="hero-name" className="font-display text-[clamp(2.1rem,7.7vw,4.75rem)] leading-[1.08] tracking-[-.055em] text-[#fbf8f0]">Ryan Gauthier</h1>
          <p className="mt-3 text-lg font-medium leading-snug text-white sm:text-2xl">FAA Designated Pilot Examiner</p>
          <p className="mt-2 text-sm font-semibold tracking-wide text-emerald-200">{EXAMINER.fsdo}</p>
          <div className="mt-6 flex flex-wrap gap-2.5 md:mt-8">
            <Link to="/schedule" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#fbf8f0] px-4 py-2.5 text-sm font-semibold text-[#0b192b] hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200">{APPOINTMENT_LABELS.availability} <ArrowRight aria-hidden="true" size={18} /></Link>
            <Link to="/preparation" className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-400 bg-[#0b192b]/65 px-4 py-2.5 text-sm font-semibold text-white hover:border-white hover:bg-[#0b192b] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200">Prepare for Your Checkride</Link>
          </div>
          <p className="mt-5 max-w-[37rem] text-sm leading-relaxed text-slate-200 md:mt-6">{EXAMINER_INTRO}</p>
        </div>
      </div>
    </section>
    <section className={`${siteWidth} py-12 sm:py-16`}>
      <h2 className="font-display text-3xl text-slate-950">How It Works</h2>
      <ol className="mt-5 grid gap-x-6 gap-y-2 md:grid-cols-3">
        {steps.map(({title,description,action,icon:Icon,href},i) => <li key={title} className="flex flex-col border-t border-stone-200 pt-4">
          <div className="flex items-center justify-between text-emerald-800"><Icon aria-hidden="true" size={23}/><span className="text-sm font-semibold">0{i+1}</span></div><h3 className="mt-4 text-lg font-semibold">{title}</h3>
          <p className="mb-1 mt-2 leading-relaxed text-slate-700">{description}</p>
          <Link className={`${textLink} mt-auto self-start`} to={href}>{action}<ArrowRight aria-hidden="true" size={15}/></Link>
          {i === 2 && <Link className={`${textLink} self-start`} to="/#administrative-services">Administrative Service Checklists</Link>}
        </li>)}
      </ol>
    </section>
    <section id="services-section" className="scroll-mt-20 border-y border-stone-200 bg-[#f2f0e9]">
      <div className={`${siteWidth} space-y-9 py-12 sm:py-16`}>
        <div><p className="text-sm font-semibold text-emerald-800">Services & Fees</p><h2 className="mt-2 font-display text-3xl text-slate-950">Practical Tests</h2><p className="mt-3 max-w-2xl text-slate-700">Plan to meet at the Westerly State Airport terminal, {EXAMINER.testAddress}. Choose your certificate or rating to see available appointments.</p></div>
        <div className="grid items-stretch gap-4 md:grid-cols-3">{SERVICE_GROUPS.slice(0,3).map(({label,items}) => <article key={label} className="flex flex-col rounded-lg border border-stone-200 bg-white p-5">
          <h3 className="font-display text-xl">{label.replace(' Certificate','')}</h3><ul className="mt-4 divide-y divide-stone-200">{items.map(service => <li key={service.id}>
            <Link to={`/schedule?service=${service.id}`} className="flex min-h-14 items-center justify-between gap-3 py-3 text-sm font-semibold text-slate-800 hover:text-emerald-900 hover:underline"><span>{shortName(service.name)}<span className="block font-normal text-slate-600">{practicalReferences[service.id]}</span></span><span className="flex shrink-0 items-center gap-2 text-emerald-800">{'fee' in service ? currency(service.fee) : 'On review'}<ArrowRight size={15} aria-hidden="true"/></span></Link>
          </li>)}</ul>
          <div className="mt-auto border-t border-stone-200 pt-1">
            <Link className={textLink} to={applicantResource(items[0].id).href} aria-label={`View ${applicantResource(items[0].id).label}`}>View Preparation Guide</Link>
          </div>
        </article>)}</div>
        <div className="grid gap-3 md:grid-cols-2">
          <details className="rounded-lg border border-stone-200 bg-white px-5"><summary className="min-h-12 cursor-pointer py-3 font-semibold">{RETEST_FEES_HEADING}</summary><p className="mb-2 text-sm text-slate-700">{RETEST_FEE_DISTINCTION}</p><ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">{RETEST_POLICY.map(rule => <li key={rule}>{rule}</li>)}</ul><p className="mt-2 text-sm text-slate-700">{PRACTICAL_TEST_CREDIT_SUMMARY} <Link to="/faq#practical-test-credit" className={textLink}>Read the FAA Credit Requirements</Link></p><div className="flex flex-wrap gap-x-4 pb-2">{SERVICE_GROUPS[3].items.map(service => <Link key={service.id} to={`/schedule?service=${service.id}`} className={textLink}>{service.name}</Link>)}</div></details>
          <details className="rounded-lg border border-stone-200 bg-white px-5"><summary className="min-h-12 cursor-pointer py-3 font-semibold">Cancellation and Payment Policies</summary><div className="space-y-2 pb-5 text-sm text-slate-700"><p>{CANCELLATION_FEE_NOTICE}</p><ul className="list-disc pl-5">{CANCELLATION_REASONS.map(reason=><li key={reason}>{reason}</li>)}</ul><Link to={BOOKING_POLICIES} className={textLink}>Read the Complete Policies</Link></div></details>
        </div>
        <div id="administrative-services" className="scroll-mt-24"><h2 className="font-display text-3xl">Administrative Services</h2><p className="mt-3 max-w-2xl text-slate-700">{RT_DESCRIPTION} {ADMIN_LOCATION_POLICY}</p></div>
        <div className="divide-y divide-stone-200 overflow-hidden rounded-lg border border-stone-200 bg-white">
          <div className="hidden grid-cols-[2fr_1fr_auto] items-center gap-5 bg-[#f7f5ef] px-5 py-3 text-sm font-semibold md:grid"><span>Service</span><span>Appointment Options</span><span>Processing Fee</span></div>
          {SERVICE_GROUPS[4].items.map(service => {
            const checklist = adminChecklists[service.id];
            const fee = 'fee' in service ? currency(service.fee) : 'On review';
            return <details key={service.id} id={serviceAnchor(service.id)} open={hash === `#${serviceAnchor(service.id)}` ? true : undefined} className="group scroll-mt-24">
            <summary className="grid cursor-pointer list-none gap-2 px-5 py-4 hover:bg-stone-50 md:grid-cols-[2fr_1fr_auto] md:items-center md:gap-5 [&::-webkit-details-marker]:hidden">
              <span className="flex gap-2 font-semibold">
                {checklist ? <ChevronDown className="mt-1 shrink-0 text-emerald-800 group-open:rotate-180" size={16} aria-hidden="true" /> : <Plus className="mt-1 shrink-0 text-emerald-800 group-open:rotate-45" size={16} aria-hidden="true" />}
                <span>{service.name}{checklist && <span className="mt-1 block text-sm font-medium text-emerald-800 underline underline-offset-4">View Requirements &amp; Checklist</span>}</span>
              </span>
              <span className="text-sm text-slate-700">{appointmentOptions(service.id)}</span><span className="font-semibold text-emerald-900">{fee}</span>
            </summary>
            <div className="space-y-3 px-5 pb-5 text-sm leading-relaxed text-slate-700 md:pl-11">
              <div className="max-w-3xl space-y-3">
                {adminNotes[service.id]?.map(note => <p key={note}>{note}</p>)}
                {getService(service.id)?.remote && <p>{RT_REQUIREMENTS}</p>}
              </div>
              {service.id === 'foreign' ? <ForeignPilotChecklists fee={fee} /> : checklist && <AdminServiceChecklist checklist={checklist} fee={fee} serviceId={service.id} />}
              <div className="flex flex-wrap gap-3">{!checklist && <Link className={secondaryLink} to={`/schedule?service=${service.id}`}>{APPOINTMENT_LABELS.availability}</Link>}<button type="button" aria-haspopup="dialog" onClick={event => openContact(event, `${service.name} Inquiry`)} className={textLink}>Contact Ryan</button></div>
            </div>
          </details>;
          })}
        </div>
        <p className="text-sm text-slate-700">Need a service not listed? <a className={textLink} href={FAA_DESIGNEE_LOCATOR}>Find an examiner in the FAA Designee Locator</a>.</p>
      </div>
    </section>
    <section className={`${siteWidth} grid items-center gap-8 py-12 sm:py-16 md:grid-cols-2`}>
      <figure className="aspect-[4/3] overflow-hidden rounded-lg bg-stone-200"><ImageWithFallback className="size-full object-cover" src={examinerImage} alt="Ryan Gauthier with a pilot applicant" width={960} height={1279} loading="lazy" decoding="async" /></figure>
      <div><p className="text-sm font-semibold text-emerald-800">Meet Your Examiner</p><h2 className="mt-2 font-display text-3xl">Ryan Gauthier</h2><p className="mt-4 max-w-lg leading-relaxed text-slate-700">My goal is to provide a fair, thorough, and consistent evaluation in accordance with the applicable Airman Certification Standards, while fostering a professional and supportive environment that allows applicants to demonstrate their proficiency, judgment, and commitment to safe flight.</p><div className="mt-5 flex flex-wrap gap-3"><Link className={secondaryLink} to="/about">About Ryan</Link><button type="button" aria-haspopup="dialog" className={textLink} onClick={event => openContact(event, 'General Inquiry')}>Contact Ryan</button></div></div>
    </section>
  </div>;
}
