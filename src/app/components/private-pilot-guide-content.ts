import { CFR_SECTION, FAA_AIM, FAA_HANDBOOKS, IACRA, INOPERATIVE_EQUIPMENT_GUIDANCE, PRIVATE_ACS, PRIVATE_ACS_TITLE, USAS_FAQ } from '../official-references';
import { EXAMINER_LOADING_DETAILS, FOREIGN_CHECKLIST, FOREIGN_DOCUMENTS, INITIAL_PRIVATE_DURATION, PREPARATION_INTAKE, PREPARATION_SCOPE, PRIVATE_FLIGHT_DURATION, PRIVATE_GROUND_DURATION, TRAINING_LOG_GUIDANCE, USAS_GUIDANCE, USAS_PORTAL } from './preparation-shared';
import type { Aircraft, Block, ExperienceRow, Group, GuideSection, Item, MaintenanceRow, Pathway, Reference } from './preparation-guide-model';
import { aircraftEndorsementSamples, endorsementPdf, endorsementSample as sample } from './preparation-endorsement-samples';
import { digestTopic } from '../applicant-links';

export type { GuideSection } from './preparation-guide-model';

const checks = (...items: Item[]): Block => ({ kind: 'checks', items });
const endorsements = checks;
const notes = (...items: Item[]): Block => ({ kind: 'notes', items });
const observations = (...items: Item[]): Block => ({ kind: 'observations', items });
const text = (value: string): Block => ({ kind: 'text', text: value });
const callout = (value: string): Block => ({ kind: 'callout', text: value });
const group = (title: string | undefined, ...blocks: Block[]): Group => ({ title, blocks });
const conditional = (only: Pathway[], title: string, ...blocks: Block[]): Group => ({ title, only, blocks });
const refs = (...links: Reference[]): Block => ({ kind: 'links', links });
const cfr = (section: string, label = `§ ${section}`): Reference => [label, CFR_SECTION(section)];
const rules = (...sections: string[]): Reference[] => sections.map(section => cfr(section));
const acs: Reference = [PRIVATE_ACS_TITLE, PRIVATE_ACS];
const ac: Reference = ['FAA AC 61-65K — Certification: Pilots and Flight and Ground Instructors', endorsementPdf];
const iacra: Reference = ['IACRA', IACRA];
const usas: Reference = ['U.S. Agent for Service FAQ', USAS_FAQ];
const aim: Reference = ['FAA Aeronautical Information Manual (AIM)', FAA_AIM];
const handbooks: Reference = ['FAA Aviation Handbooks and Manuals', FAA_HANDBOOKS];
const weather: Reference = ['FAA Aviation Weather Handbook', 'https://www.faa.gov/regulationspolicies/handbooksmanuals/aviation/faa-h-8083-28-aviation-weather-handbook'];
const digest: Reference = ['Debrief Digest', '/debrief-digest'];

export const privatePilotTitle = 'Private Pilot — Airplane Preparation Guide';
export const guidePurpose = 'Use this guide to arrive eligible, organized, properly documented and equipped for your practical test.';
export const reviewInstructions = 'Check each item once you have reviewed it and addressed any applicable requirements. Items identified as ‘if applicable’ should be reviewed to determine whether they pertain to your practical test.';
export const reviewMeaning = 'A checked item records your review, not an official determination of regulatory compliance or eligibility.';
export const introduction = [
  `${guidePurpose} ${PREPARATION_SCOPE} Your recommending instructor should evaluate your knowledge, skills and practical test proficiency before issuing the applicable recommendation and endorsements.`,
  PREPARATION_INTAKE,
  'Not every item applies to every applicant. Requirements differ for initial certification, additional category/class ratings, approved Part 141 courses, retests and continuations. Use the current FAA regulations and applicable Airman Certification Standards (ACS) with this guide.',
];

