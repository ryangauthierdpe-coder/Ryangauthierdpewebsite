import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { primaryLink, secondaryLink, siteWidth } from './site-ui';
import headshotImage from '../../../assets/869c67142a44c408f4af5b566e66e752ffe63578.png';
import cockpitImage from '../../../assets/10281e2ca80c3218bc10a843f71652a69564f84a.png';

const experience = [
  { value: '20,000+', label: 'Total Flight Hours' },
  { value: '10,000+', label: 'Hours of Flight Instruction Given' },
  { value: '23+', label: 'Years of Flying Experience' },
];

const milestones = [
  {
    period: 'Age 11',
    title: 'Where It All Began',
    paragraphs: ['I was born and raised in southeastern Connecticut and got my first introduction to aviation at age 11 through a local Aviation Career Education (ACE) Camp. No one in my family had an aviation background, and that experience sparked my lifelong passion for flying.'],
  },
  {
    period: 'High school & college',
    title: 'Becoming a Pilot',
    paragraphs: ['I earned my Private Pilot Certificate while still in high school. I went on to attend the Florida Institute of Technology, where I earned a Bachelor of Science in Aviation Management with Flight.'],
  },
  {
    period: '2008',
    title: 'Flight School Ownership',
    paragraphs: ['After college, I entered into a business partnership that led to the acquisition of my first flight school. That was the beginning of my career in aviation business ownership, flight training, and pilot development.'],
  },
  {
    period: '2012',
    title: 'Expansion into Charter Operations',
    paragraphs: ['I expanded into commercial aviation when I acquired Action Air, broadening my experience to include Part 135 air charter operations and aviation management.'],
  },
  {
    period: 'Today',
    title: 'An Active Aviation Professional',
    paragraphs: [
      'I continue to fly as a Part 135 charter pilot, oversee flight training and commercial charter operations, and serve as an FAA Designated Pilot Examiner and FAA Safety Team Representative.',
      'Over more than 20,000 hours of flying, including over 10,000 hours of flight instruction given, I’ve stayed committed to aviation safety, professional standards, and helping pilots develop at every stage of their training and careers.',
    ],
  },
];

const qualifications = [
  { title: 'Pilot & Instructor Qualifications', items: [
    'Airline Transport Pilot (ATP)',
    'Certified Flight Instructor (CFI)',
    'Certified Flight Instructor – Instrument (CFII)',
    'Multi-Engine Instructor (MEI)',
  ] },
  { title: 'Professional Roles', items: [
    'FAA Designated Pilot Examiner (DPE)',
    'Part 135 Director of Operations',
    'Part 135 Check Airman',
    'Part 135 Captain',
    'FAA Safety Team Representative',
    'Aviation Business Owner',
  ] },
];

const resources = [
  { title: 'Practical Test Preparation', description: 'Comprehensive preparation checklists and resources to help applicants prepare for their practical test.', href: '/preparation' },
  { title: 'Debrief Digest', description: 'Observations from practical tests, recurring areas of deficiency, and recommendations for developing stronger aviation fundamentals.', href: '/debrief-digest' },
  { title: 'FAA Reference Library', description: 'Access applicable regulations, Airman Certification Standards, FAA guidance, and other authoritative aviation references.', href: '/references' },
];

const sectionSpace = 'py-12 sm:py-16 lg:py-20';
const eyebrow = 'text-sm font-semibold tracking-wide text-emerald-800';
const heading = 'font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.1] tracking-[-.035em] text-[#0f2034]';
const prose = 'space-y-4 text-base leading-relaxed text-slate-700 sm:space-y-5 sm:text-lg';
const lightButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#fbf8f0] px-4 py-2.5 text-sm font-semibold text-[#0b192b] hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200';
const outlineLightButton = 'inline-flex min-h-11 items-center justify-center rounded-md border border-emerald-300 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-200';

function AvailabilityLink({ className }: { className: string }) {
  return <Link to="/schedule" className={className}>Check Availability <ArrowRight size={17} aria-hidden="true" /></Link>;
}

