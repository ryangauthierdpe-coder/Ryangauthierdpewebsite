import { PRIVATE_ACS } from '../official-references';
import { INITIAL_PRIVATE_DURATION, PRACTICAL_TEST_PAYMENT, PRIVATE_FLIGHT_DURATION, PRIVATE_GROUND_DURATION } from './preparation-shared';

export type Pathway = 'asel' | 'amel' | 'initial' | 'part141' | 'class' | 'category' | 'retest' | 'continuation' | 'multiengine';

type Item = readonly [subject: string, description?: string];
type Reference = readonly [label: string, href: string];
export type Block =
  | { kind: 'checks'; items: Item[]; logbook?: boolean; optional?: boolean }
  | { kind: 'notes' | 'observations'; items: Item[] }
  | { kind: 'text' | 'callout'; text: string }
  | { kind: 'links'; links: Reference[] }
  | { kind: 'fields'; labels: string[]; notes?: boolean }
  | { kind: 'experience'; aircraft: 'single-engine' | 'multiengine' }
  | { kind: 'maintenance' | 'knowledge' | 'flights' }
  | { kind: 'reminders'; topic: 'eligibility' | 'training' | 'graduation' | 'credit' };
type Group = { title?: string; only?: Pathway[]; blocks: Block[] };
export type GuideSection = { id: string; title: string; short: string; only?: Pathway[]; groups: Group[] };