export function experienceRows(aircraft: Aircraft): ExperienceRow[] {
  const basis = aircraft === 'single-engine' ? '61.109(a)' : '61.109(b)';
  const rows: [subject: string, minimum: string, paragraph?: string][] = [
    ['Total flight experience', '40 hours'],
    ['Flight training (dual received) from an authorized instructor', '20 hours'],
    [`Solo flight in ${aircraft === 'single-engine' ? 'a single-engine airplane' : 'an airplane'}`, '10 hours', '(5)'],
    [`Cross-country flight training received in a ${aircraft} airplane`, '3 hours', '(1)'],
    [`Night flight training received in a ${aircraft} airplane`, '3 hours', '(2)'],
    ['Qualifying night cross-country flight', 'More than 100 NM total', '(2)(i)'],
    ['Night takeoffs', '10', '(2)(ii)'],
    ['Night full-stop landings, each involving a traffic pattern', '10', '(2)(ii)'],
    [`Flight training received solely by reference to instruments in a ${aircraft} airplane`, '3 hours', '(3)'],
    [`Practical test preparation flight training received in a ${aircraft} airplane within the required two-calendar-month period`, '3 hours', '(4)'],
    ['Solo cross-country time', '5 hours', '(5)(i)'],
    ['Qualifying long solo cross-country flight', '150 NM total', '(5)(ii)'],
    ['Full-stop landings during long solo cross-country', '3 points', '(5)(ii)'],
    ['One straight-line segment during that flight', 'More than 50 NM', '(5)(ii)'],
    ['Solo takeoffs at an airport with an operating control tower', '3', '(5)(iii)'],
    ['Solo full-stop landings at an airport with an operating control tower, each involving a traffic pattern', '3', '(5)(iii)'],
  ];
  const display: Partial<Record<number, NonNullable<ExperienceRow[3]>>> = {
    1: { title: 'Flight Training Received', description: 'Receive flight training from an authorized instructor.' },
    3: { title: 'Cross-Country Flight Training', description: `Receive this training in a ${aircraft} airplane.` },
    4: { title: 'Night Flight Training', description: `Receive this training in a ${aircraft} airplane.` },
    7: { title: 'Night Full-Stop Landings', description: 'Each landing must involve a flight in the traffic pattern.' },
    8: { title: 'Flight Training Solely by Reference to Instruments', description: `Receive this training in a ${aircraft} airplane.` },
    9: { title: 'Practical Test Preparation Flight Training', description: `Receive this training in a ${aircraft} airplane within the required two-calendar-month period.` },
    12: { title: 'Full-Stop Landings', description: 'Make the landings during the qualifying long solo cross-country flight.' },
    13: { title: 'Straight-Line Segment', description: 'Meet this distance on one segment of the qualifying long solo cross-country flight.' },
    14: { title: 'Solo Takeoffs', description: 'Make the takeoffs at an airport with an operating control tower.' },
    15: { title: 'Solo Full-Stop Landings', description: 'Make the landings at an airport with an operating control tower. Each landing must involve a flight in the traffic pattern.' },
  };
  return rows.map(([subject, minimum, paragraph = ''], index) => [subject, minimum, `${basis}${paragraph}`, display[index]]);
}

export const maintenanceRows: MaintenanceRow[] = [
  ['Annual inspection', 'Applicable 12-calendar-month inspection.', '91.409(a)', 'date'],
  ['100-hour inspection', 'Applies when carrying a person other than a crewmember for hire, or when giving flight instruction for hire in an aircraft provided by the person giving that instruction. Verify applicability and remaining time in service; a checkride alone does not trigger this requirement.', '91.409(b)', 'hours'],
  ['Airworthiness Directives (ADs)', 'Verify applicable airframe, engine, propeller and appliance AD compliance, including recurring requirements and next due dates.', '91.403', 'both'],
  ['ELT inspection', 'Applicable 12-calendar-month inspection. Verify battery expiration or replacement requirements separately.', '91.207(d)', 'date'],
  ['ELT battery replacement or recharge', 'Check the marked expiration date and the maintenance entry. Replacement or recharge is required after more than one cumulative hour of use or when 50% of useful battery life (or useful charge life for rechargeable batteries) has expired, as applicable.', '91.207(c)', 'date'],
  ['Transponder inspection', 'Applicable 24-calendar-month inspection.', '91.413', 'date'],
  ['Altimeter/static/altitude reporting system', 'For applicable IFR operations, verify the 24-calendar-month tests and inspections for the altimeter, static pressure system, and automatic pressure altitude reporting equipment.', '91.411', 'date'],
  ['VOR check', 'Applicable 30-day operational check if using VOR equipment under IFR.', '91.171', 'date'],
  ['Life-limited components and special inspections', 'Verify compliance with relevant limitations and inspection programs.', '91.403', 'both'],
  ['Maintenance entries', 'Verify appropriate signatures and approvals for return to service.', '91.417'],
  ['Inoperative equipment', 'If applicable, evaluate and address discrepancies under the applicable operating and maintenance rules.', '91.213'],
  ['Practical test suitability', 'Ensure inoperative equipment cannot interfere with required test tasks, even if the aircraft may otherwise be operated legally.', '61.45'],
  ['Required airspace equipment', 'Verify applicable transponder, ADS-B and communication equipment.', '91.215 / § 91.225'],
  ['Operating limitations and supplemental type certificates', 'Check applicable operating limitations and approved supplements, including for modified aircraft and aircraft with a special airworthiness certificate.', '91.9'],
];

