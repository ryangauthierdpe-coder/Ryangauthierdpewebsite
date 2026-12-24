import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, CalendarCheck, ClipboardCheck, Plane, Plus } from 'lucide-react';
import { ContactModal } from './contact-modal';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { primaryLink, secondaryLink, siteWidth, textLink } from './site-ui';
import { BAE_SERVICES } from '../supabase/functions/server/bae-services';
import { SERVICE_GROUPS } from '../supabase/functions/server/scheduling';
import { RETEST_POLICY } from '../retest-policy';
import { EXAMINER_LOCATION } from '../site-metadata';
import heroImage from '../../../assets/dpe-hero.webp';
import examinerImage from '../../../assets/dpe-examiner.webp';
import logo from '../../../assets/d0ddd2463241120a30a55bfb7d41b4a075838de5.png';

const stats = [['20,000+', 'Total flight hours'], ['10,000+', 'Dual instruction hours'], ['23+', 'Years of experience']];
const steps = [
  { title: 'Choose your service', description: 'Compare practical tests and administrative services, including fees and appointment options.', icon: Plane, href: '/#services-section' },
  { title: 'Request an appointment', description: 'See live availability and send a request. Wait for written confirmation before making plans.', icon: CalendarCheck, href: '/schedule' },
  { title: 'Prepare for your test', description: 'Use the preparation timeline, rating checklists, and FAA resources to plan your checkride.', icon: ClipboardCheck, href: '/preparation' },
];
const adminNotes: Record<string, string[]> = {
  "foreign": [
    "Issuance of Private pilot certificates and ratings at the private pilot certification level on the basis of the applicant's foreign license qualification in accordance with § 61.75.",
    "Issuance of a private pilot, commercial pilot, or ATP certificate on the basis of a Bilateral Aviation Safety Agreement (BASA) Implementation Procedures for Licensing (IPL) in accordance with § 61.71(c).",
    "Conversion of a European Union Part-Flight Crew Licensing (EU Part-FCL) pilot license to an FAA pilot certificate using the FAA/European Union Aviation Safety Agency (EASA) Technical Implementation Procedures—Licensing (TIP-L). Certificates issued will be at the private pilot certification level.",
    "Requires a VALID Foreign Verification Letter"
  ],
  "military": [
    "Issuance of Commercial Pilot Certificates and ratings to qualified military pilot applicants as authorized (e.g., § 61.73).",
    "Issue or upgrade pilot certificates bearing type ratings based on the applicant's military pilot qualifications.",
    "Issuance of a flight instructor certificate and appropriate ratings from current and former U.S. military instructor pilots or U.S. military pilot examiners who meet the eligibility requirements as set forth in § 61.73(g) and 61.199(a)3."
  ],
  "cfi-renewal": [
    "Administrative validation of flight instructor recent experience in accordance with 14 CFR § 61.197(b)(2), where a practical test is not required. This includes renewal of unexpired flight instructor certificates issued before December 1, 2024, when applicable."
  ],
  "ground-instructor": [
    "Issuance of a ground instructor certificate for the basic, advanced, or instrument ratings, as per § 61.213."
  ]
};
const cancellationGrounds = ["Missing or incomplete training documentation", "Training requirements not satisfied", "Pre-existing aircraft airworthiness discrepancies", "Experience requirements not met", "Eligibility requirements not met"];
const currency = (fee: number) => `$${fee.toLocaleString('en-US')}`;
const shortName = (name: string) => name.replace(/^(Private Pilot|Commercial Pilot|Instrument Rating) - /, '');
const practicalReferences: Record<string, string> = {
  'pp-initial-asel': '§ 61.109(a)', 'pp-initial-amel': '§ 61.109(b)', 'pp-added-class': '§ 61.63',
  'ir-airplane': '§ 61.65', 'cp-initial-asel': '§ 61.129(a)', 'cp-initial-amel': '§ 61.129(b)', 'cp-added-class': '§ 61.63',
};

