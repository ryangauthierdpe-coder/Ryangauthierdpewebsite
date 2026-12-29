import { AMENDMENT_91_385, CFR_APPENDIX, CFR_SECTION, ENDORSEMENTS_AC, ENDORSEMENTS_EDITION, FAA_AIM, IACRA, INOPERATIVE_EQUIPMENT_GUIDANCE, INSTRUMENT_ACS, INSTRUMENT_ACS_TITLE, MAINTENANCE_RULE_TRANSITION, PART_61, PART_91, publicationTuple } from '../official-references';
import { BOOKING_POLICIES } from '../booking-copy';
import { PRACTICAL_TEST_CREDIT, PRACTICAL_TEST_INCREMENTS } from '../retest-policy';
import { examinerEmail } from '../site-metadata';
import { digestTopic } from '../applicant-links';
import { WST_TERMINAL } from '../appointment-policy';
import type { Block, ExperienceRow, Group, GuideSection, Item, Pathway, Reference } from './preparation-guide-model';
import { EXAMINER_LOADING_DETAILS, FOREIGN_DOCUMENTS, PRACTICAL_TEST_FLIGHT_PLANNING, PREPARATION_PRIVACY, PREPARATION_SCOPE, TRAINING_LOG_GUIDANCE } from './preparation-shared';
import { aircraftEndorsementSamples, endorsementPdf, endorsementSample as sample } from './preparation-endorsement-samples';

export const instrumentTitle = 'Instrument Rating — Airplane Preparation Guide';
export const instrumentIntro = PREPARATION_PRIVACY;
export const instrumentScope = PREPARATION_SCOPE;
export const instrumentAcsLabel = INSTRUMENT_ACS_TITLE;
export const instrumentServiceId = 'ir-airplane';
export const instrumentContact = examinerEmail();
const checks = (...items: Item[]): Block => ({ kind: 'checks', items });
const text = (value: string): Block => ({ kind: 'text', text: value });
const links = (...values: Reference[]): Block => ({ kind: 'links', links: values });
const group = (title: string | undefined, ...blocks: Block[]): Group => ({ title, blocks });
const when = (only: Pathway, title: string | undefined, ...blocks: Block[]): Group => ({ title, only: [only], blocks });
const details = (title: string, ...blocks: Block[]): Block => ({ kind: 'supplement', title, blocks });
const rule = (n: string): Reference => [`§ ${n}`, CFR_SECTION(n)];
const appendix: Reference = ['Part 141 Appendix C', CFR_APPENDIX('141', 'H', 'C')];
const contact: Reference = ['Contact Ryan', instrumentContact];
const ac: Reference = ['Current AC 61-65 (FAA publication page)', ENDORSEMENTS_AC];
const acSamples: Reference = [`${ENDORSEMENTS_EDITION} sample endorsements (PDF)`, endorsementPdf];
const policy: Reference = ['Published payment and appointment policies', BOOKING_POLICIES];
const arrival: Reference = ['Practical test meeting location and arrival instructions', '/preparation#meeting-location'];
const acs: Reference = [instrumentAcsLabel, INSTRUMENT_ACS];
const rows = (values: ExperienceRow[], rowRange?: readonly [number, number?]): Block => ({ kind: 'experience-rows', rows: values, rowRange });
export const standardPic: ExperienceRow[] = [
  ['PIC cross-country experience', '50 hours', '61.65(d)(1)'],
  ['PIC cross-country in airplanes (included in the 50 hours)', '10 hours', '61.65(d)(1)', { title: 'PIC Cross-Country Flight Time in Airplanes', description: 'These hours are included in the 50-hour PIC cross-country total.' }],
];
export const instrumentTime: ExperienceRow[] = [
  ['Actual or simulated instrument experience in the required areas of operation', '40 hours', '61.65(d)(2)', { title: 'Actual or Simulated Instrument Time', description: 'Log this time in the required areas of operation.' }],
  ['Instrument training received from an authorized instructor who holds an instrument-airplane instructor rating (included in the 40 hours)', '15 hours', '61.65(d)(2)', { title: 'Instrument Training Received', description: 'Receive this training from an authorized instructor who holds an instrument-airplane instructor rating. These hours are included in the 40-hour instrument total.' }],
  ['Recent instrument flight training (dual received) in an appropriate airplane with an authorized instructor, within two calendar months before the practical test date (included in the 40 hours)', '3 hours', '61.65(d)(2)(i)', { title: 'Instrument Flight Training for the Practical Test', description: 'When § 61.65(d)(2)(i) applies, receive this training with an authorized instructor in an airplane appropriate to the instrument-airplane rating within two calendar months before the practical test date. These hours are included in the 40-hour instrument total.' }],
];
export const appendixCCrossCountry = [
  'At least 250 nautical miles along airways or ATC-directed routing.',
  'At least one segment of 100 nautical miles straight-line distance between airports.',
  'An instrument approach at each airport.',
  'Three different kinds of instrument approaches using navigation systems.',
];