const checks = (...items: Item[]): Block => ({ kind: 'checks', items });
const endorsements = (...items: Item[]): Block => ({ kind: 'checks', items, logbook: true, optional: true });
const notes = (...items: Item[]): Block => ({ kind: 'notes', items });
const observations = (...items: Item[]): Block => ({ kind: 'observations', items });
const text = (value: string): Block => ({ kind: 'text', text: value });
const callout = (value: string): Block => ({ kind: 'callout', text: value });
const group = (title: string | undefined, ...blocks: Block[]): Group => ({ title, blocks });
const conditional = (only: Pathway[], title: string, ...blocks: Block[]): Group => ({ title, only, blocks });
const fields = (labels: string[], notes = false): Block => ({ kind: 'fields', labels, notes });
const refs = (...links: Reference[]): Block => ({ kind: 'links', links });
const cfr = (section: string, label = `§ ${section}`): Reference => [label, `https://www.ecfr.gov/current/title-14/section-${section}`];
const rules = (...sections: string[]): Reference[] => sections.map(section => cfr(section));
const acs: Reference = ['Private Pilot for Airplane Category ACS (FAA-S-ACS-6C)', PRIVATE_ACS];
const ac: Reference = ['FAA AC 61-65K — Certification: Pilots and Flight and Ground Instructors', 'https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_61-65K.pdf'];
const iacra: Reference = ['IACRA', 'https://iacra.faa.gov/'];
const usas: Reference = ['U.S. Agent for Service FAQ', 'https://usas.faa.gov/faq'];
const aim: Reference = ['FAA Aeronautical Information Manual (AIM)', 'https://www.faa.gov/air_traffic/publications/'];
const handbooks: Reference = ['FAA Aviation Handbooks and Manuals', 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation'];
const weather: Reference = ['FAA Aviation Weather Handbook', 'https://www.faa.gov/regulationspolicies/handbooksmanuals/aviation/faa-h-8083-28-aviation-weather-handbook'];
const digest: Reference = ['Debrief Digest', '/debrief-digest'];

export const privatePilotTitle = 'Private Pilot Checkride Preparation Guide & Checklist';
export const introduction = [
  'Use this guide to prepare for your practical test and verify your eligibility, documentation, aircraft airworthiness and flight planning. Review it independently and with your flight instructor before your appointment.',
  'You do not need to submit your completed checklist, logbook, endorsements, aircraft maintenance records or flight planning to me in advance. IACRA is the separate FAA certification application. If you or your instructor have questions about your eligibility or preparation, feel free to contact me before your practical test.',
  'Not every item applies to every applicant. Requirements differ for initial certification, additional category/class ratings, approved Part 141 courses, retests and continuations. Use the current FAA regulations and applicable Airman Certification Standards (ACS) with this guide.',
];

export function experienceRows(aircraft: 'single-engine' | 'multiengine'): Item[] {
  return [
    ['Total flight experience', '40 hours'],
    ['Flight training with an authorized instructor', '20 hours'],
    [`Solo flight in ${aircraft === 'single-engine' ? 'a single-engine airplane' : 'an airplane'}`, '10 hours'],
    [`Cross-country flight training in a ${aircraft} airplane`, '3 hours'],
    [`Night flight training in a ${aircraft} airplane`, '3 hours'],
    ['Qualifying night cross-country flight', 'More than 100 NM total'],
    ['Night takeoffs', '10'],
    ['Night full-stop landings, each involving a traffic pattern', '10'],
    [`Flight training solely by reference to instruments in a ${aircraft} airplane`, '3 hours'],
    [`Practical test preparation in a ${aircraft} airplane within the required two-calendar-month period`, '3 hours'],
    ['Solo cross-country time', '5 hours'],
    ['Qualifying long solo cross-country flight', '150 NM total'],
    ['Full-stop landings during long solo cross-country', '3 points'],
    ['One straight-line segment during that flight', 'More than 50 NM'],
    ['Solo takeoffs at an airport with an operating control tower', '3'],
    ['Solo full-stop landings at an airport with an operating control tower, each involving a traffic pattern', '3'],
  ];
}

export const maintenanceRows: Item[] = [
  ['Annual inspection', 'Applicable 12-calendar-month inspection under § 91.409.'],
  ['100-hour inspection', '§ 91.409(b) applies when carrying a person other than a crewmember for hire, or when giving flight instruction for hire in an aircraft provided by the person giving that instruction. Verify applicability and remaining time in service; a checkride alone does not trigger this requirement.'],
  ['Airworthiness Directives (ADs)', 'Verify applicable airframe, engine, propeller and appliance AD compliance, including recurring requirements and next due dates.'],
  ['ELT inspection', 'Applicable 12-calendar-month inspection under § 91.207. Verify battery expiration or replacement requirements separately.'],
  ['ELT battery replacement or recharge', '§ 91.207(c): Check the marked expiration date and the maintenance entry. Replacement or recharge is required after more than one cumulative hour of use or when 50% of useful battery life (or useful charge life for rechargeable batteries) has expired, as applicable.'],
  ['Transponder inspection', 'Applicable 24-calendar-month inspection under § 91.413.'],
  ['Altimeter/static/altitude reporting system', 'Applicable 24-calendar-month inspection for IFR operations under § 91.411.'],
  ['VOR check', 'Applicable 30-day operational check if using VOR equipment under IFR (§ 91.171).'],
  ['Life-limited components and special inspections', 'Verify compliance with relevant limitations and inspection programs.'],
  ['Maintenance entries', 'Verify appropriate signatures and approvals for return to service.'],
  ['Inoperative equipment', 'Evaluate and address discrepancies in accordance with § 91.213 and applicable maintenance rules.'],
  ['Practical test suitability', 'Ensure inoperative equipment cannot interfere with required test tasks, even if the aircraft may otherwise be operated legally.'],
  ['Required airspace equipment', 'Verify applicable transponder, ADS-B and communication equipment.'],
  ['Operating limitations and supplemental type certificates', 'Check applicable operating limitations and approved supplements, including for modified aircraft and aircraft with a special airworthiness certificate.'],
];

export const guideSections: GuideSection[] = [
  { id: 'timeline', title: 'Preparation Timeline', short: 'Preparation timeline', groups: [
    group('Once your appointment is confirmed', checks(
      ['Appointment details', 'Confirm the date, time, location and certificate or rating sought. A submitted appointment request is not a confirmed appointment.'],
      ['Aircraft reservation', 'Coordinate with your instructor and reserve a suitable aircraft for the entire test period.'],
      ['Eligibility', 'Verify your aeronautical experience, knowledge test, training and endorsements.'],
      ['Maintenance records', 'Locate the airframe, engine and propeller records and arrange access on test day.'],
      ['ACS and Debrief Digest', 'Review the current Private Pilot ACS and recurring issues discussed in the Debrief Digest.'],
    ), refs(acs, digest)),
    group('Approximately 10 days before the test', checks(
      ['Practical test briefing', 'Review and acknowledge the assigned scenario and appointment instructions when received.'],
      ['Aircraft and arrival arrangements', 'Verify the registration, location, parking, travel and repositioning arrangements.'],
      ['Questions', 'Contact me if you have not received the briefing or need clarification.'],
    )),
    group('Approximately 7 days before the test', checks(
      ['IACRA', 'Aim to complete your application and have your recommending instructor review and electronically sign it at least seven days before the test.'],
      ['Application accuracy', 'Verify the correct certificate, category/class and certification pathway.'],
      ['Instructor signature', 'Confirm your instructor has signed the application. Submission by the applicant alone does not complete the recommendation.'],
    )),
    group('Approximately 48 hours before the test', checks(
      ['Logbook and endorsements', 'Complete a final independent or instructor-assisted review of your experience and endorsement records.'],
      ['Aircraft airworthiness', 'Confirm inspections, maintenance documentation and equipment status.'],
      ['Outstanding concerns', 'Resolve eligibility or airworthiness discrepancies. Contact me if clarification is helpful.'],
      ['Payment', 'Review the applicable fee and accepted payment methods.'],
    )),
    group('Within 24 hours of the test', checks(
      ['Weather and NOTAMs', 'Evaluate forecast conditions, personal minimums, airport conditions and flight restrictions.'],
      ['Weather concerns', 'Contact me in advance if conditions may prevent safe completion of the flight.'],
      ['Flight planning', 'Complete the assigned scenario and plan to update your calculations for actual conditions on test day.'],
      ['Aircraft availability and equipment', 'Reconfirm the aircraft and pack your documents, equipment and payment.'],
      ['Arrival', 'Plan to arrive approximately 15 minutes before your appointment unless arrangements specify otherwise.'],
    )),
  ] },
  { id: 'eligibility', title: 'Applicant Eligibility and IACRA', short: 'Eligibility & IACRA', groups: [
    group('General eligibility', checks(
      ['Age', 'Be at least 17 years old for a Private Pilot Airplane Certificate.'],
      ['English proficiency', 'Meet the applicable FAA English language requirements.'],
      ['Pilot certificate', 'Hold the applicable student, sport, recreational or existing pilot certificate for your pathway.'],
      ['Medical qualification', 'Hold a valid medical certificate with at least third-class privileges, or meet BasicMed eligibility and operating limitations when applicable.'],
      ['Medical limitations', 'Bring required corrective lenses or other equipment specified by your medical qualification.'],
      ['Aeronautical experience and training', 'Verify all applicable eligibility requirements have been met.'],
      ['Knowledge test', 'Have a passing Airman Knowledge Test Report when required and confirm it remains valid within the applicable 24-calendar-month period.'],
      ['Identification', 'Ensure your legal name and personal information are consistent across your identification, FAA records and IACRA application.'],
      ['U.S. Agent for Service', 'If applicable, verify that the required designation has been completed through the FAA USAS portal.'],
    )),
    group('IACRA application', checks(
      ['Existing account', 'Use your existing IACRA account and FAA Tracking Number (FTN). Avoid creating duplicate accounts.'],
      ['Application pathway', 'Select Pilot → Private Pilot → Standard → the applicable Part 61 or Part 141 basis → Original or Added Category/Class, as appropriate.'],
      ['Category and class', 'Verify the correct airplane rating and aircraft information.'],
      ['Aeronautical experience totals', 'Reconcile your application against actual logbook and training records. Do not round up or double-count time.'],
      ['Knowledge test information', 'Verify the correct test is associated with the application when required.'],
      ['Instructor recommendation', 'Submit the application and have your recommending instructor complete the review and electronic signature.'],
      ['FTN and application ID', 'Have both available on test day.'],
      ['IACRA access', 'Be able to sign into your own account for electronic signatures. Never share your password.'],
    ), { kind: 'reminders', topic: 'eligibility' }, refs(...rules('61.23', '61.39', '61.103'), iacra, usas)),
  ] },
  { id: 'experience', title: 'Aeronautical Experience Audit — Initial Part 61 Applicants', short: 'Experience audit', only: ['asel', 'amel'], groups: [
    conditional(['asel'], 'Initial Private Pilot — Airplane Single-Engine, § 61.109(a)', { kind: 'experience', aircraft: 'single-engine' }),
    conditional(['amel'], 'Initial Private Pilot — Airplane Multiengine, § 61.109(b)', { kind: 'experience', aircraft: 'multiengine' },
      callout('The 10 hours of solo experience and associated requirements under § 61.109(b)(5) may be accomplished in an airplane, subject to applicable requirements. Do not confuse initial multiengine certification with an additional multiengine class rating.')),
    group('Common logbook issues', observations(
      ['Cross-country distance', 'Qualifying Private Pilot Airplane cross-country experience must include a landing more than 50 NM straight-line distance from the original departure point under § 61.1. The required night cross-country training flight must also exceed 100 NM total. A route can exceed 100 NM overall and still fail the cross-country definition.'],
      ['Long solo cross-country', 'Verify the 150 NM total route, full-stop landings at three points, a straight-line segment exceeding 50 NM between departure and landing locations, and the applicable cross-country definition.'],
      ['Night flights', 'Document takeoffs and landings separately. Logging night flight time does not establish that the takeoff occurred at night. Know the different time periods for logging night, aircraft lighting and night passenger currency.'],
      ['Instrument training', 'Verify entries document straight and level flight, constant-airspeed climbs and descents, turns to headings, unusual attitude recovery, radio communications and appropriate navigation systems/facilities and radar services.'],
      ['Practical test preparation', 'Ensure the three hours of required preparation training and the applicable endorsements are valid on the actual test date, especially after rescheduling.'],
      ['Solo time', 'Flight time with another person aboard is not solo flight time merely because you manipulated the controls.'],
      ['Training record quality', 'Review the underlying entries, not just totals. Verify the date, aircraft, route, duration, training provided and required instructor signature and certificate information.'],
    ), refs(...rules('61.1', '61.51', '61.109'), digest)),
    group('Optional qualifying flight records', { kind: 'flights' }),
    group('Simulator and flight training device credit', text('Under § 61.109(k), up to 2.5 hours of authorized-instructor training in a qualifying full flight simulator or flight training device representing the appropriate aircraft may count toward required flight training. Up to 5 hours may count in an applicable course at a Part 142-certificated training center. An approved Part 142 private pilot course may qualify for the separate 35-hour total provision in § 61.109(k)(3), unless the FAA approves fewer hours. Verify device, course and credit with your instructor; this provision does not convert device time to solo aircraft flight time.'), refs(cfr('61.109'))),
  ] },
  { id: 'pathways', title: 'Special Certification Pathways', short: 'Special pathways', only: ['part141', 'class', 'category'], groups: [
    conditional(['part141'], 'Part 141 graduates', checks(
      ['Approved course completion', 'Complete the applicable FAA-approved curriculum.'],
      ['Graduation certificate', 'Bring the original or verifiable certificate issued under § 141.95.'],
      ['Training records', 'Bring applicable stage-check, end-of-course and official training documentation.'],
      ['IACRA', 'Select the appropriate Part 141 certification pathway.'],
      ['Knowledge test and endorsements', 'Verify applicable requirements, including § 61.39 endorsements.'],
      ['Graduation period', 'Confirm the practical test can be passed within 60 days after graduation to qualify under § 61.71(a).'],
    ), callout('Do not automatically apply Part 61 minimum hours to qualifying Part 141 graduates. If graduation credit is no longer available, review the appropriate eligibility pathway with your instructor.'), { kind: 'reminders', topic: 'graduation' }, refs(...rules('61.39', '61.71', '141.95'))),
    conditional(['class'], 'Additional airplane class rating — § 61.63(c)', checks(
      ['Existing pilot certificate', 'Hold the applicable airplane category rating.'],
      ['Training and proficiency', 'Complete training for the additional class sought.'],
      ['Instructor endorsement', 'Obtain the applicable § 61.63(c) endorsement.'],
      ['Additional Rating Task Table', 'Review the applicable ACS requirements with your instructor.'],
      ['PIC authorization', 'Obtain any required authorization or aircraft-specific endorsements before operating independently prior to issuance of the new rating.'],
    ), callout('Applicants adding a class rating at the same certificate level generally do not need to repeat the initial aeronautical experience minima or complete another knowledge test when eligible under § 61.63(c).')),
    conditional(['category'], 'Additional aircraft category — § 61.63(b)', checks(
      ['Applicable experience', 'Verify the aeronautical experience requirements for the new category.'],
      ['Ground and flight training', 'Complete the required training.'],
      ['Endorsement', 'Obtain the § 61.63(b) endorsement.'],
      ['Knowledge test', 'Determine whether another test is required based on the ratings already held.'],
      ['ACS requirements', 'Review the applicable additional-rating tasks.'],
    ), callout('An additional category rating does not automatically qualify for the experience relief available to a class add-on.'), refs(cfr('61.63'), acs)),
  ] },
  { id: 'endorsements', title: 'Required Endorsements', short: 'Endorsements', groups: [
    group(undefined, text('Review AC 61-65K, Appendix A, with your instructor. Endorsements must be properly dated and signed and include the applicable instructor certificate details and recent experience end date or certificate expiration date. This checklist is not an actual regulatory endorsement.'), refs(ac)),
    group('Practical Test Eligibility Endorsements — As applicable', endorsements(
      ['A.36 — Aeronautical knowledge test', '§§ 61.35(a)(1), 61.103(d) and 61.105. Verify the applicable endorsement authorizing the knowledge test.'],
      ['A.1 — Practical test prerequisites', '§ 61.39(a)(6)(i) and (ii). Verify the required preparation training was received and logged within the two calendar months preceding the month of application, and the applicant was found prepared. Separately, § 61.109(a)(4) or (b)(4) requires three hours of practical test preparation training in the applicable airplane class within the preceding two calendar months from the month of the test when that initial Part 61 training requirement applies. Verify both windows after rescheduling.'],
      ['A.2 — Knowledge test deficiencies', '§ 61.39(a)(6)(iii), as applicable. Verify the instructor addressed and endorsed the deficient knowledge areas.'],
    ), { kind: 'reminders', topic: 'training' }, { kind: 'knowledge' }),
    conditional(['initial'], 'Initial Private Pilot flight proficiency', endorsements(
      ['A.37 — Private Pilot flight proficiency and practical test', '§§ 61.103(f), 61.107(b) and 61.109. Verify completion of applicable training, experience and preparation for the category and class sought.'],
    )),
    group('Application endorsement', endorsements(
      ['IACRA instructor recommendation', 'Confirm the recommending instructor electronically signed the applicable FAA Form 8710-1 application.'],
    ), callout('The IACRA instructor signature does not replace the required logbook endorsements.')),
    conditional(['initial', 'category'], 'Historical Training and Solo Endorsements — When applicable', endorsements(
      ['A.3 — Pre-solo aeronautical knowledge', '§ 61.87(b).'],
      ['A.4 — Pre-solo flight training and proficiency', '§ 61.87(c).'],
      ['A.6/A.7 — Initial or subsequent 90-day solo authorization', '§§ 61.87(n) and (p). Confirm the specific make and model is covered.'],
      ['A.9 — Solo cross-country authorization', '§ 61.93(c)(1) and (2).'],
      ['A.10 — Individual solo cross-country planning approval', '§ 61.93(c)(3).'],
      ['A.5, A.8, A.11, A.12 and A.13', 'Applicable night solo, limited/repeated cross-country and Class B authorizations if those operations were conducted.'],
    ), callout('Verify endorsements were valid when each qualifying solo flight occurred. If flying solo to or from the test, ensure endorsements are current and operating limitations are satisfied. The practical test endorsement does not authorize a student solo repositioning flight.')),
    conditional(['class', 'category'], 'Additional rating endorsement — When applicable', endorsements(
      ['A.78 — Additional category or class rating', '§ 61.63(b) or (c).'],
    )),
    conditional(['retest'], 'Retest Endorsements — After a Notice of Disapproval', endorsements(
      ['A.77 — Retesting following failure of a knowledge or practical test, § 61.49', 'Verify additional training and the required proficiency endorsement following a Notice of Disapproval.'],
    )),
    group('Aircraft-Specific and Conditional Endorsements', endorsements(
      ['Aircraft-specific endorsements/PIC authorization', 'Applicable § 61.31 endorsements for category/class, complex, high-performance, pressurized aircraft or tailwheel operations, based on the aircraft and who will act as PIC.'],
      ['Other endorsements', 'Any required by the specific certification pathway or certificate limitations.'],
    ), fields(['Instructor review date'], true), observations(['Missing signatures or referrals', 'Confirm that each underlying entry and endorsement supports the exact activity, pathway and date. Checking a box does not issue or replace an endorsement.']), refs(digest)),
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
    group('Maintenance records', { kind: 'maintenance' },
      callout('Bring or arrange access to the relevant airframe, engine and propeller records on test day. A status sheet or spreadsheet may organize information, but it does not replace the underlying signed records.'),
      observations(['Locate the actual inspection and AD compliance entries', 'Be prepared to find the signed entries and explain how you determined that the aircraft is airworthy.']), refs(digest),
      refs(...rules('61.45', '91.7', '91.9', '91.171', '91.203', '91.205', '91.207', '91.213', '91.403', '91.409', '91.411', '91.413', '91.417'))),
  ] },
  { id: 'planning', title: 'Assigned Scenario and Flight Planning', short: 'Scenario & flight planning', groups: [
    group(undefined,
      text('Your individual test briefing provides the assigned scenario. Use the aircraft, passenger and baggage information, departure and destination, and forecast conditions for your assignment. Do not assume a sample route or passenger weight applies.'),
      text('Plan the VFR outbound leg unless otherwise instructed. Paper navigation logs, ForeFlight or another familiar method are acceptable. You do not need to submit flight planning in advance.')),
    group('Navigation plan', checks(
      ['Navigation log', 'Route, individual legs, checkpoints, distances and estimated times.'],
      ['Visual checkpoints', 'Identify recognizable points along the route. Do not rely solely on GPS waypoints.'],
      ['Navigation calculations', 'Winds, headings, wind corrections, groundspeeds, airspeeds, time and fuel, including applicable true-to-magnetic conversions and compass deviation.'],
      ['Cruising altitude', 'Consider terrain, obstacles, airspace, weather, aircraft performance and VFR cruising altitude rules.'],
      ['Navigation and communications', 'Identify applicable aids, frequencies, airspace boundaries and suitable diversions.'],
      ['VFR flight plan', 'Know how to file, activate and close it, as applicable, and distinguish it from VFR flight following.'],
      ['Electronic flight planning', 'Explain how the calculations were developed even when using ForeFlight or other software.'],
    )),
    group('Weather and aeronautical decision-making', checks(
      ['Weather briefing', 'Use current, reliable weather information and identify the sources.'],
      ['Weather products', 'Review applicable METARs, TAFs, graphical forecasts, winds aloft, AIRMETs/G-AIRMETs, SIGMETs and Convective SIGMETs.'],
      ['Weather hazards', 'Evaluate visibility, ceiling, wind, turbulence, icing, thunderstorms, fronts, terrain and mountain weather, as applicable.'],
      ['NOTAMs and TFRs', 'Identify airport closures, runway conditions, relevant restrictions and operating information.'],
      ['Personal minimums', 'Identify appropriate limits for the flight and explain your rationale.'],
      ['Risk mitigation', 'Consider delays, diversions, alternate destinations and cancellation.'],
    )),
    group('Weight and balance', checks(
      ['Actual aircraft data', 'Use current weight and balance information for the specific aircraft.'],
      ['Loading', 'Account for all assigned occupants, baggage and usable fuel.'],
      ['Weight limits', 'Verify ramp, takeoff, landing and baggage limits as applicable.'],
      ['Center of gravity', 'Calculate planned takeoff and landing CG, accounting for fuel burn.'],
      ['Scenario feasibility', 'Identify and resolve loading limitations. Do not assume the assigned flight is feasible.'],
    )),
    group('Aircraft performance and fuel', checks(
      ['Takeoff and landing data (TOLD)', 'Calculate using approved aircraft performance information and applicable runway and weather conditions.'],
      ['Density altitude and runway conditions', 'Account for pressure altitude, temperature, wind, runway surface, slope and obstacles as applicable.'],
      ['Performance margins', 'Apply appropriate safety margins and evaluate changes in conditions.'],
      ['Fuel plan', 'Include start, taxi, climb, cruise, descent, anticipated contingencies and applicable legal VFR reserves under § 91.151.'],
      ['Fuel management', 'Establish a reasonable personal reserve and understand tank selection and aircraft-specific fuel procedures.'],
      ['EFB verification', 'Verify aircraft profiles, weights, runway data, fuel and performance assumptions rather than relying blindly on app-generated calculations.'],
    )),
    group('Separate practical test flight calculations', checks(
      ['Actual checkride weight and balance', 'Calculate separately using the actual aircraft, your weight, examiner weight, equipment and fuel.'],
      ['Examiner weight', 'Ask me if this was not provided in your practical test briefing.'],
      ['Actual flight performance', 'Update calculations for conditions and the airports expected to be used.'],
    ), callout('The assigned cross-country scenario and the actual practical test flight are separate planning exercises. Bring both sets of calculations and update them for conditions on test day.'),
    observations(['Electronic planning is a tool, not a substitute for verification', 'Review the aircraft profile and be able to explain the inputs, calculations and margins.']),
    text('Use the applicable aircraft POH/AFM alongside these references.'), refs(...rules('91.103', '91.113', '91.119', '91.151', '91.155', '91.159'), weather, aim, digest)),
  ] },
  { id: 'readiness', title: 'Ground and Flight Readiness', short: 'Ground & flight readiness', groups: [
    group(undefined, text('Review the complete Private Pilot ACS with your instructor, including knowledge, risk management and skills for the class sought. Be prepared to apply your knowledge to practical situations, not simply recite memorized answers.'), checks(
      ['Pilot qualifications', 'Certificates, medical qualifications, privileges, limitations and recent experience.'],
      ['Airworthiness', 'Aircraft documents, inspections, AD compliance, maintenance responsibility and inoperative equipment.'],
      ['Weather and judgment', 'Weather interpretation, personal minimums and aeronautical decision-making.'],
      ['Aircraft systems', 'Limitations, performance, fuel management, equipment and abnormal/emergency procedures.'],
      ['Navigation and airspace', 'Airport markings, signs, lighting, communications, traffic patterns and diversion planning.'],
      ['Checklist discipline', 'Consistent and appropriate use of aircraft checklists.'],
      ['Avionics and EFB', 'Familiarity with installed equipment, limitations and backup methods.'],
      ['Takeoffs and landings', 'Normal, crosswind, short-field and soft-field operations as applicable.'],
      ['Approach planning', 'Stable approaches, slips and timely go-around decisions.'],
      ['Flight maneuvers', 'Appropriate steep turns, ground reference maneuvers, slow flight and stalls.'],
      ['Basic instrument flight', 'Aircraft control, unusual attitudes and navigation procedures.'],
      ['Emergency procedures', 'Emergency approaches, descents, system malfunctions and appropriate checklist use.'],
      ['Single-pilot resource management', 'Situational awareness, workload management and preventing compounding errors.'],
    )),
    conditional(['multiengine', 'class', 'category'], 'Multiengine preparation — When applicable', checks(
      ['Multiengine performance', 'Single-engine performance, aircraft limitations and applicable operating considerations.'],
      ['Aerodynamics', 'Critical engine concepts, VMC factors and directional control.'],
      ['Engine failure procedures', 'Aircraft-specific recognition, identification, verification and checklist procedures.'],
      ['Multiengine ACS tasks', 'Applicable emergency and instrument tasks, considering the rating and limitations sought.'],
    )),
    group(undefined, text('Read the Debrief Digest for practical areas of emphasis. This guide does not replace the complete ACS or your instructor’s training.'), refs(acs, digest)),
  ] },
  { id: 'observations', title: 'Examiner’s Observations', short: 'Examiner’s observations', groups: [
    group(undefined, observations(
      ['Qualifying time', 'Audit the underlying route, landing points and solo entries rather than relying on totals. Verify qualifying distances and who was aboard.'],
      ['Training and endorsement details', 'Check signatures and dates, including preparation windows after a reschedule.'],
      ['Records, planning and cockpit habits', 'Find the signed inspection entries, explain electronic flight planning calculations, and practice consistent checklist use and fuel management.'],
    ), refs(digest)),
  ] },
  { id: 'packing', title: 'Day-of-Test Packing Checklist', short: 'Day-of-test packing', groups: [
    group('Applicant documents', checks(
      ['Government-issued photo ID', 'Valid, original and matching your FAA application.'],
      ['Pilot certificate', 'Original student or existing FAA certificate as applicable.'],
      ['Medical qualification', 'Valid medical certificate or applicable BasicMed documentation, including your required driver’s license and current examination/course evidence.'],
      ['Pilot logbook', 'Complete applicable training records and signed endorsements, with offline access or printouts if electronic.'],
      ['Knowledge test report', 'Passing and current when required.'],
      ['Part 141 graduation certificate', 'When applicable.'],
      ['Retest or continuation documents', 'Original Notice of Disapproval or Letter of Discontinuance as applicable.'],
      ['IACRA access', 'FTN, application ID and access to your own IACRA account.'],
      ['Completed checklist', 'Optional personal reference.'],
    )),
    group('Flight planning and aircraft records', checks(
      ['Assigned scenario and navigation log', 'Complete and available for review.'],
      ['Weather, NOTAMs and TFR information', 'Current and relevant to the planned operation.'],
      ['Weight and balance', 'Both the scenario and actual test flight calculations.'],
      ['Takeoff, landing and fuel calculations', 'Completed for current applicable conditions.'],
      ['Charts and airport information', 'Current sectionals, Chart Supplement or current electronic equivalents.'],
      ['Aircraft documentation', 'POH/AFM, supplements, current checklists and required documents.'],
      ['Maintenance records', 'Applicable airframe, engine, propeller and supporting airworthiness records.'],
    )),
    group('Equipment and personal items', checks(
      ['Headset'],
      ['View-limiting device', 'As applicable to the test.'],
      ['EFB/tablet', 'Fully charged, with charts downloaded and offline access.'],
      ['Backup power and navigation materials'],
      ['Flight planning/calculation tools', 'Bring paper and writing materials.'],
      ['Corrective lenses or other required personal equipment'],
      ['Water, snack and weather-appropriate clothing'],
      ['Practical test fee', `Payable before the test begins. ${PRACTICAL_TEST_PAYMENT}`],
      ['Appointment arrangements', 'Confirm the time, meeting location, assigned briefing and aircraft arrangements.'],
    )),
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
    conditional(['retest'], 'Retests — Following a Notice of Disapproval', checks(
      ['Original Notice of Disapproval', 'Bring the document identifying the remaining tasks and areas.'],
      ['Additional training and endorsement', 'Complete the required training and obtain a § 61.49 endorsement.'],
      ['IACRA', 'Complete the applicable application and fresh instructor recommendation.'],
      ['Preparation', 'Review outstanding areas and verify your other eligibility requirements remain current.'],
    )),
    conditional(['continuation'], 'Continuations — Following a Letter of Discontinuance', checks(
      ['Original Letter of Discontinuance', 'Bring the document identifying the remaining portions of the test.'],
      ['Remaining requirements', 'Coordinate completion and ensure your application and eligibility remain in order.'],
      ['Expiring documents', 'Reverify applicable knowledge test, medical and endorsement dates.'],
    )),
    conditional(['retest', 'continuation'], 'Credit for previously satisfactory areas', callout('Under § 61.43(f), pass the remainder within 60 days after the date the practical test was discontinued; present the original Notice of Disapproval or Letter of Discontinuance as appropriate and a properly completed and signed application. Complete any additional training needed and obtain applicable instructor endorsements. After a failure, § 61.49 also requires necessary training and an instructor endorsement before retesting. Retests and continuations have different requirements; contact Ryan for clarification.'),
    { kind: 'reminders', topic: 'credit' }, refs(...rules('61.43', '61.49'))),
    group(undefined, refs(['Published practical test fee, retest and discontinuance policies', '/faq#booking-policies'], ['Current practical test fees', '/#services-section'])),
  ] },
  { id: 'final-review', title: 'Final Applicant and Instructor Review', short: 'Final review', groups: [
    group(undefined, checks(
      ['Certification pathway and IACRA', 'Correct application, signed recommendation and relevant information.'],
      ['Aeronautical experience', 'All applicable requirements verified against supporting entries.'],
      ['Knowledge test', 'Current and applicable, when required.'],
      ['Endorsements', 'Complete and valid.'],
      ['Pilot documentation', 'Certificate, identification and medical qualification verified.'],
      ['Aircraft airworthiness', 'Suitable aircraft, current inspections and accessible maintenance records.'],
      ['Flight planning', 'Assigned scenario and actual checkride calculations completed.'],
      ['Special documentation', 'Applicable graduation, retest or continuation records available.'],
      ['Readiness', 'Prepared to demonstrate safe, independent decision-making.'],
    ), fields(['Review date'], true),
    callout('This is a personal preparation and verification tool, not a regulatory endorsement or guarantee of eligibility. You do not need to submit this checklist to me.'),
    text('If you or your instructor have eligibility or documentation questions, I welcome you to reach out in advance. This resource is intended to help you arrive confident and prepared.')),
  ] },
  { id: 'references', title: 'Official FAA References', short: 'Official references', groups: [
    group(undefined, refs(acs, ac, ['14 CFR Part 61', 'https://www.ecfr.gov/current/title-14/part-61'],
      cfr('61.109', '14 CFR § 61.109 — Aeronautical Experience'),
      cfr('61.63', '14 CFR § 61.63 — Additional Aircraft Ratings'),
      ['14 CFR Part 91', 'https://www.ecfr.gov/current/title-14/part-91'], aim, handbooks, weather, iacra, usas)),
  ] },
];
