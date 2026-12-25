import { COMMERCIAL_ACS, ENDORSEMENTS_AC, PART_61 } from '../official-references';
import type { Block, ExperienceRow, Group, GuideSection, Item, Pathway, Reference } from './preparation-guide-model';
import { EXAMINER_LOADING_DETAILS, FOREIGN_DOCUMENTS, PRACTICAL_TEST_FLIGHT_PLANNING } from './preparation-shared';

export const commercialTitle = 'Commercial Pilot — Airplane Preparation Guide';
export const commercialIntro = 'This guide is designed to help you and your instructor verify that you have everything necessary for your commercial pilot practical test. You are encouraged to complete it in advance, either independently or with your instructor. Your progress is saved privately on your device and is not submitted to Ryan. If you have any questions regarding your preparation or eligibility, you are always welcome to reach out in advance.';
export const commercialScope = 'This guide is a preparation aid, not a training syllabus or an official determination of eligibility. Your recommending instructor determines whether you are ready for the practical test against the applicable ACS.';
export const commercialAcsLabel = 'Commercial Pilot for Airplane Category ACS (FAA-S-ACS-7B)';
export const commercialContact = 'mailto:RyanGauthierDPE@gmail.com';
export const commercialServices = { asel: 'cp-initial-asel', amel: 'cp-initial-amel', additional: 'cp-added-class' };

const checks = (...items: Item[]): Block => ({ kind: 'checks', items });
const text = (value: string): Block => ({ kind: 'text', text: value });
const links = (...values: Reference[]): Block => ({ kind: 'links', links: values });
const group = (title: string | undefined, ...blocks: Block[]): Group => ({ title, blocks });
const when = (only: Pathway, title: string | undefined, ...blocks: Block[]): Group => ({ title, only: [only], blocks });
const details = (title: string, ...blocks: Block[]): Block => ({ kind: 'supplement', title, blocks });
const rule = (n: string): Reference => [`§ ${n}`, `https://www.ecfr.gov/current/title-14/section-${n}`];
const appendix = (letter: 'D' | 'I'): Reference => [`Part 141 Appendix ${letter}`, `https://www.ecfr.gov/current/title-14/chapter-I/subchapter-H/part-141/appendix-Appendix%20${letter}%20to%20Part%20141`];
const contact: Reference = ['Contact Ryan', commercialContact];
const policy: Reference = ['Published payment and appointment policies', '/faq#booking-policies'];
const arrival: Reference = ['Practical test meeting location and arrival instructions', '/preparation#meeting-location'];
const acs: Reference = [commercialAcsLabel, COMMERCIAL_ACS];
const ac: Reference = ['Current FAA AC 61-65', ENDORSEMENTS_AC];
const creditWindow = 'To receive credit for previously passed areas, pass the remainder within 60 days after discontinuance, present the original notice or letter, complete any required additional training and endorsements, and present a properly completed and signed application (§ 61.43(f)).';

// Common totals keep their review status when switching class. Class-specific
// training and flights have separate worksheet prefixes.
export const commercialTotals: ExperienceRow[] = [
  ['Total flight time as a pilot', '250 hours', '61.129(a)/(b)'],
  ['Powered aircraft time, including at least 50 hours in airplanes', '100 hours', '61.129(a)/(b)(1)'],
  ['PIC time, including at least 50 hours in airplanes', '100 hours', '61.129(a)/(b)(2)'],
  ['PIC cross-country time, including at least 10 hours in airplanes', '50 hours', '61.129(a)/(b)(2)(ii)'],
];
function classRows(aircraft: 'single-engine' | 'multiengine', subpart: 'a' | 'b'): ExperienceRow[] {
  const ref = `61.129(${subpart})`;
  return [
    [`Training in the applicable ${aircraft} areas of operation`, '20 hours', `${ref}(3)`],
    [`Instrument training using a view-limiting device, including at least 5 hours in a ${aircraft} airplane`, '10 hours', `${ref}(3)(i)`],
    [subpart === 'a' ? 'Training in a complex, turbine-powered or qualifying technically advanced airplane, or a combination, appropriate to the land rating' :
      'Training in a multiengine complex or turbine-powered airplane', '10 hours', `${ref}(3)(ii)`],
    [`Daytime training cross-country in a ${aircraft} airplane, more than 100 NM straight-line from the original departure point`, 'One 2-hour flight', `${ref}(3)(iii)`],
    [`Nighttime training cross-country in a ${aircraft} airplane, more than 100 NM straight-line from the original departure point`, 'One 2-hour flight', `${ref}(3)(iv)`],
    [`Practical test preparation with an authorized instructor in a ${aircraft} airplane within the preceding two calendar months from the month of the test`, '3 hours', `${ref}(3)(v)`],
    [`Solo or performing PIC duties with an authorized instructor aboard in a ${aircraft} airplane`, '10 hours', `${ref}(4)`],
    [`Qualifying ${aircraft} cross-country with at least three landing points and one at least 250 NM straight-line from the original departure point (Hawaii exception: longest segment at least 150 NM straight-line)`, '300 NM total', `${ref}(4)(i)`],
    [`Night VFR in a ${aircraft} airplane with 10 takeoffs and 10 landings, each landing involving a traffic pattern, at an airport with an operating control tower`, '5 hours', `${ref}(4)(ii)`],
  ];
}
export const commercialAselRows = classRows('single-engine', 'a');
export const commercialAmelRows = classRows('multiengine', 'b');
const rows = (values: ExperienceRow[]): Block => ({ kind: 'experience-rows', rows: values });