export function AboutPage() {
  return <div className="bg-[#faf9f5] text-slate-900">
    <header aria-labelledby="about-name" className="bg-[#f6f4ee]">
      <div className={`${siteWidth} grid items-center gap-8 py-9 sm:py-12 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-10 lg:gap-16 lg:py-14`}>
        <div>
          <p className={`${eyebrow} flex items-center gap-3`}><span aria-hidden="true" className="h-px w-8 bg-emerald-700" />Meet Your Examiner</p>
          <h1 id="about-name" className="mt-4 font-display text-[clamp(2.85rem,7vw,5.2rem)] leading-[.98] tracking-[-.055em] text-[#0b192b]">Ryan Gauthier</h1>
          <p className="mt-5 max-w-[33rem] text-base font-semibold leading-relaxed text-[#0f2034] sm:text-lg">FAA Designated Pilot Examiner <span className="px-0.5 text-emerald-800">|</span> Airline Transport Pilot <span className="px-0.5 text-emerald-800">|</span> Flight Instructor</p>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-slate-700 sm:text-xl">A career dedicated to flying, teaching, aviation safety, and developing the next generation of pilots.</p>
          <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">
            <AvailabilityLink className={primaryLink} />
            <Link to="/preparation" className={secondaryLink}>Applicant Preparation</Link>
          </div>
        </div>
        <figure className="mx-auto w-full max-w-[18rem] border border-[#c8cec3] bg-[#faf9f5] p-2 sm:max-w-[22rem] sm:p-2.5 lg:max-w-[24rem]">
          <div className="aspect-[4/5] overflow-hidden bg-stone-200">
            <ImageWithFallback src={headshotImage} alt="Portrait of Ryan Gauthier" width={839} height={1468} fetchPriority="high" className="size-full object-cover object-[center_36%]" />
          </div>
        </figure>
      </div>
    </header>

    <section aria-label="Flight experience" className="border-y border-slate-800 bg-[#0f2034] text-white">
      <dl className={`${siteWidth} grid divide-y divide-emerald-100/25 py-3 min-[540px]:grid-cols-3 min-[540px]:divide-x min-[540px]:divide-y-0 min-[540px]:py-8`}>
        {experience.map(({ value, label }) => <div key={label} className="grid grid-cols-[minmax(6.6rem,auto)_minmax(0,1fr)] items-center gap-4 py-4 min-[540px]:flex min-[540px]:flex-col min-[540px]:gap-2 min-[540px]:px-3 min-[540px]:py-2 min-[540px]:text-center">
          <dt className="order-2 leading-snug text-slate-100 sm:text-base">{label}</dt>
          <dd className="font-display text-[clamp(2.2rem,5vw,3.9rem)] leading-none tracking-[-.045em] text-emerald-200">{value}</dd>
        </div>)}
      </dl>
    </section>

    <section aria-labelledby="about-approach" className={`${siteWidth} ${sectionSpace}`}>
      <p className={eyebrow}>The examiner’s perspective</p>
      <h2 id="about-approach" className={`${heading} mt-2`}>My Approach to Practical Testing</h2>
      <div className="mt-6 grid items-start gap-8 md:mt-8 md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-16">
        <div className={prose}>
          <p>“A practical test is a snapshot of your abilities on a particular day. My goal is to create an environment where you feel comfortable, at ease, and able to perform at your best, allowing that snapshot to accurately reflect where you are in your development as a pilot.”</p>
          <p>I recognize the significant investment of time, effort, and dedication that goes into preparing for a practical test. My responsibility is to conduct a fair, consistent, and objective evaluation in accordance with the applicable Airman Certification Standards, while treating every applicant with professionalism and respect.</p>
          <p>Perfection is not the expectation. Demonstrating sound judgment, effectively managing risk, recognizing and correcting errors, and maintaining safe aircraft operation are fundamental qualities of a proficient pilot.</p>
          <p>A practical test is an important milestone, not the conclusion of one's aviation education. Regardless of the outcome, I hope every applicant walks away with valuable perspective and a renewed commitment to continued learning, proficiency, and aviation safety.</p>
        </div>
        <blockquote className="border-l-2 border-emerald-700 bg-[#edf2ec] px-5 py-6 sm:px-7 lg:px-8 lg:py-9">
          <p className="font-display text-2xl leading-snug tracking-[-.025em] text-[#0f2034] lg:text-3xl">“A practical test is a snapshot of your abilities on a particular day.”</p>
          <footer className="mt-4 text-sm font-semibold text-emerald-900">— Ryan Gauthier</footer>
        </blockquote>
      </div>
    </section>

    <section aria-labelledby="about-journey" className="border-y border-stone-200 bg-white">
      <div className={`${siteWidth} ${sectionSpace} grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.32fr)] lg:gap-16`}>
        <div className="min-w-0">
          <h2 id="about-journey" className={heading}>My Aviation Journey</h2>
          <figure className="mt-5 sm:mt-7">
            <div className="aspect-[3/2] overflow-hidden bg-stone-200">
              <ImageWithFallback src={cockpitImage} alt="Aircraft instrument panel with a sunset visible through the windscreen" width={1536} height={1024} loading="lazy" decoding="async" className="size-full object-cover" />
            </div>
          </figure>
        </div>
        <ol className="ml-1.5 border-l border-[#b8c9be]">
          {milestones.map(({ period, title, paragraphs }) => <li key={period} className="relative pb-7 pl-6 last:pb-0 sm:pl-8">
            <span aria-hidden="true" className="absolute -left-[5px] top-1.5 size-[9px] rounded-full bg-emerald-700 ring-4 ring-white" />
            <p className={eyebrow}>{period}</p>
            <h3 className="mt-1 font-display text-2xl leading-snug text-[#0f2034]">{title}</h3>
            {paragraphs.map(paragraph => <p key={paragraph} className="mt-2 text-base leading-relaxed text-slate-700">{paragraph}</p>)}
          </li>)}
        </ol>
      </div>
    </section>

    <section aria-labelledby="about-qualifications" className={`${siteWidth} ${sectionSpace}`}>
      <h2 id="about-qualifications" className={heading}>Professional Qualifications</h2>
      <div className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-[1fr_1fr_.85fr] lg:mt-8 lg:gap-x-10">
        {qualifications.map(({ title, items }) => <div key={title} className="border-t border-emerald-700 pt-4">
          <h3 className="font-display text-2xl leading-snug text-[#0f2034]">{title}</h3>
          <ul className="mt-3 space-y-2 text-base leading-snug text-slate-700">{items.map(item => <li key={item}>{item}</li>)}</ul>
        </div>)}
        <div className="border-t border-emerald-700 pt-4">
          <h3 className="font-display text-2xl leading-snug text-[#0f2034]">Education</h3>
          <p className="mt-3 font-semibold leading-snug text-[#0f2034]">Florida Institute of Technology</p>
          <p className="mt-1 leading-relaxed text-slate-700">Bachelor of Science in Aviation Management with Flight</p>
        </div>
      </div>
    </section>

    <section aria-labelledby="about-preparation" className="border-y border-stone-200 bg-[#f1f3ed]">
      <div className={`${siteWidth} ${sectionSpace}`}>
        <h2 id="about-preparation" className={heading}>Committed to Applicant Preparation</h2>
        <div className={`${prose} mt-5 max-w-3xl`}>
          <p>Preparing for a practical test involves much more than meeting the minimum aeronautical experience requirements. It requires a thorough understanding of applicable standards, sound aeronautical decision-making, and the consistent application of safe operating practices.</p>
          <p>I have developed a collection of resources to help applicants and flight instructors better understand practical test expectations, identify common preparation deficiencies, and develop strong aviation fundamentals.</p>
          <p>These resources are intended to support preparation, encourage independent review, and promote continued learning throughout a pilot's aviation career.</p>
        </div>
        <ul className="mt-7 grid gap-3 md:grid-cols-3 lg:gap-4">
          {resources.map(({ title, description, href }) => <li key={href}>
            <Link to={href} className="group block h-full rounded-md border border-[#b7c9be] bg-white p-5 hover:border-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800">
              <h3 className="flex items-start justify-between gap-3 font-display text-xl leading-snug text-[#0f2034]">
                <span className="group-hover:underline group-hover:underline-offset-4">{title}</span><ArrowRight size={18} aria-hidden="true" className="mt-1 shrink-0 text-emerald-800" />
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{description}</p>
            </Link>
          </li>)}
        </ul>
      </div>
    </section>

    <section aria-labelledby="about-schedule" className="bg-[#0f2034] text-white">
      <div className={`${siteWidth} ${sectionSpace} grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto] lg:gap-12`}>
        <div>
          <p className="text-sm font-semibold tracking-wide text-emerald-200">Testing Locations &amp; Availability</p>
          <h2 id="about-schedule" className="mt-2 font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.1] tracking-[-.035em] text-[#fbf8f0]">Schedule Your Practical Test</h2>
          <div className="mt-4 max-w-2xl space-y-3 text-base leading-relaxed text-slate-100">
            <p>My primary examining location is Westerly State Airport (KWST) in Westerly, Rhode Island. However, I am available to conduct practical tests at other locations by prior arrangement.</p>
            <p>Applicants seeking practical tests or administrative certification services are encouraged to review my current availability or contact me directly to discuss their individual needs.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 md:flex-col">
          <AvailabilityLink className={lightButton} />
          <a href="mailto:RyanGauthierDPE@gmail.com" className={outlineLightButton}>Contact Ryan</a>
        </div>
      </div>
    </section>
  </div>;
}
