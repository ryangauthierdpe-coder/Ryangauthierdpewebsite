import { forwardRef } from 'react';
import type { Progress } from './preparation-progress';
import { slug, StatusControl } from './preparation-worksheets';

export const reviewId = (section: string, subject: string) => `${section}.${slug(subject)}`;
export const quickNotice = 'Quick Review is a condensed final verification tool and does not replace the Complete Preparation Guide, applicable FAA regulations, or Airman Certification Standards. Nothing entered into this checklist needs to be submitted to Ryan.';

export function privateItemVisible(section: string, subject: string, data: Progress) {
  if (section === 'packing' && subject === 'Part 141 graduation certificate') return data.training === 'part141';
  if (section === 'packing' && subject === 'Retest or continuation documents') return data.appointment !== 'initial';
  if (data.certificate === 'class') {
    if (section === 'eligibility' && /^Knowledge test/.test(subject)) return false;
    if (section === 'packing' && subject === 'Knowledge test report') return false;
    if (section === 'endorsements' && /^A\.(36|2) —/.test(subject)) return false;
  }
  return true;
}

export function privateItemOptional(section: string, subject: string, data: Progress) {
  if (section === 'endorsements') {
    return /^A\.(2|3|4|5|6|9|10)\b|^(Aircraft-specific|Other endorsements)/.test(subject) ||
      (/^A\.36 —/.test(subject) && data.certificate === 'category');
  }
  if (section === 'eligibility') return /^(Medical limitations|U\.S\. Agent)/.test(subject) ||
    (data.certificate === 'category' && /^Knowledge test/.test(subject));
  if (section === 'packing') return /^(View-limiting device|Corrective lenses|EFB\/tablet)/.test(subject) ||
    (data.certificate === 'category' && subject === 'Knowledge test report');
  if (section === 'airworthiness') return /^(Radio station authorization|Special airworthiness certificates)/.test(subject);
  if (section === 'planning') return /^(Examiner weight|VFR flight plan|Electronic flight planning|EFB verification)/.test(subject);
  if (section === 'pathways') return subject === 'PIC authorization';
  return section === 'readiness' && (data.certificate === 'class' || data.certificate === 'category') &&
    /^(Multiengine performance|Aerodynamics|Engine failure procedures|Multiengine ACS tasks)$/.test(subject);
}

export function packingDescription(subject: string, description: string | undefined, data: Progress) {
  if (subject !== 'Retest or continuation documents') return description;
  if (data.appointment === 'retest') return 'Bring the original Notice of Disapproval.';
  if (data.appointment === 'continuation') return 'Bring the original Letter of Discontinuance.';
  return description;
}