export const commercialSections: GuideSection[] = [
  { id: 'timeline', short: 'Timeline & logistics', title: 'Preparation Timeline & Logistics', groups: [
    group(undefined, { kind: 'notes', items: [
      ['After confirmation', 'Reserve a suitable aircraft and review your briefing, assigned scenario (if provided), and confirmed test location. A request is not a confirmation.'],
      ['About seven days before', 'Aim to complete IACRA and obtain the required instructor signature. An IACRA signature does not replace logbook endorsements.'],
      ['Before test day', 'Review eligibility and signed maintenance records with your instructor. Update actual-flight planning for current conditions and arrange who will act as PIC under § 61.47. Do not assume the examiner will act as PIC or provide instrument privileges.'],
      ['On test day', 'Arrive about 15 minutes early unless instructed otherwise. At Westerly (WST), the usual meeting point is the main terminal, not the examiner’s office. Follow your individual briefing.'],
    ] }, links(arrival, policy, rule('61.47'), contact)),
    group(undefined, details('Military competency, limitation removal or concurrent certification',
      text('Military competency under § 61.73 is a separate certification service. Removal of an existing limitation, a concurrent application, or another unusual certification basis may involve a different application, fee, or practical test scope. Coordinate with Ryan before booking.'),
      links(['Military Competency service checklist', '/#service-military'], ['Available services', '/schedule'], rule('61.73'), contact))),
    when('cp-other', 'Other approved training program', checks(
      ['Approved program basis and completion records', 'Confirm the applicable rules, course credit, training records and test prerequisites with your program and Ryan. This guide does not apply the standard Part 61 totals or Part 141 course rules automatically to another program.'],
    ), links(contact)),
  ] },
  { id: 'eligibility', short: 'Eligibility & documents', title: 'Applicant Documentation & Eligibility', groups: [
    group(undefined, checks(
      ['Government-issued photo identification', 'Verify that your identification is current and acceptable.'],
      ['Pilot certificate', 'Verify that your FAA certificate supports the application. An initial applicant normally holds at least a Private Pilot certificate under § 61.123; additional ratings are added at the certificate level already held.'],
      ['Medical qualification and limitations (if applicable)', 'Verify appropriate medical qualification for your actual role and operation, and comply with applicable medical and certificate limitations. Eligibility to take the test and eligibility to exercise commercial privileges are separate questions.'],
      ['IACRA application', 'Verify the correct certificate level, category, class and application basis, consistency with your documents, and all required signatures.'],
      ['Pilot logbook and training records', 'Make signed records supporting your application accessible. Review the applicable § 61.123 age (at least 18 for initial applicants) and English-language requirements.'],
    ), links(['IACRA', 'https://iacra.faa.gov/'], rule('61.39'), rule('61.123'))),
    when('cp-knowledge', 'Knowledge test (when required)', checks(
      ['FAA Airman Knowledge Test Report (if required)', 'Verify that the applicable commercial knowledge test was passed and that the report is valid under § 61.39. For an additional category, confirm applicability under § 61.63(b)(4) before scheduling.'],
    )),
    when('category', 'Additional aircraft category — § 61.63(b)', text('Verify applicable training and aeronautical experience for the airplane category and class sought, the endorsement attesting competence and proficiency, and the practical test requirement. No additional knowledge test is required if you already hold an airplane, rotorcraft, powered-lift, weight-shift-control aircraft, powered parachute or airship rating at the commercial certificate level. If uncertain, verify with your instructor.'), links(rule('61.63'))),
    when('class', 'Additional airplane class — § 61.63(c)', text('An airplane rating already held at the commercial level qualifies for the knowledge-test exception. The standard initial commercial training and experience minimums do not apply. Obtain the applicable instructor endorsement and pass the practical test; if using Part 141, verify the approved add-on course requirements.'), links(rule('61.63'))),
    when('foreign-license', 'Foreign-based FAA pilot certificate', checks(
      ['Foreign-license documentation (if applicable)', `${FOREIGN_DOCUMENTS} Confirm the FAA certificate, any applicable limitations and the correct certification basis before relying on the foreign-based certificate.`],
    ), links(rule('61.75'), contact)),
    when('cp-no-instrument', 'Instrument privileges and limitations', checks(
      ['Applicable instrument privileges and certificate limitations', 'Confirm the expected certificate limitations and which operations are permitted. Under § 61.133(b)(1), an applicant without the applicable instrument rating may receive a limitation prohibiting carriage of passengers for hire on cross-country flights over 50 NM or at night. Verify the specific result with Ryan; an instrument rating is not a universal prerequisite to an initial Part 61 commercial test.'],
    ), links(rule('61.133'), contact)),
  ] },
  { id: 'experience', short: 'Part 61 experience', title: 'Part 61 Aeronautical Experience', only: ['cp-asel-part61', 'cp-amel-part61'], groups: [
    group('Flight time and PIC totals', rows(commercialTotals), text('Airplane and cross-country amounts are subsets of the listed totals, not additional hours. Verify the applicable § 61.1 cross-country definition and the underlying logbook entries.')),
    when('cp-asel-part61', 'Single-engine land training and flights — § 61.129(a)', rows(commercialAselRows)),
    when('cp-amel-part61', 'Multiengine land training and flights — § 61.129(b)', rows(commercialAmelRows)),
    group(undefined, details('How to review commercial training records',
      text('The specified instrument, specialized-airplane, cross-country and recent preparation items are included in the 20-hour training requirement. Prior instrument instruction may count only if the records establish the required commercial training content and conditions; an instrument rating alone does not verify it.'),
      text('Use either 10 hours solo or 10 hours performing PIC duties with an authorized instructor aboard, not a mix to make up 10 hours. The qualifying long cross-country and night VFR flights belong within the selected 10-hour option. Verify instructor documentation and how time is credited; performing PIC duties is not blanket authorization to log PIC under § 61.51.'),
      links(rule('61.1'), rule('61.51'), rule('61.127'), rule('61.129')))),
  ] },
  { id: 'part141', short: 'Part 141 course', title: 'Part 141 Approved Course', only: ['part141'], groups: [
    group(undefined, checks(
      ['Approved course graduation certificate', 'Verify graduation from the approved course applicable to the certificate and class sought.'],
      ['Graduation credit and timing', 'When relying on § 61.71 graduation credit, present the certificate and pass the practical test within 60 days of graduation. Coordinate an alternative eligibility basis with your school and Ryan if outside that window.'],
      ['Approved curriculum and training records', 'Verify training, stage checks, end-of-course tests and any authorized credit with your school. Use the approved course and signed records rather than applying the standard Part 61 minimums.'],
    ), links(rule('61.71'), contact)),
    when('cp-initial-141', 'Initial Commercial Pilot airplane course', details('Standard Appendix D requirements',
      text('The standard airplane course includes 35 hours of ground training and 120 hours of flight training, including the applicable 55-hour instructor flight training component. Review required instrument and specialized-airplane training, day and night cross-countries, and three hours of practical test preparation within 60 days before the test against the approved syllabus. Verify the applicable 10-hour solo or instructor-on-board PIC-duty block and its cross-country and night requirements under Appendix D.'),
      text('Before enrolling in the flight portion, the student must hold at least a Private Pilot certificate and must hold the appropriate instrument rating or be enrolled concurrently in the appropriate instrument course and pass its practical test before completing the commercial course.'), links(appendix('D')))),
    when('cp-additional-141', 'Additional category or class course', text('Confirm the school’s approved add-on course under Appendix I. Its standard commercial ground course is 20 hours for an additional category and class, or 15 hours for an additional class. Review the applicable class-specific flight training and any permitted credit with the school; do not use the initial Appendix D course totals as add-on minimums.'), links(appendix('I'))),
  ] },
  { id: 'device', short: 'Simulator & FTD credit', title: 'Simulator & Flight Training Device Credit', only: ['cp-device'], groups: [
    group(undefined, checks(
      ['Approved device and instructor records', 'Verify approval, representation of the appropriate aircraft class (and type if applicable), and signed instructor documentation for the credit claimed.'],
      ['Allowable device credit', 'Verify the allowance for your specific rule and approved course. Do not treat device credit as aircraft flight time, solo, or PIC cross-country time, or substitute it for airplane-only requirements.'],
    ), details('Commercial simulator and device limits',
      text('Under § 61.129(i), eligible full flight simulator (FFS) or flight training device (FTD) credit toward the airplane total is capped at 50 hours outside qualifying Part 142 training or 100 hours when the required training was accomplished under qualifying Part 142 training. Verify the separate approved-course total-time provision in § 61.129(i)(3) if relying on it. These allowances are not additive. Do not assume aviation training device (ATD) credit allowed for another rating applies here.'),
      text('Part 141 Appendix D and Appendix I apply separate course-specific limits. Under standard Appendix D, FFS credit is capped at 30%, FTD at 20%, and combined FFS/FTD credit at 30% of the lesser applicable course or appendix flight training hours. Confirm applicable approvals and the specific approved curriculum.'), links(rule('61.129'), rule('141.41'), appendix('D'), appendix('I')))),
  ] },
  { id: 'endorsements', short: 'Endorsements', title: 'Instructor Endorsements', groups: [
    when('cp-initial', 'Initial commercial certificate', checks(
      ['Commercial training and practical test recommendation', 'Verify applicable ground and flight training records and the instructor’s signed practical test recommendation under §§ 61.123 and 61.127.'],
    )),
    when('category', 'Additional aircraft category', checks(
      ['Additional category training and endorsement', 'Verify applicable training and the signed endorsement attesting competence in the appropriate knowledge areas and proficiency in the areas of operation under § 61.63(b).'],
    )),
    when('class', 'Additional airplane class', checks(
      ['Additional class endorsement', 'Verify the signed instructor endorsement attesting competence and proficiency for the class sought under § 61.63(c). Do not apply initial commercial hour minimums.'],
    )),
    group(undefined, checks(
      ['Practical test prerequisites and recent preparation', 'Verify applicable recent training, readiness and endorsement under § 61.39. If a knowledge test was required, confirm satisfactory review of any deficient areas and the applicable endorsement.'],
      ['Aircraft or operating endorsements (if applicable)', 'Verify only endorsements required for the actual aircraft and privileges exercised; complex, high-performance and tailwheel endorsements are not universal test prerequisites.'],
    ), details('FAA endorsement references', text('Use current AC 61-65 Appendix A for practical test prerequisites, the commercial recommendation, additional aircraft ratings, and the applicable retest endorsement. The knowledge-test endorsement is for taking the knowledge test, not a new practical test requirement. One legally sufficient endorsement may cover multiple requirements; the samples are guidance.'), links(ac, rule('61.39'), rule('61.63'), rule('61.123')))),
  ] },
  { id: 'airworthiness', short: 'Airworthiness', title: 'Aircraft Airworthiness & Maintenance', groups: [
    group('Aircraft documents and records', checks(
      ['Airworthiness certificate and registration', 'Verify that the certificates are appropriate, current as applicable, and available or displayed as required.'],
      ['POH/AFM and current loading data', 'Verify current aircraft empty weight, moment/CG, equipment list, operating limitations, placards and applicable supplements.'],
    ), text('Use signed maintenance records. Verify operationally applicable inspections, including § 91.411 only when operating under IFR in controlled airspace, and the VOR check if using VOR equipment under IFR. Worksheet entries are optional.'),
    { kind: 'maintenance' }, links(rule('61.45'), rule('91.205'), rule('91.213'), rule('91.409'), rule('91.411'), rule('91.413'))),
    when('multiengine', 'Multiengine airplane and instrument privileges', checks(
      ['Multiengine aircraft configuration and performance data', 'Verify published VMC, applicable limitations, and engine-inoperative performance data. An airplane without manufacturer-published VMC may result in a Limited to Center Thrust limitation; coordinate equipment and limitations with Ryan before the test.'],
    ), details('Instrument privileges in a multiengine airplane',
      text('Instrument–Airplane is a category rating, not a separate ASEL or AMEL instrument rating. If you hold Instrument–Airplane but have not demonstrated multiengine instrument proficiency, confirm whether instrument tasks and suitable avionics are needed for this test. If you lack the applicable instrument privileges or have an existing Airplane Multiengine VFR Only limitation, confirm the intended issuance or separate removal service with Ryan; do not assume this test automatically removes a limitation.'),
      links(acs, contact))),
  ] },
  { id: 'planning', short: 'Flight planning', title: 'Scenario & Actual Flight Planning', groups: [
    group('Assigned scenario (if provided)', checks(
      ['Route, navigation log and fuel plan', 'Use the assignment to prepare the route, applicable charts, airport information, and fuel calculations.'],
      ['Weather, NOTAMs and restrictions', 'Prepare weather, runway and airspace information appropriate to the scenario.'],
      ['Scenario loading and performance', 'Use the assigned occupants, baggage and conditions to calculate weight and balance and applicable takeoff, landing and aircraft performance.'],
    )),
    group('Actual practical test flight', checks(['Actual practical test flight calculations', PRACTICAL_TEST_FLIGHT_PLANNING]), links(rule('61.47'), rule('91.103'))),
  ] },
  { id: 'retest', short: 'Retest', title: 'Retest Following Disapproval', only: ['retest'], groups: [
    group(undefined, checks(
      ['Additional training and retest endorsement', 'Complete the additional training and obtain the applicable § 61.49 endorsement from the instructor who provided it.'],
      ['Remaining requirements, application and credit window', `Review remaining areas against the Notice of Disapproval, verify current eligibility and complete the updated IACRA application as required. ${creditWindow}`],
    ), links(rule('61.43'), rule('61.49'), policy)),
  ] },
  { id: 'continuation', short: 'Continuation', title: 'Continuation Following Discontinuance', only: ['continuation'], groups: [
    group(undefined, checks(['Remaining requirements and continuation credit', `Review the Letter of Discontinuance and confirm current eligibility, signatures and applicable documents. ${creditWindow}`]),
      links(rule('61.43'), policy)),
  ] },
  { id: 'packing', short: 'Day-of-test packing', title: 'Day-of-Test Packing Checklist', groups: [
    group(undefined, checks(
      ['Applicant credentials and records available', 'Bring photo ID, pilot certificate, medical qualification and corrective lenses if applicable, signed training and endorsement records, and IACRA details.'],
      ['Aircraft documents and maintenance records available', 'Have manuals, supplements, current weight and balance information and supporting signed maintenance records accessible.'],
      ['Planning materials and equipment available', 'Bring applicable charts, assigned scenario materials, separate actual-flight calculations, headset, a view-limiting device if needed, and charged devices or backups if using an EFB.'],
      ['Practical test fee', 'Bring the applicable payment using an accepted method.'],
      ['Confirmed appointment and meeting location', 'Follow your briefing and confirm the time, location and PIC arrangement.'],
    ), text(`For the actual practical test flight only: ${EXAMINER_LOADING_DETAILS}`), links(arrival, policy)),
    when('cp-knowledge', undefined, checks(['Knowledge test report available (if required)', 'Bring the applicable FAA Airman Knowledge Test Report.'])),
    when('part141', undefined, checks(['Approved course documents available', 'Bring the applicable graduation certificate and approved training records.'])),
    when('cp-other', undefined, checks(['Other approved program records available', 'Bring the completion documents identified when confirming your eligibility pathway.'])),
    when('cp-device', undefined, checks(['Device documentation available', 'Have the supporting instructor and approval records for claimed credit available.'])),
    when('foreign-license', undefined, checks(['Foreign-license documents available (if applicable)', 'Bring documents required for the confirmed certification basis.'])),
    when('retest', undefined, checks(['Original Notice of Disapproval available', 'Bring the original notice, applicable endorsement and updated application.'])),
    when('continuation', undefined, checks(['Original Letter of Discontinuance available', 'Bring the original letter and documents required to continue.'])),
  ] },
  { id: 'references', short: 'FAA & Digest resources', title: 'FAA References & Debrief Digest', groups: [
    group(undefined, text('Use the ACS and your instructor’s feedback to assess proficiency. This guide helps you prepare records, equipment, and planning materials, not rehearse individual ACS tasks.'),
      links(acs, ac, ['14 CFR Part 61', PART_61], appendix('D'), appendix('I'), ['Debrief Digest — Commercial Pilot', '/debrief-digest?rating=commercial'])),
  ] },
];