export const guideSections: GuideSection[] = [
  { id: 'timeline', title: 'Preparation Timeline', short: 'Preparation timeline', groups: [
    group(undefined, notes(
      ['After written confirmation', 'A request is not a confirmed appointment. Confirm the details and reserve a suitable aircraft for the full test period.'],
      ['About 10 days before', 'Review and acknowledge the assigned briefing when it arrives. Contact Ryan if you have not received it or need clarification.'],
      ['At least seven days before', 'Aim to have your IACRA application completed, reviewed and electronically signed by your recommending instructor.'],
      ['About 48 hours before', 'Resolve any outstanding documentation, eligibility or airworthiness questions with your instructor or Ryan.'],
      ['Within 24 hours', 'Reconfirm aircraft and arrival arrangements. Check forecast conditions against your personal minimums and contact Ryan in advance if conditions may prevent a safe test. Plan to arrive about 15 minutes early unless instructed otherwise.'],
    )),
  ] },
  { id: 'eligibility', title: 'Applicant Eligibility and IACRA', short: 'Eligibility & IACRA', groups: [
    group('General eligibility', checks(
      ['Age', 'Be at least 17 years old for a Private Pilot Airplane Certificate.'],
      ['English proficiency', 'Meet the applicable FAA English language requirements.'],
      ['Pilot certificate', 'Hold the applicable student, sport, recreational or existing pilot certificate for your pathway.'],
      ['Medical qualification', 'Hold a valid medical certificate with at least third-class privileges, or meet BasicMed eligibility and operating limitations when applicable.'],
      ['Knowledge test and IACRA record', 'When required, confirm the Airman Knowledge Test Report is passing and within the applicable 24-calendar-month period, and verify the correct test is associated with your application.'],
      ['Identification', 'Ensure your legal name and personal information are consistent across your identification, FAA records and IACRA application.'],
      ['U.S. Agent for Service', 'If applicable, verify that the required designation has been completed through the FAA USAS portal.'],
    )),
    group('IACRA application', checks(
      ['Application pathway and aircraft details', 'Select Pilot → Private Pilot → Standard → the applicable Part 61 or Part 141 basis → Original or Added Category/Class, as appropriate. Verify the airplane rating and aircraft information.'],
      ['Aeronautical experience totals', 'Reconcile your application against actual logbook and training records. Do not round up or double-count time.'],
      ['Instructor recommendation', 'Submit the application and have your recommending instructor review and electronically sign FAA Form 8710-1. The IACRA signature does not replace required logbook endorsements.'],
    ), text('Use your existing IACRA account and FAA Tracking Number (FTN); avoid creating duplicate accounts and never share your password. Check experience against the applicable audit or special pathway below.'), { kind: 'reminders', topic: 'eligibility' }, refs(...rules('61.23', '61.39', '61.103'), iacra, usas)),
  ] },
  { id: 'experience', title: 'Aeronautical Experience Audit — Part 61', short: 'Experience audit', only: ['asel', 'amel'], groups: [
    conditional(['asel'], 'Private Pilot — Airplane Single-Engine Land, § 61.109(a)', { kind: 'experience', aircraft: 'single-engine' }),
    conditional(['amel'], 'Private Pilot — Airplane Multiengine Land, § 61.109(b)', { kind: 'experience', aircraft: 'multiengine' },
      callout('The 10 hours of solo experience and associated requirements under § 61.109(b)(5) may be accomplished in an airplane, subject to applicable requirements. Do not confuse initial multiengine certification with an additional multiengine class rating.')),
    group('Common logbook issues', observations(
      ['Cross-country distance', 'Qualifying Private Pilot Airplane cross-country experience must include a landing more than 50 NM straight-line distance from the original departure point under § 61.1. The required night cross-country training flight must also exceed 100 NM total. A route can exceed 100 NM overall and still fail the cross-country definition.'],
      ['Long solo cross-country', 'Verify the 150 NM total route, full-stop landings at three points, a straight-line segment exceeding 50 NM between departure and landing locations, and the applicable cross-country definition.'],
      ['Night flights', 'Document takeoffs and landings separately. Logging night flight time does not establish that the takeoff occurred at night. Know the different time periods for logging night, aircraft lighting and night passenger currency.'],
      ['Instrument training', 'Verify entries document straight and level flight, constant-airspeed climbs and descents, turns to headings, unusual attitude recovery, radio communications and appropriate navigation systems/facilities and radar services.'],
      ['Practical test preparation', 'Ensure the three hours of required preparation training and the applicable endorsements are valid on the actual test date, especially after rescheduling.'],
      ['Solo time', 'Flight time with another person aboard is not solo. Do not substitute dual received, other PIC time, or instructor-on-board PIC-duty credit available under a different rule for the § 61.109 solo requirement.'],
      ['Training record quality', TRAINING_LOG_GUIDANCE],
    ), refs(...rules('61.1', '61.51', '61.109'), digest)),
    group('Optional qualifying flight records', { kind: 'flights' }),
    group('Simulator and flight training device credit', text('Under § 61.109(k), up to 2.5 hours of authorized-instructor training in a qualifying full flight simulator or flight training device representing the appropriate aircraft may count toward required flight training. Up to 5 hours may count in an applicable course at a Part 142-certificated training center. An approved Part 142 private pilot course may qualify for the separate 35-hour total provision in § 61.109(k)(3), unless the FAA approves fewer hours. Verify device, course and credit with your instructor; this provision does not convert device time to solo aircraft flight time.'), refs(cfr('61.109'))),
  ] },
  { id: 'pathways', title: 'Special Certification Pathways', short: 'Special pathways', only: ['part141', 'class', 'category'], groups: [
    conditional(['part141'], 'Part 141 graduates', checks(
      ['Approved course completion', 'Complete the applicable FAA-approved curriculum.'],
      ['Graduation period', 'Confirm the practical test can be passed within 60 days after graduation to qualify under § 61.71(a).'],
    ), callout('Do not automatically apply Part 61 minimum hours to qualifying Part 141 graduates. If graduation credit is no longer available, review the appropriate eligibility pathway with your instructor. Review applicable knowledge test and § 61.39 endorsement requirements in the sections above and below.'), { kind: 'reminders', topic: 'graduation' }, refs(...rules('61.39', '61.71', '141.95'))),
    conditional(['class'], 'Additional airplane class rating — § 61.63(c)', checks(
      ['Existing pilot certificate', 'Hold the applicable airplane category rating.'],
      ['Training and proficiency', 'Complete training for the additional class sought.'],
      ['PIC authorization', 'Obtain any required authorization or aircraft-specific endorsements before operating independently prior to issuance of the new rating.'],
    ), text('Review the ACS Additional Rating Task Table with your instructor and verify the § 61.63(c) endorsement in Required Endorsements.'), callout('Applicants adding a class rating at the same certificate level generally do not need to repeat the initial aeronautical experience minima or complete another knowledge test when eligible under § 61.63(c).')),
    conditional(['category'], 'Additional aircraft category — § 61.63(b)', checks(
      ['Applicable experience', 'Verify aeronautical experience under the § 61.109 requirements for the new category and airplane class, or confirm that the applicable approved course qualifies for graduation credit under § 61.71.'],
      ['Ground and flight training', 'Complete applicable ground and flight training for the new category and class, review the areas of operation under § 61.107(b), and verify the instructor’s § 61.63(b) endorsement.'],
    ), text('Use the ratings question in the dashboard to check the § 61.63(b)(4) knowledge test exception. If you are unsure, verify applicability with your instructor. Review the applicable ACS Additional Rating Task Table with your instructor.'), callout('An additional category rating does not qualify for the experience relief available to a class add-on under § 61.63(c).'), refs(...rules('61.63', '61.71', '61.107', '61.109'), acs)),
  ] },
  { id: 'endorsements', title: 'Required Endorsements', short: 'Endorsements', groups: [
    group(undefined, text('Review AC 61-65K, Appendix A, with your instructor. Endorsements must be properly dated and signed and include the applicable instructor certificate details and recent experience end date or certificate expiration date. The samples are guidance, not endorsements issued by this checklist. One legally sufficient entry can cover multiple requirements; verify that it addresses each applicable provision.'), refs(ac)),
    group('Practical Test Eligibility Endorsements — As applicable', endorsements(
      ['A.36 — Aeronautical knowledge test', '§§ 61.35(a)(1), 61.103(d) and 61.105. Review the historical authorization if required; it does not need to be reissued just because the practical test is next.', undefined, [sample('A.36')]],
      ['A.1 — Practical test prerequisites', '§ 61.39(a)(6)(i) and (ii). Verify the required preparation training was received and logged within the two calendar months preceding the month of application, and the applicant was found prepared. When § 61.109(a)(4) or (b)(4) applies, separately verify three hours of practical test preparation training in the applicable airplane class within the preceding two calendar months from the month of the test. Verify both windows after rescheduling.', undefined, [sample('A.1')]],
      ['A.2 — Knowledge test deficiencies', '§ 61.39(a)(6)(iii), as applicable. Confirm you reviewed the deficient knowledge areas with your instructor and obtained the appropriate endorsement.', undefined, [sample('A.2')]],
    ), { kind: 'reminders', topic: 'training' }, { kind: 'knowledge' },
    refs(['Debrief Digest: Turn Knowledge-Test Deficiencies into Scenarios', digestTopic('knowledge-test-deficiencies')])),
    conditional(['initial'], 'Initial Private Pilot flight proficiency', endorsements(
      ['A.37 — Private Pilot flight proficiency and practical test', '§§ 61.103(f), 61.107(b) and 61.109. Verify completion of applicable training, experience and preparation for the category and class sought.', undefined, [sample('A.37')]],
    )),
    conditional(['initial', 'category'], 'Historical Training and Solo Endorsements — When applicable', endorsements(
      ['A.3 — Pre-solo aeronautical knowledge', '§ 61.87(b).', undefined, [sample('A.3')]],
      ['A.4 — Pre-solo flight training and proficiency', '§ 61.87(c).', undefined, [sample('A.4')]],
      ['A.6/A.7 — Initial or subsequent 90-day solo authorization', '§§ 61.87(n) and (p). Confirm the specific make and model is covered.', undefined, [sample('A.6'), sample('A.7')]],
      ['A.9 — Solo cross-country authorization', '§ 61.93(c)(1) and (2).', undefined, [sample('A.9')]],
      ['A.10 — Individual solo cross-country planning approval', '§ 61.93(c)(3).', undefined, [sample('A.10')]],
      ['A.5, A.8, A.11, A.12 and A.13', 'Applicable night solo, limited/repeated cross-country and Class B authorizations if those operations were conducted.', undefined, (['A.5', 'A.8', 'A.11', 'A.12', 'A.13'] as const).map(id => sample(id))],
    ), callout('Verify endorsements were valid when each qualifying solo flight occurred. If flying solo to or from the test, ensure endorsements are current and operating limitations are satisfied. The practical test endorsement does not authorize a student solo repositioning flight.')),
    conditional(['class', 'category'], 'Additional rating endorsement — When applicable', endorsements(
      ['A.78 — Additional category or class rating', 'Verify the instructor’s endorsement attests to competency in the applicable knowledge areas and proficiency in the applicable areas of operation under § 61.63(b)(2) for a category or § 61.63(c)(1) for a class.', undefined, [sample('A.78', text('Adapt the FAA sample to name the actual category or class sought; the sample ends with “type rating.”'))]],
    )),
    conditional(['retest'], 'Retest Endorsements — After a Notice of Disapproval', endorsements(
      ['A.77 — Retesting following failure of a knowledge or practical test, § 61.49', 'Verify additional training and the required proficiency endorsement following a Notice of Disapproval.', undefined, [sample('A.77')]],
    )),
    group('Aircraft-Specific and Conditional Endorsements', endorsements(
      ['Aircraft-specific endorsements/PIC authorization', 'If applicable, review the § 61.31 endorsements A.72–A.76 based on the aircraft and who will act as PIC. These are not universal test prerequisites.', undefined, aircraftEndorsementSamples],
      ['Other endorsements', 'Any required by the specific certification pathway or certificate limitations.'],
    ), observations(['Missing signatures or referrals', 'Confirm that each underlying entry and endorsement supports the exact activity, pathway and date. Checking a box does not issue or replace an endorsement.'])),
  ] },
  { id: 'airworthiness', title: 'Aircraft Airworthiness and Maintenance', short: 'Aircraft & maintenance', groups: [
    group(undefined, text('Provide a suitable, airworthy aircraft capable of performing the required ACS tasks under § 61.45.')),
    group('Aircraft documents and equipment', checks(
      ['Airworthiness certificate', 'Valid and properly displayed.'],
      ['Registration certificate', 'Valid for the aircraft.'],
      ['AFM/POH', 'Applicable approved operating limitations and relevant supplements.'],
      ['Weight and balance', 'Current aircraft-specific data and equipment list.'],
      ['Placards and markings', 'Required information present and legible.'],
      ['Radio station authorization', 'If required for the operation.'],
      ['Flight equipment', 'Appropriate controls, instruments, seats, restraints and communication equipment to complete the practical test.'],
      ['Special airworthiness certificates', 'For a special-category or experimental aircraft, review operating limitations and confirm suitability for testing.'],
    )),
    conditional(['multiengine'], 'AMEL aircraft documents', text('Have the multiengine airplane’s applicable POH/AFM, performance charts and supplements for the actual aircraft configuration available, including any installed equipment that changes performance.')),
    group('Maintenance records', { kind: 'maintenance' },
      callout('Bring or arrange access to the relevant airframe, engine and propeller records on test day. A status sheet or spreadsheet may organize information, but it does not replace the underlying signed records.'),
      observations(['Locate the actual inspection and AD compliance entries', 'Be prepared to find the signed entries and explain how you determined that the aircraft is airworthy.']),
      refs(['Debrief Digest: Establish Airworthiness from the Actual Records', digestTopic('maintenance-records-and-airworthiness-directives')]),
      refs(...rules('61.45', '91.7', '91.9', '91.171', '91.203', '91.205', '91.207', '91.213', '91.403', '91.409', '91.411', '91.413', '91.417'), INOPERATIVE_EQUIPMENT_GUIDANCE)),
  ] },
  { id: 'planning', title: 'Assigned Scenario and Flight Planning', short: 'Scenario & flight planning', groups: [
    group(undefined,
      text('Your individual test briefing provides the assigned scenario. Use the aircraft, passenger and baggage information, departure and destination, and forecast conditions for your assignment. Do not assume a sample route or passenger weight applies.'),
      text('Plan the VFR outbound leg unless otherwise instructed. Paper navigation logs, ForeFlight or another familiar method are acceptable. You do not need to submit flight planning in advance.')),
    group('Prepare these deliverables', checks(
      ['Route and navigation log', 'Prepare your outbound route with visual checkpoints, leg distances and times, headings, wind corrections, groundspeeds and fuel. Include applicable true-to-magnetic conversions, compass deviation, cruising altitudes, terrain and obstacle clearance, airspace, frequencies, navigation aids and diversion options.'],
      ['Weather briefing, NOTAMs and TFRs', 'Bring current information from reliable sources for the route and airports. Review applicable METARs, TAFs, forecasts, winds aloft and advisories, plus closures, runway conditions and restrictions. Identify hazards and personal minimums and note any reason to delay, divert or cancel.'],
      ['Scenario weight and balance', 'Use current data for the assigned aircraft, fuel, and the passenger weights and baggage specified in the scenario, not the examiner’s actual loading information. Check applicable ramp, takeoff, landing and baggage limits and takeoff and landing CG after fuel burn. Identify any loading limits that make the scenario infeasible.'],
      ['Scenario performance and fuel', 'Use the applicable POH/AFM to prepare takeoff and landing data for the runways and expected conditions. Account for density altitude, wind, runway surface and slope, obstacles and safety margins. Include start, taxi, climb, cruise, descent, contingencies, legal VFR fuel reserves (§ 91.151) and a personal reserve.'],
      ['Actual practical test flight calculations', `Prepare separate weight-and-balance and performance calculations for the actual aircraft, occupants, equipment, fuel, airports and conditions. ${EXAMINER_LOADING_DETAILS}`],
    ), callout('Bring both sets of calculations: the assigned scenario and the actual practical test flight. Update them for actual conditions on test day.'),
    text('If using electronic planning, verify the aircraft profile and performance inputs and be ready to explain the calculations. Discuss VFR flight plan procedures versus flight following and aircraft-specific fuel procedures with your instructor as applicable.'),
    refs(...rules('91.103', '91.113', '91.119', '91.151', '91.155', '91.159'), weather, aim,
      ['Debrief Digest: Check Electronic Planning and Weight-and-Balance Inputs', digestTopic('oral-and-ground-private-pilot-navigation')])),
  ] },
  { id: 'observations', title: 'ACS and Debrief Digest', short: 'ACS & Debrief Digest', groups: [
    group(undefined, text('Review the applicable Private Pilot ACS with your recommending instructor for your category and class. Use the Debrief Digest to familiarize yourself with common practical test deficiencies. Neither resource requires a checklist acknowledgement here.'), refs(acs, digest)),
  ] },
  { id: 'packing', title: 'Day-of-Test Packing Checklist', short: 'Day-of-test packing', groups: [
    group('Applicant documents', checks(
      ['Government-issued photo ID', 'Bring the valid, original identification that matches your FAA application.'],
      ['Pilot certificate', 'Original student or existing FAA certificate as applicable.'],
      ['Medical qualification', 'Valid medical certificate or applicable BasicMed documentation, including your required driver’s license and current examination/course evidence.'],
      ['Pilot logbook', 'Complete applicable training records and signed endorsements, with offline access or printouts if electronic.'],
      ['Knowledge test report', 'Have your passing Airman Knowledge Test Report available when required.'],
      ['Part 141 graduation certificate', 'When relying on approved course graduation credit, bring the original or verifiable certificate issued under § 141.95 and applicable stage-check, end-of-course and official training records.'],
      ['Retest or continuation documents', 'Bring the original Notice of Disapproval or Letter of Discontinuance, as applicable, identifying the remaining tasks.'],
      ['IACRA access', 'FTN, application ID and access to your own IACRA account.'],
    )),
    conditional(['foreign-license'], 'Foreign-license documentation, if required',
      checks(['Foreign-license documents', FOREIGN_DOCUMENTS]),
      text('If seeking administrative issuance under § 61.75, use the Foreign Pilot administrative service checklist instead of this practical test guide.'),
      refs(['Foreign Pilot administrative service checklist', FOREIGN_CHECKLIST])),
    conditional(['foreign-address'], 'U.S. Agent for Service',
      text(USAS_GUIDANCE), refs(['FAA USAS portal', USAS_PORTAL])),
    group('Flight planning and aircraft records', checks(
      ['Flight planning materials available', `Bring the assigned scenario, navigation log, current weather/NOTAM/TFR information and both sets of weight-and-balance, performance and fuel calculations. Use the assigned passenger weights and baggage for the scenario. For the actual flight: ${EXAMINER_LOADING_DETAILS} Have your calculations available to discuss and update on test day.`],
      ['Charts and airport information', 'Current sectionals, Chart Supplement or current electronic equivalents.'],
      ['Aircraft documentation', 'POH/AFM, supplements, current checklists and required documents.'],
      ['Maintenance records', 'Applicable airframe, engine, propeller and supporting airworthiness records.'],
    )),
    group('Equipment and personal items', checks(
      ['Headset'],
      ['View-limiting device', 'As applicable to the test.'],
      ['EFB/tablet', 'If using one, bring it fully charged, with charts downloaded and offline access.'],
      ['Backup power and navigation materials', 'Bring backup power if using electronic equipment, and backup navigation materials as appropriate.'],
      ['Flight planning/calculation tools', 'Bring paper and writing materials.'],
      ['Corrective lenses or other required personal equipment', 'Bring these if required by your medical qualification or operating limitations.'],
      ['Practical test fee'],
      ['Appointment arrangements', 'Confirm the time, meeting location, assigned briefing and aircraft arrangements.'],
    ), text('Optional personal items: water, a snack, weather-appropriate clothing and a copy of your completed checklist for your own reference.')),
  ] },
  { id: 'test-day', title: 'What to Expect on Test Day', short: 'What to expect', groups: [
    group(undefined, text(INITIAL_PRIVATE_DURATION), notes(
      ['Paperwork and eligibility review', 'Approximately 30 minutes.'],
      ['Ground evaluation', `${PRIVATE_GROUND_DURATION}.`],
      ['Aircraft preparation and preflight', 'Approximately 30 minutes.'],
      ['Flight evaluation', `${PRIVATE_FLIGHT_DURATION}.`],
      ['Debrief and paperwork', 'Approximately 15 minutes.'],
    ), text('Complete the ground portion satisfactorily before proceeding to flight. Oral questioning may continue throughout the practical test.'),
    callout('We must have a reasonable expectation of completing the practical test safely before starting. Weather, airworthiness, personal minimums and other safety concerns may warrant postponement or discontinuance.'),
    text('Under § 61.47, the examiner represents the FAA and is not pilot in command unless the examiner agrees by prior arrangement with the applicant or the person who otherwise would act as PIC. Confirm who will act as PIC and any necessary qualifications or arrangements before flight.'), refs(cfr('61.47'))),
    conditional(['retest'], 'Retests — Following a Notice of Disapproval',
      text('Use the notice to identify outstanding tasks. Complete required training and the § 61.49 endorsement, and submit the applicable IACRA application with a fresh instructor recommendation. Recheck eligibility before the new appointment.'), refs(cfr('61.49'))),
    conditional(['continuation'], 'Continuations — Following a Letter of Discontinuance',
      text('Use the letter to identify what remains and coordinate completion. Keep the application in order and recheck applicable knowledge test, medical and endorsement dates before the new appointment.')),
    conditional(['retest', 'continuation'], 'Credit for previously satisfactory areas', callout('Under § 61.43(f), pass the remainder within 60 days after the date the practical test was discontinued; present the original Notice of Disapproval or Letter of Discontinuance as appropriate and a properly completed and signed application. Complete any additional training needed and obtain applicable instructor endorsements.'),
    { kind: 'reminders', topic: 'credit' }, refs(cfr('61.43'))),
    group(undefined, refs(['Published practical test fee, retest and discontinuance policies', '/faq#booking-policies'], ['Current practical test fees', '/#services-section'])),
  ] },
  { id: 'final-review', title: 'Final Applicant and Instructor Review', short: 'Final review', groups: [
    group(undefined, text('Resolve any unchecked items or outstanding questions with your recommending instructor or Ryan before test day. You do not need to submit the checklist.')),
  ] },
  { id: 'references', title: 'Official FAA References', short: 'Official references', groups: [
    group(undefined, refs(acs, ac, ['14 CFR Part 61', 'https://www.ecfr.gov/current/title-14/part-61'],
      cfr('61.109', '14 CFR § 61.109 — Aeronautical Experience'),
      cfr('61.63', '14 CFR § 61.63 — Additional Aircraft Ratings'),
      ['14 CFR Part 91', 'https://www.ecfr.gov/current/title-14/part-91'], aim, handbooks, weather, iacra, usas)),
  ] },
];