function quickItems(data: Progress) {
  const scope = `${data.certificate}.${data.training}.${data.appointment}`;
  const summary = (id: string, label: string) => ({ id: `quick.${scope}.${id}`, label, optional: false });
  const linked = (section: string, subject: string, label = subject) => ({
    id: reviewId(section, subject), label, optional: privateItemOptional(section, subject, data),
  });
  const a2 = 'A.2 — Knowledge test deficiencies';
  return [
    { title: 'Applicant Eligibility & Application', items: [
      summary('credentials', 'Applicable pilot certificate and medical qualification verified'),
      linked('packing', 'Government-issued photo ID'),
      ...(privateItemVisible('packing', 'Knowledge test report', data) ? [linked('packing', 'Knowledge test report', 'Current knowledge test report, when required')] : []),
      summary('iacra', 'IACRA application correctly completed and signed'),
      ...(data.training === 'part141' ? [linked('packing', 'Part 141 graduation certificate')] : []),
      ...(data.appointment !== 'initial' ? [linked('test-day', data.appointment === 'retest' ? 'Original Notice of Disapproval' : 'Original Letter of Discontinuance')] : []),
      ...(data.certificate === 'class' || data.certificate === 'category' || data.training === 'unsure' ? [summary('pathway-documents', 'Applicable special certification pathway documentation verified')] : []),
    ] },
    { title: 'Aeronautical Experience', items: [
      summary('logbook', 'Applicable aeronautical experience verified against actual logbook entries'),
      ...(data.certificate !== 'class' ? [summary('qualifying', 'Qualifying cross-country, night, instrument, and solo experience verified, as applicable')] : []),
      summary('training', 'Applicable practical test preparation training verified'),
    ] },
    { title: 'Endorsements', items: [
      summary('endorsements', 'Required practical test endorsements verified'),
      ...(privateItemVisible('endorsements', a2, data) ? [linked('endorsements', a2, 'Knowledge test deficiency endorsement, when applicable')] : []),
      summary('aircraft-endorsements', 'Relevant conditional and aircraft-specific endorsements reviewed'),
      ...(data.appointment === 'retest' ? [linked('endorsements', 'A.77 — Retesting following failure of a knowledge or practical test, § 61.49', 'Retest endorsement (A.77)')] : []),
    ] },
    { title: 'Aircraft Airworthiness', items: [
      linked('packing', 'Aircraft documentation', 'Appropriate aircraft documents'),
      { id: 'maintenance.11', label: 'Aircraft suitability for the practical test', optional: false },
      summary('inspections', 'Applicable inspections and maintenance requirements verified'),
      { id: 'maintenance.2', label: 'Airworthiness directive compliance verified', optional: false },
      { id: 'maintenance.10', label: 'Inoperative equipment properly addressed', optional: true },
      linked('packing', 'Maintenance records', 'Applicable maintenance records available for review'),
    ] },
    { title: 'Flight Planning', items: [
      summary('scenario', 'Assigned scenario completed'),
      linked('planning', 'Navigation log', 'Navigation log and route planning'),
      linked('packing', 'Weather, NOTAMs and TFR information', 'Weather, NOTAMs, and TFRs reviewed'),
      linked('packing', 'Weight and balance', 'Scenario and actual practical test weight and balance'),
      summary('calculations', 'Takeoff, landing, fuel, and performance calculations completed'),
    ] },
    { title: 'Day-of-Test Preparation', items: [
      summary('packing', 'Required documents and records packed or available'),
      summary('equipment', 'Personal flight equipment packed'),
      linked('packing', 'Charts and airport information', 'Current charts and reference materials'),
      linked('packing', 'EFB/tablet', 'Electronic device power and offline access'),
      linked('packing', 'Practical test fee', 'Applicable practical test fee'),
      linked('packing', 'Appointment arrangements', 'Confirmed appointment and meeting arrangements'),
    ] },
    { title: 'Final Review', items: [
      summary('final', 'I independently reviewed all applicable requirements and addressed outstanding questions with my recommending instructor or Ryan.'),
    ] },
  ];
}

export function quickCounts(data: Progress) {
  const applicable = quickItems(data).flatMap(group => group.items).filter(item => !item.optional || data.statuses[item.id] !== 'na');
  return { total: applicable.length, reviewed: applicable.filter(item => data.statuses[item.id] === 'reviewed').length };
}

export const PrivatePilotQuickReview = forwardRef<HTMLDivElement, { data: Progress; acs: string; acsLabel: string }>(
  function PrivatePilotQuickReview({ data, acs, acsLabel }, ref) {
    return <div ref={ref} className="space-y-3 text-sm leading-relaxed">
      <header data-print-only hidden>
        <h1>Private Pilot — Quick Review</h1>
        <p>Ryan Gauthier | FAA Designated Pilot Examiner | DPERyan.com</p>
        <p data-print-edition />
        <p>Applicable ACS: <a href={acs}>{acsLabel}</a></p>
      </header>
      <p className="pp-callout rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 p-4 text-emerald-950">{quickNotice}</p>
      {quickItems(data).map(group => <section key={group.title} data-section={slug(group.title)} className="rounded-lg border border-stone-300 bg-white px-4 py-2 sm:px-5">
        <h2 className="pt-2 font-display text-xl text-slate-950">{group.title}</h2>
        <ul className="pp-checks divide-y divide-stone-200">
          {group.items.map(item => <li key={item.id}><StatusControl {...item} inputPrefix="quick-review">
            <strong className="text-slate-950">{item.label}</strong>
          </StatusControl></li>)}
        </ul>
      </section>)}
    </div>;
  },
);
