import { forwardRef } from 'react';
import { Link } from 'react-router';
import type { Progress } from './preparation-progress';
import { FOREIGN_CHECKLIST, PRACTICAL_TEST_FLIGHT_PLANNING, USAS_PORTAL } from './preparation-shared';
import { slug, reviewId } from './preparation-guide-model';
import { classSought, knowledgeTest } from './private-pilot-applicability';
import { knowledgeTestMessage, PracticalTestFee, UNSURE_TRAINING_GUIDANCE } from './preparation-pathway-controls';
import { StatusControl } from './preparation-worksheets';
import { reviewInstructions, reviewMeaning } from './private-pilot-guide-content';
import { textLink } from './site-ui';

export const quickNotice = 'Quick Review is a condensed final verification tool and does not replace the Complete Preparation Guide, applicable FAA regulations, or Airman Certification Standards. Nothing entered into this checklist needs to be submitted to Ryan.';

function quickItems(data: Progress, visibleIds: ReadonlySet<string>) {
  const scope = `${data.certificate}.${data.training}.${data.appointment}${(data.certificate === 'class' || data.certificate === 'category') && classSought(data) === 'amel' ? '.amel' : ''}`;
  const summary = (id: string, label: string) => ({ id: `quick.${scope}.${id}`, label });
  const linked = (section: string, subject: string, label = subject) => ({ id: reviewId(section, subject), label });
  const a2 = 'A.2 — Knowledge test deficiencies';
  return [
    { title: 'Applicant Eligibility & Application', items: [
      summary('credentials', 'Applicable pilot certificate and medical qualification verified'),
      linked('packing', 'Government-issued photo ID'),
      linked('packing', 'Knowledge test report', 'Current knowledge test report, when required'),
      summary('iacra', 'IACRA application correctly completed and signed'),
      linked('packing', 'Part 141 graduation certificate'),
      linked('packing', 'Retest or continuation documents', data.appointment === 'retest' ? 'Original Notice of Disapproval available' : 'Original Letter of Discontinuance available'),
      linked('packing', 'Foreign-license documents', 'Foreign-license documents, if required'),
      linked('eligibility', 'U.S. Agent for Service', 'U.S. Agent for Service designation verified, if required'),
      ...(data.certificate === 'class' || data.certificate === 'category' || data.training === 'unsure' ? [summary('pathway-documents', 'Applicable special certification pathway documentation verified')] : []),
    ] },
    { title: 'Aeronautical Experience', items: [
      summary('logbook', 'Applicable aeronautical experience verified against actual logbook entries, including qualifying flight experience where required'),
      summary('training', 'Applicable practical test preparation training verified'),
    ] },
    { title: 'Endorsements', items: [
      summary('endorsements', 'Required practical test endorsements verified'),
      linked('endorsements', a2, 'Knowledge test deficiency endorsement, when applicable'),
      summary('aircraft-endorsements', 'Conditional and aircraft-specific endorsements reviewed, if applicable'),
      linked('endorsements', 'A.77 — Retesting following failure of a knowledge or practical test, § 61.49', 'Retest endorsement (A.77)'),
    ] },
    { title: 'Aircraft Airworthiness', items: [
      linked('packing', 'Aircraft documentation', 'Appropriate aircraft documents'),
      { id: 'maintenance.11', label: 'Aircraft suitability for the practical test' },
      summary('inspections', 'Applicable inspections and maintenance requirements verified'),
      { id: 'maintenance.2', label: 'Airworthiness directive compliance verified' },
      { id: 'maintenance.10', label: 'Inoperative equipment properly addressed, if applicable' },
      linked('packing', 'Maintenance records', 'Applicable maintenance records available for review'),
    ] },
    { title: 'Flight Planning', note: PRACTICAL_TEST_FLIGHT_PLANNING, items: [
      linked('planning', 'Route and navigation log'),
      linked('planning', 'Weather briefing, NOTAMs and TFRs'),
      linked('planning', 'Scenario weight and balance'),
      linked('planning', 'Scenario performance and fuel'),
      linked('planning', 'Actual practical test flight calculations'),
    ] },
    { title: 'Day-of-Test Preparation', items: [
      summary('packing', 'Required documents and records packed or available'),
      summary('equipment', 'Personal flight equipment packed'),
      linked('packing', 'Charts and airport information', 'Current charts and reference materials'),
      linked('packing', 'Flight planning materials available'),
      linked('packing', 'EFB/tablet', 'Electronic device power and offline access, if applicable'),
      linked('packing', 'Practical test fee', 'Applicable practical test fee'),
      linked('packing', 'Appointment arrangements', 'Confirmed appointment and meeting arrangements'),
    ] },
  ].map(group => ({ ...group, items: group.items.filter(item => item.id.startsWith('quick.') || visibleIds.has(item.id)) }));
}

export function quickCounts(data: Progress, visibleIds: ReadonlySet<string>) {
  const items = quickItems(data, visibleIds).flatMap(group => group.items);
  return { total: items.length, reviewed: items.filter(item => data.statuses[item.id] === 'reviewed').length };
}

export const PrivatePilotQuickReview = forwardRef<HTMLDivElement, { data: Progress; visibleIds: ReadonlySet<string>; acs: string; acsLabel: string }>(
  function PrivatePilotQuickReview({ data, visibleIds, acs, acsLabel }, ref) {
    return <div ref={ref} className="space-y-3 text-sm leading-relaxed">
      <header data-print-only hidden>
        <h1>Private Pilot — Quick Review</h1>
        <p>Ryan Gauthier | FAA Designated Pilot Examiner | DPERyan.com</p>
        <p data-print-edition />
        <p>Applicable ACS: <a href={acs}>{acsLabel}</a></p>
        <p>{reviewInstructions}</p>
        <p>{reviewMeaning}</p>
      </header>
      <p className="pp-callout rounded-r-md border-l-2 border-emerald-700 bg-emerald-50 p-4 text-emerald-950">{quickNotice}</p>
      {quickItems(data, visibleIds).map(group => <section key={group.title} data-section={slug(group.title)} className="rounded-lg border border-stone-300 bg-white px-4 py-2 sm:px-5">
        <h2 className="pt-2 font-display text-xl text-slate-950">{group.title}</h2>
        {group.note && <p className="mt-2">{group.note}</p>}
        {group.title === 'Applicant Eligibility & Application' && data.certificate === 'category' && <p className="mt-2">{knowledgeTestMessage[knowledgeTest(data)]}</p>}
        {group.title === 'Applicant Eligibility & Application' && data.training === 'unsure' && <p className="mt-2">{UNSURE_TRAINING_GUIDANCE}</p>}
        <ul className="pp-checks divide-y divide-stone-200">
          {group.items.map(item => <li key={item.id}><StatusControl {...item} inputPrefix="quick-review">
            <strong className="text-slate-950">{item.label}</strong>
          </StatusControl>
            {item.id === 'packing.practical-test-fee' && <PracticalTestFee />}
            {item.id === 'packing.foreign-license-documents' && <p>For administrative issuance under § 61.75, use the <Link className={textLink} to={FOREIGN_CHECKLIST}>Foreign Pilot administrative service checklist</Link>.</p>}
            {item.id === 'eligibility.u-s-agent-for-service' && <p><a href={USAS_PORTAL} className={textLink}>FAA USAS portal</a></p>}
          </li>)}
        </ul>
      </section>)}
      <p>Resolve any outstanding questions with your recommending instructor or Ryan before test day.</p>
    </div>;
  },
);