export const instrumentSections: GuideSection[] = [
  { id: 'timeline', short: 'Timeline & logistics', title: 'Preparation Timeline & Logistics', groups: [
    group(undefined, { kind: 'notes', items: [
      ['After confirmation', 'Reserve a suitable aircraft, review your briefing and assigned scenario (if provided), and confirm the appointment and meeting location. A request is not a confirmation.'],
      ['About seven days before', 'Aim to complete the applicable IACRA application and have the recommending instructor review and sign it as required. The IACRA signature does not replace logbook endorsements.'],
      ['Before test day', 'Review your eligibility and aircraft records with your instructor. Update actual-flight planning using current weather, loading, runway conditions and aircraft availability.'],
      ['On test day', `Arrive about 15 minutes early unless instructed otherwise. Follow your written confirmation for the approved location. At WST, meet at ${WST_TERMINAL}, not at Ryan’s office.`],
      ['Pilot in command', 'Agree who will act as PIC under § 61.47. Do not assume Ryan will serve as PIC or provide instrument privileges. If IFR or IMC is anticipated, discuss the PIC arrangement, qualifications, and aircraft suitability with Ryan in advance.'],
    ] }, links(arrival, policy, rule('61.47'), contact)),
    when('ir-other-program', 'Other approved training program', text('Contact Ryan and your instructor before relying on course credit. Bring the approved-program completion records and confirm the applicable experience, test prerequisites, and graduation-credit period. Do not use the Part 61 or standard Part 141 totals as a substitute for this determination.'), links(rule('61.71'), contact)),
    when('ir-concurrent', 'Concurrent Private Pilot and Instrument Rating', text('Coordinate both tests, the aircraft, applications, knowledge-test requirements and endorsements with Ryan and your instructor in advance. Verify cross-country credit under § 61.65(g) when relying on the Part 61 instrument pathway.'), links(['Private Pilot Preparation Guide', '/preparation/private-pilot'], contact)),
    group(undefined, details('Already instrument-rated in an airplane, or need an IPC?',
      text('Instrument–Airplane is a category-level rating; the single-engine or multiengine selection in this guide describes the test aircraft. If you already hold Instrument–Airplane and need an additional airplane class or removal of an Airplane Multiengine VFR Only limitation, confirm the appropriate service with Ryan instead of treating it as a new instrument rating. An Instrument Proficiency Check (IPC) restores instrument recency under § 61.57(d); it is not an initial instrument rating practical test.'),
      links(['Available services', '/schedule'], rule('61.57'), contact))),
  ] },
  { id: 'eligibility', short: 'Eligibility & documents', title: 'Applicant Documentation & Eligibility', groups: [
    group(undefined, checks(
      ['Government-issued photo identification', 'Current and acceptable identification.'],
      ['Pilot certificate', 'Verify that the FAA certificate and airplane privileges are appropriate, or confirm the concurrent Private Pilot application basis under § 61.65(a)(1).'],
      ['Medical qualification (if applicable)', 'Verify the appropriate medical certificate or other legally permissible qualification for your role and planned operation.'],
      ['Medical or certificate limitations (if applicable)', 'Review and comply with applicable limitations, including corrective lenses.'],
      ['IACRA application', 'Check accuracy, completeness, the correct rating and all required signatures, including the recommending instructor’s.'],
      ['Pilot logbook and training records', 'Make the records that establish eligibility accessible, including electronic records if used.'],
      ['Name and personal information consistency', 'Compare identification, pilot certificate, application and any required testing records.'],
    ), text('Review the applicable English-language eligibility requirement and any FAA-authorized limitations with your instructor.'), links(['Instructor endorsements', '/preparation/instrument#instrument-endorsements'], ['IACRA', IACRA], rule('61.39'), rule('61.65'))),
    when('ir-knowledge', 'Instrument knowledge test (if required)', checks(
      ['FAA Airman Knowledge Test Report', 'Verify that the required test was passed and remains valid under § 61.39 (normally within the preceding 24 calendar months).'],
    )),
    when('ir-other-rating', 'Already instrument-rated in another aircraft category', text('§ 61.65(a)(7) does not require another instrument knowledge test when you already hold an FAA instrument rating. This does not waive other eligibility, training, or practical test requirements. It does not waive the separate Private Pilot knowledge test for a concurrent applicant.')),
    when('foreign-license', 'FAA certificate based on a foreign pilot license', checks(
      ['Foreign-license documentation (if applicable)', `${FOREIGN_DOCUMENTS} Verify the validity and limitations of the underlying documents. Ask Ryan and your instructor to confirm the correct application basis, including whether § 61.75 or a Part 61 practical test applies.`],
    ), links(rule('61.75'), contact)),
  ] },
  { id: 'experience', short: 'Part 61 experience', title: 'Part 61 Aeronautical Experience', only: ['ir-part61'], groups: [
    when('ir-standard-pic', 'PIC Cross-Country Experience', rows(standardPic)),
    when('ir-concurrent', 'Cross-country totals with concurrent credit', checks(
      ['Concurrent cross-country credit and required totals', 'Verify the 50-hour cross-country total and 10-hour airplane component with your instructor. For Instrument–Airplane, § 61.65(g) permits up to 45 hours of cross-country time performing PIC duties with an authorized instructor toward the requirement. Do not treat that provision as permission to log the flights as PIC time.'],
    )),
    group('Instrument Experience', rows(instrumentTime, [0, 1]), text('The 10-hour airplane component is part of the cross-country total. The instructor and recent training hours are components of instrument experience, not hours to add to the 40-hour total.')),
    group('Required Instrument Flight Training', rows(instrumentTime, [1])),
    group(undefined, details('How to review cross-country and instrument records', text(
      'Under § 61.1, the cross-country definition for instrument airplane aeronautical experience generally requires a landing more than 50 NM straight-line from the original departure point. Verify qualifying flights and PIC logging. Acting as a safety pilot does not automatically qualify someone to log cross-country or instrument time.',
    ), text('Log actual or simulated instrument time only when operating the aircraft solely by reference to instruments under actual or simulated instrument conditions, as applicable. Simulated instrument flight in an aircraft is distinct from training-device time. Qualifying instrument experience and instrument training received may overlap. Verify approach location and type, and the safety pilot’s name where required by § 61.51.'), text(TRAINING_LOG_GUIDANCE), links(rule('61.1'), rule('61.51'), rule('61.65')))),
    group('Qualifying IFR Cross-Country (§ 61.65(d)(2)(ii))', checks(
      ['Airplane and authorized instructor', 'Verify the training flight was conducted in an airplane with an appropriately authorized instructor.'],
      ['Conducted under IFR', 'Verify the flight was conducted under IFR and a flight plan was filed with ATC. Filing alone does not establish that the flight was conducted under IFR.'],
      ['Qualifying 250-NM route', 'Verify 250 NM along airways or ATC-directed routing.'],
      ['Instrument approach at each airport', 'Verify the flight record shows an instrument approach at each airport.'],
      ['Three different kinds of approaches', 'Verify three different kinds using navigation systems. Different airports or runways do not by themselves establish different kinds. Ask Ryan in advance if the approach combination is uncertain.'],
      ['IFR cross-country documentation', 'Verify the qualifying flight and approaches are properly documented in the training records.'],
    ), { kind: 'supplement', title: 'Show optional IFR cross-country worksheet', optional: true, blocks: [
      text('For your own review only. These entries are not required and do not establish FAA eligibility.'),
      { kind: 'fields', labels: ['Flight date', 'Route and airports', 'Total qualifying distance (NM)', 'Approaches accomplished', 'Cross-country notes'] },
    ] }, links(rule('61.65'), contact)),
  ] },
  { id: 'part141', short: 'Part 141 course', title: 'Part 141 Approved Course', only: ['part141'], groups: [
    group(undefined, checks(
      ['Graduation certificate', 'Verify that the certificate documents graduation from the applicable approved course.'],
      ['Graduation date', 'To use § 61.71 credit, present the certificate and pass the test within 60 days of graduation. If outside the window, coordinate an alternative pathway with your instructor and Ryan.'],
      ['Approved course training records', 'Have sufficient records available to substantiate completion.'],
      ['Approved curriculum requirements', 'Verify all classroom and flight training and any approved credit against the curriculum actually completed.'],
      ['Stage checks and end-of-course checks', 'Confirm completion and documentation as required by the approved course.'],
    )),
    group(undefined, checks(
      ['Qualifying IFR cross-country under the approved curriculum', 'Verify the flight and its documentation against your approved curriculum. The standard Appendix C airplane course calls for an IFR flight with an instrument-rated flight instructor in the approved category and class of airplane, with all of the following:'],
    ), { kind: 'bullets', items: appendixCCrossCountry }),
    group(undefined, text('If relying on § 61.71 graduation credit, do not apply the standard Part 61 experience minimums. Use the shared endorsement checklist with your school and instructor to confirm the endorsements and other prerequisites that still apply.'),
      links(['Instructor endorsements', '/preparation/instrument#instrument-endorsements']), details('Standard Instrument–Airplane course under Appendix C',
      text('An initial instrument rating course includes at least 30 hours of ground training and 35 hours of instrument training. An additional instrument rating course includes at least 20 hours of ground training and 15 hours of instrument training, when applicable. Use your approved curriculum and authorized training credit, including any approved variations.'),
      links(appendix, rule('61.71'))), links(contact)),
  ] },
  { id: 'device', short: 'Device credit', title: 'Simulator & Aviation Training Device Credit', only: ['ir-device'], groups: [
    group(undefined, checks(
      ['Approved simulator or training device', 'Verify approval and suitability for the claimed training.'],
      ['FAA Letter of Authorization (if applicable)', 'Have a copy of the applicable manufacturer LOA and its conditions available when claiming ATD credit.'],
      ['Instructor documentation', 'Verify that required instructor-supervised training is properly documented.'],
      ['Allowable credit', 'Verify the combined credit permitted under the applicable rule, LOA and approved program.'],
      ['Airplane-only requirements', 'Confirm training that must be completed in an airplane was not substituted with device training. Device time is not aircraft flight time or PIC cross-country flight time.'],
    ), details('Credit limits and device types',
      text('Under § 61.65(h), qualifying authorized-instructor time in an FFS (full flight simulator) or FTD (flight training device) is limited to 20 hours, or 30 hours if completed under Part 142. Under § 61.65(i), qualifying ATD credit is limited to 10 hours for a BATD (basic ATD) or 20 hours for an AATD (advanced ATD), subject to approval, instructor and training conditions. Under § 61.65(j), the combined FFS, FTD and ATD limit is 20 hours except as provided in § 61.65(h)(1). Do not add the limits together.'),
      text('For a standard Part 141 Appendix C course, apply the approved course and § 141.41. Appendix C limits FFS credit to 50% and FTD/AATD credit to 40% of the course or Appendix C flight training requirement, whichever is less. BATD credit is limited to 25% of the allowance under Appendix C paragraph 4(b)(3). Combined device credit may not exceed 50%, and the FTD/ATD sublimits still apply. Verify approved variations with the school.'),
      links(rule('61.65'), rule('141.41'), appendix))),
  ] },
  { id: 'endorsements', short: 'Endorsements', title: 'Instructor Endorsements', groups: [
    group('Practical Test Eligibility Endorsements', checks(
      ['Instrument training and practical test recommendation', 'Verify completion of applicable ground training or qualifying home study, logged flight training, and the instructor’s practical test recommendation under § 61.65(a)(6).', 'A.43 — Instrument Flight Proficiency and Practical Test Recommendation', [sample('A.43')]],
      ['Practical test prerequisites and recent preparation', 'Under § 61.39(a)(6)(i), receive and log the applicable practical test preparation training within the two calendar months preceding the month of application. Verify readiness and, when applicable, satisfactory review of knowledge test deficiencies under § 61.39(a)(6)(ii) and (iii).', 'A.44 — Instrument Practical Test Prerequisites', [sample('A.44', text('The FAA sample uses test-date wording. Sample endorsements do not supersede the governing regulations. Check the application-month and test-date requirements separately.'))]],
    ), details('Recent Instrument Flight Training — § 61.65(d)(2)(i)',
      text('When this aeronautical experience provision applies, complete three hours of instrument flight training with an authorized instructor in an airplane appropriate to the instrument-airplane rating within two calendar months before the practical test date. The same qualifying training may satisfy both rules if its timing, content, and other conditions meet both.'))),
    group('Aircraft-Specific and Conditional Endorsements', checks(
      ['Other applicant or aircraft endorsements (if applicable)', 'Verify only endorsements required for the actual operation or privileges exercised. The § 61.31 aircraft samples A.72–A.76 are not universal instrument test prerequisites.', undefined, aircraftEndorsementSamples],
    ), text(`The ${ENDORSEMENTS_EDITION} samples are guidance. One legally sufficient endorsement may cover more than one requirement.`), links(ac, acSamples, rule('61.35'), rule('61.39'), rule('61.65'))),
    when('ir-knowledge', undefined,
      text('A.42 is the historical authorization to take the instrument knowledge test when required. It does not need to be issued again for the practical test.'), sample('A.42')),
  ] },
  { id: 'airworthiness', short: 'Airworthiness', title: 'Aircraft Airworthiness & Maintenance', groups: [
    group('Aircraft documentation', checks(
      ['Airworthiness certificate', 'Verify it is appropriate, available and displayed as required.'],
      ['Aircraft registration', 'Verify current registration and availability in the aircraft.'],
      ['Operating limitations and POH/AFM', 'Verify applicable manuals, placards and limitations are available.'],
      ['Current aircraft weight and balance information', 'Use actual current empty weight, moment/CG and equipment data.'],
    ), text('Verify inspections and required equipment against the actual operation and aircraft. For example, § 91.411 applies to IFR in controlled airspace, and § 91.171 applies when using VOR equipment under IFR.'), { kind: 'maintenance' },
    text(MAINTENANCE_RULE_TRANSITION), links(rule('91.205'), rule('91.411'), rule('91.413'), rule('91.171'), [AMENDMENT_91_385.label, AMENDMENT_91_385.href])),
  ] },
  { id: 'equipment', short: 'Instrument equipment', title: 'Instrument Aircraft & Equipment Suitability', groups: [
    group(undefined, checks(
      ['Flight instruments', 'Verify the flight instruments are appropriate and operative for the planned operation and the required test tasks. Equipment that is legal to defer under § 91.213 must not prevent completion of required tasks under § 61.45, even if the test flight is conducted under VFR.'],
      ['Instrument approach capability', "Verify that the aircraft's installed and operative navigation equipment, together with available instrument procedures, supports the required practical test. The Instrument Rating ACS requires at least two different nonprecision approaches and a qualifying precision approach. If you are uncertain whether your aircraft's avionics are suitable, please contact Ryan in advance."],
      ['Avionics database and operating limitations', 'Verify database currency and suitability under the relevant approvals, limitations and procedure requirements. Have applicable avionics supplements available.'],
    ), details('ACS equipment and approach requirements',
      text('If the aircraft has an installed IFR-approved RNAV or RNP system, the ACS requires an approach using that system. Check that the approval, operating limitations and available procedures support its use. A portable EFB is not a substitute for approved aircraft navigation equipment.'),
      text('Check that the installed equipment and available procedures can support a qualifying precision approach to a decision altitude using approved lateral and vertical guidance. Confirm with Ryan if you are unsure whether a particular procedure qualifies.'),
      text('The ACS calls for a nonprecision approach using backup or partial-panel instrumentation or navigation displays to represent a realistic failure for the installed avionics. Confirm that the aircraft configuration can accommodate the simulation safely; do not disable required equipment to prepare for the test.'),
      links(acs, rule('61.45'))), links(rule('91.213'), INOPERATIVE_EQUIPMENT_GUIDANCE, contact, ['Debrief Digest: GPS & Navigation Systems', digestTopic('oral-and-ground-instrument-rating-gps-navigation-systems')])),
    when('ir-multiengine', 'Multiengine test aircraft', checks(
      ['Multiengine test suitability and published VMC', 'Confirm suitability for applicable multiengine instrument tasks. The ACS requires a multiengine airplane with a published VMC unless the airman’s certificate has a center-thrust limitation.'],
      ['Multiengine operating and performance data', 'Have applicable aircraft-specific limitations and performance information, including relevant engine-inoperative data, available.'],
    )),
  ] },
  { id: 'planning', short: 'IFR flight planning', title: 'IFR Cross-Country & Actual Flight Planning', groups: [
    group('Assigned scenario (if provided)', text('Review the assignment and prepare the applicable products below.'), checks(
      ['IFR route, navigation and flight plan', 'Include pertinent departure, enroute, arrival and approach information and prepare the applicable IFR flight plan information. Do not file a real flight plan solely for a hypothetical scenario.'],
      ['Weather briefing', 'Prepare a briefing appropriate to the proposed route and operation.'],
      ['NOTAMs and airport information', 'Include pertinent runway, navigation facility, procedure, airport and airspace limitations.'],
      ['Destination and alternate planning', 'Determine alternate requirements and suitability under § 91.169.'],
      ['IFR fuel planning', 'Account for applicable § 91.167 fuel requirements.'],
      ['Scenario weight and balance', 'Use the assigned occupants and baggage, and appropriate aircraft data.'],
      ['Scenario takeoff, landing and performance calculations', 'Use the applicable POH/AFM and scenario conditions.'],
    ), links(['Debrief Digest: Icing Forecasts and Runway Visual Range', digestTopic('oral-and-ground-instrument-rating-weather')])),
    group('Actual practical test flight', checks(
      ['Actual practical test flight calculations', PRACTICAL_TEST_FLIGHT_PLANNING],
    ), links(rule('91.167'), rule('91.169'), rule('61.47'))),
  ] },
  { id: 'retest', short: 'Retest', title: 'Retest Following Disapproval', only: ['retest'], groups: [
    group(undefined, checks(
      ['Additional training and retest endorsement', 'Complete necessary additional training and obtain the § 61.49 endorsement from the instructor who provided it.', 'A.77 — Retesting Following Failure', [sample('A.77')]],
      ['Remaining requirements and updated IACRA', 'Review remaining areas using the Notice of Disapproval and ACS. Complete and sign the updated application as required.'],
      ['Retest eligibility and credit window', PRACTICAL_TEST_CREDIT],
    ), text(PRACTICAL_TEST_INCREMENTS), links(rule('61.43'), rule('61.39'), rule('61.49'), policy)),
  ] },
  { id: 'continuation', short: 'Continuation', title: 'Continuation Following Discontinuance', only: ['continuation'], groups: [
    group(undefined, checks(
      ['Remaining requirements and applicable documents', 'Review remaining areas against the Letter of Discontinuance and confirm required documents, current eligibility and application signatures.'],
      ['Continuation credit window', PRACTICAL_TEST_CREDIT],
    ), text(PRACTICAL_TEST_INCREMENTS), links(rule('61.43'), rule('61.39'), policy)),
  ] },
  { id: 'packing', short: 'Day-of-test packing', title: 'Day-of-Test Packing Checklist', groups: [
    group(undefined, checks(
      ['Applicant credentials and records available', 'Have your photo ID, pilot certificate (unless the applicable concurrent pathway provides otherwise), medical qualification (if applicable), corrective lenses if required, logbooks, signed endorsements and IACRA details ready.'],
      ['Aircraft documents and maintenance records available', 'Have the aircraft documents, POH/AFM and applicable supplements, current loading data and supporting signed maintenance entries available.'],
      ['Current charts and instrument procedures', 'Have applicable departure, enroute, arrival and approach charts available.'],
      ['Planning materials available', 'Bring assigned scenario products (if provided) and separate actual-flight planning materials.'],
      ['View-limiting device and headset', 'Bring an appropriate view-limiting device and your headset.'],
      ['Electronic flight bag readiness (if applicable)', 'Charge devices, download charts for offline use, and pack backups and accessories as appropriate.'],
      ['Practical test fee', 'Bring the applicable payment using an accepted method.'],
      ['Appointment and arrival arrangements', 'Verify the confirmed time and meeting location using your appointment briefing; the terminal meeting point is distinct from the office address. Confirm the PIC arrangement in advance if IFR or IMC is anticipated.'],
    ), text(`For the actual practical test flight only: ${EXAMINER_LOADING_DETAILS}`), links(arrival, policy, rule('61.47'))),
    when('ir-knowledge', undefined, checks(['Knowledge test report available', 'Bring the required FAA Airman Knowledge Test Report.'])),
    when('part141', undefined, checks(['Part 141 course documents available', 'Bring the applicable graduation certificate and approved training records.'])),
    when('ir-other-program', undefined, checks(['Other approved program records available', 'Bring all completion records identified when confirming your training basis.'])),
    when('ir-device', undefined, checks(['Device documentation available', 'Bring the applicable approval/LOA and instructor documentation for the credit claimed.'])),
    when('foreign-license', undefined, checks(['Foreign-license documents available (if applicable)', 'Bring the documents required for your particular certification basis.'])),
    when('retest', undefined, checks(['Original Notice of Disapproval available', 'Bring the original notice together with the applicable retraining endorsement and updated application.'])),
    when('continuation', undefined, checks(['Original Letter of Discontinuance available', 'Bring the original letter and documentation required for continuation.'])),
  ] },
  { id: 'references', short: 'FAA & Digest resources', title: 'FAA References & Debrief Digest', groups: [
    group(undefined, text('Use the ACS and instructor feedback to assess readiness. This checklist is not a list of ACS tasks or a practice examination.'),
      links(acs, ac, acSamples,
        publicationTuple('ifh'), publicationTuple('iph'), publicationTuple('awh'),
        ['FAA Aeronautical Information Manual', FAA_AIM],
        ['14 CFR Part 61', PART_61], appendix, ['14 CFR Part 91', PART_91],
        ['Debrief Digest — Instrument Rating', '/debrief-digest?rating=instrument'])),
  ] },
];