export function HomePage() {
  const [contactSubject, setContactSubject] = useState('');
  return <div className="bg-[#faf9f5] text-slate-900">
    <ContactModal isOpen={Boolean(contactSubject)} onClose={() => setContactSubject('')} subject={contactSubject} />
    <section className="border-b border-slate-800 bg-[#0f2034] text-white">
      <div className={`${siteWidth} grid items-center gap-6 py-7 sm:gap-8 sm:py-10 md:grid-cols-[1.1fr_1fr] lg:gap-10 lg:py-14`}>
        <div className="min-w-0">
          <ImageWithFallback src={logo} alt="Ryan Gauthier DPE winged emblem" className="-ml-2 h-auto w-[7.25rem] object-contain lg:w-32" width="128" height="85" />
          <p className="mt-2 text-sm font-semibold text-emerald-200">Boston FSDO: EA-61</p>
          <h1 className="mt-2 max-w-xl text-balance font-display text-[clamp(1.85rem,4.2vw,3.35rem)] leading-[1.14] tracking-tight">FAA Practical Tests and Administrative Services</h1>
          <p className="mt-4 font-semibold text-white sm:text-lg">Ryan Gauthier · FAA Designated Pilot Examiner</p>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-200 sm:text-base">{EXAMINER_LOCATION}</p>
          <div className="mt-5 flex flex-wrap gap-2.5 sm:mt-6">
            <Link to="/schedule" className={primaryLink}>Check Availability <ArrowRight aria-hidden="true" size={18} /></Link>
            <Link to="/preparation" className="inline-flex min-h-11 items-center rounded-md px-2 py-2.5 text-sm font-semibold text-white underline decoration-slate-400 underline-offset-4 hover:decoration-white">Prepare for Your Checkride</Link>
          </div>
        </div>
        <figure className="relative aspect-[16/9] min-w-0 overflow-hidden rounded-lg bg-slate-800 md:aspect-[5/6] lg:aspect-[6/5]">
          <ImageWithFallback src={heroImage} alt="Flight instruments in an aircraft cockpit" fetchPriority="high" className="h-full w-full object-cover object-[50%_48%]" />
        </figure>
      </div>
    </section>
    <section aria-label="Examiner experience" className="border-b border-stone-200 bg-white">
      <dl className={`${siteWidth} grid grid-cols-3 divide-x divide-stone-200 py-3 sm:py-5`}>
        {stats.map(([value,label]) => <div key={label} className="grid content-start gap-1 px-1 py-2 text-center sm:px-3"><dt className="row-start-2 text-sm leading-snug text-slate-700">{label}</dt><dd className="row-start-1 font-display text-[clamp(1rem,3vw,1.5rem)] text-emerald-900">{value}</dd></div>)}
      </dl>
    </section>
    <section className={`${siteWidth} py-12 sm:py-16`}>
      <p className="text-sm font-semibold text-emerald-800">From scheduling to test day</p>
      <h2 className="mt-2 font-display text-3xl text-slate-950">How it works</h2>
      <ol className="mt-5 grid gap-x-6 gap-y-2 md:grid-cols-3">
        {steps.map(({title,description,icon:Icon,href},i) => <li key={title} className="border-t border-stone-200 pt-4">
          <div className="flex items-center justify-between text-emerald-800"><Icon aria-hidden="true" size={23}/><span className="text-sm font-semibold">0{i+1}</span></div><h3 className="mt-4 text-lg font-semibold">{title}</h3><p className="mt-2 leading-relaxed text-slate-700">{description}</p><Link className={textLink} to={href}>{title}<ArrowRight aria-hidden="true" size={15}/></Link>
        </li>)}
      </ol>
    </section>
    <section id="services-section" className="scroll-mt-20 border-y border-stone-200 bg-[#f2f0e9]">
      <div className={`${siteWidth} space-y-9 py-12 sm:py-16`}>
        <div><p className="text-sm font-semibold text-emerald-800">Services & fees</p><h2 className="mt-2 font-display text-3xl text-slate-950">Practical tests</h2><p className="mt-3 max-w-2xl text-slate-700">Choose your certificate or rating to see available appointments. For a practical test away from WST, contact Ryan to discuss arrangements.</p></div>
        <div className="grid items-stretch gap-4 md:grid-cols-3">{SERVICE_GROUPS.slice(0,3).map(({label,items}) => <article key={label} className="rounded-lg border border-stone-200 bg-white p-5">
          <h3 className="font-display text-xl">{label.replace(' Certificate','')}</h3><ul className="mt-4 divide-y divide-stone-200">{items.map(service => <li key={service.id}>
            <Link to={`/schedule?service=${service.id}`} className="flex min-h-14 items-center justify-between gap-3 py-3 text-sm font-semibold text-slate-800 hover:text-emerald-900 hover:underline"><span>{shortName(service.name)}<span className="block font-normal text-slate-600">{practicalReferences[service.id]}</span></span><span className="flex shrink-0 items-center gap-2 text-emerald-800">{'fee' in service ? currency(service.fee) : 'On review'}<ArrowRight size={15} aria-hidden="true"/></span></Link>
          </li>)}</ul>
        </article>)}</div>
        <div className="grid gap-3 md:grid-cols-2">
          <details className="rounded-lg border border-stone-200 bg-white px-5"><summary className="min-h-12 cursor-pointer py-3 font-semibold">Retest fees and continuations</summary><ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">{RETEST_POLICY.map(rule => <li key={rule}>{rule}</li>)}</ul><div className="flex flex-wrap gap-x-4 pb-2">{SERVICE_GROUPS[3].items.map(service => <Link key={service.id} to={`/schedule?service=${service.id}`} className={textLink}>{service.name}</Link>)}</div></details>
          <details className="rounded-lg border border-stone-200 bg-white px-5"><summary className="min-h-12 cursor-pointer py-3 font-semibold">Cancellation and payment policies</summary><div className="space-y-2 pb-5 text-sm text-slate-700"><p>A $200 cancellation fee applies when a practical test must be cancelled for the reasons listed in the policy.</p><ul className="list-disc pl-5">{cancellationGrounds.map(reason=><li key={reason}>{reason}</li>)}</ul><Link to="/faq#booking-policies" className={textLink}>Read the complete policies</Link></div></details>
        </div>
        <div><h2 className="font-display text-3xl">Administrative services</h2><p className="mt-3 max-w-2xl text-slate-700">Remote Technology is available only for eligible services, subject to applicable FAA requirements and IACRA processing.</p></div>
        <div className="divide-y divide-stone-200 overflow-hidden rounded-lg border border-stone-200 bg-white">
          <div className="hidden grid-cols-[2fr_1fr_auto] items-center gap-5 bg-[#f7f5ef] px-5 py-3 text-sm font-semibold md:grid"><span>Service</span><span>Appointment options</span><span>Processing fee</span></div>
          {SERVICE_GROUPS[4].items.map(service => <details key={service.id} className="group">
            <summary className="grid cursor-pointer list-none gap-2 px-5 py-4 hover:bg-stone-50 md:grid-cols-[2fr_1fr_auto] md:items-center md:gap-5 [&::-webkit-details-marker]:hidden">
              <span className="flex gap-2 font-semibold"><Plus className="mt-1 shrink-0 text-emerald-800 group-open:rotate-45" size={16} aria-hidden="true" />{service.name}</span>
              <span className="text-sm text-slate-700">{BAE_SERVICES.find(item => item.id === service.id)?.appointment ?? ('remote' in service && service.remote ? 'In person or RT eligible' : 'In person')}</span><span className="font-semibold text-emerald-900">{'fee' in service ? currency(service.fee) : 'On review'}</span>
            </summary>
            <div className="space-y-3 px-5 pb-5 text-sm leading-relaxed text-slate-700 md:pl-11">
              {adminNotes[service.id]?.map(note => <p key={note}>{note}</p>)}
              {BAE_SERVICES.find(item => item.id === service.id)?.note && <p>{BAE_SERVICES.find(item => item.id === service.id)?.note}</p>}
              <div className="flex flex-wrap gap-3"><Link className={secondaryLink} to={`/schedule?service=${service.id}`}>Check availability</Link><button type="button" onClick={() => setContactSubject(`${service.name} Inquiry`)} className={textLink}>Contact Ryan</button></div>
            </div>
          </details>)}
        </div>
        <p className="text-sm text-slate-700">Need a service not listed? <a className={textLink} href="https://designee.faa.gov/designeeLocator">Find an examiner in the FAA Designee Locator</a>.</p>
      </div>
    </section>
    <section className={`${siteWidth} grid items-center gap-8 py-12 sm:py-16 md:grid-cols-2`}>
      <figure className="aspect-[4/3] overflow-hidden rounded-lg bg-stone-200"><ImageWithFallback className="size-full object-cover" src={examinerImage} alt="Ryan Gauthier with a pilot applicant" loading="lazy" /></figure>
      <div><p className="text-sm font-semibold text-emerald-800">Meet your examiner</p><h2 className="mt-2 font-display text-3xl">Ryan Gauthier</h2><p className="mt-4 max-w-lg leading-relaxed text-slate-700">I conduct fair, thorough practical tests in accordance with FAA regulations and the applicable Airman Certification Standards, with a focus on safety, proficiency, and sound aeronautical decision-making.</p><div className="mt-5 flex flex-wrap gap-3"><Link className={secondaryLink} to="/about">About Ryan</Link><button type="button" className={textLink} onClick={() => setContactSubject('General Inquiry')}>Contact Ryan</button></div></div>
    </section>
  </div>;
}
