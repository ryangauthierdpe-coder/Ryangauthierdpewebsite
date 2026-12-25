import { CFR_SECTION, COMMERCIAL_ACS, COMMERCIAL_ACS_TITLE, ENDORSEMENTS_AC, IACRA, INOPERATIVE_EQUIPMENT_GUIDANCE, PART_61 } from '../official-references';
import { BOOKING_POLICIES } from '../booking-copy';
import { examinerEmail } from '../site-metadata';
import { digestTopic } from '../applicant-links';
import { WST_TERMINAL } from '../appointment-policy';
import type { Block, ExperienceRow, Group, GuideSection, Item, Pathway, Reference } from './preparation-guide-model';
import { EXAMINER_LOADING_DETAILS, FOREIGN_DOCUMENTS, PRACTICAL_TEST_FLIGHT_PLANNING, PREPARATION_PRIVACY, PREPARATION_SCOPE, TRAINING_LOG_GUIDANCE } from './preparation-shared';
import { aircraftEndorsementSamples, endorsementPdf, endorsementSample as sample } from './preparation-endorsement-samples';

export const commercialTitle = 'Commercial Pilot — Airplane Preparation Guide';
export const commercialIntro = PREPARATION_PRIVACY;
export const commercialScope = PREPARATION_SCOPE;
export const commercialAcsLabel = COMMERCIAL_ACS_TITLE;
export const commercialContact = examinerEmail();
export const commercialServices = { asel: 'cp-initial-asel', amel: 'cp-initial-amel', additional: 'cp-added-class' };

const checks = (...items: Item[]): Block => ({ kind: 'checks', items });
const text = (value: string): Block => ({ kind: 'text', text: value });
const links = (...values: Reference[]): Block => ({ kind: 'links', links: values });
const group = (title: string | undefined, ...blocks: Block[]): Group => ({ title, blocks });
const when = (only: Pathway, title: string | undefined, ...blocks: Block[]): Group => ({ title, only: [only], blocks });
const details = (title: string, ...blocks: Block[]): Block => ({ kind: 'supplement', title, blocks });
const rule = (n: string): Reference => [`§ ${n}`, CFR_SECTION(n)];
const appendix = (letter: 'D' | 'I'): Reference => [`Part 141 Appendix ${letter}`, `https://www.ecfr.gov/current/title-14/chapter-I/subchapter-H/part-141/appendix-Appendix%20${letter}%20to%20Part%20141`];
const contact: Reference = ['Contact Ryan', commercialContact];
const policy: Reference = ['Published payment and appointment policies', BOOKING_POLICIES];
const arrival: Reference = ['Practical test meeting location and arrival instructions', '/preparation#meeting-location'];
const acs: Reference = [commercialAcsLabel, COMMERCIAL_ACS];
const ac: Reference = ['Current FAA AC 61-65', ENDORSEMENTS_AC];
const acPdf: Reference = ['AC 61-65K, Appendix A (PDF)', endorsementPdf];
const instrumentInterpretations: Reference[] = [
  ['FAA Hartzell interpretation — December 17, 2010', 'https://www.faa.gov/media/14131'],
  ['FAA Oord interpretation — August 2, 2018', 'https://www.faa.gov/media/11141'],
  ['FAA Jablecki interpretation — June 30, 2016', 'https://www.faa.gov/media/11531'],
];
const grannis: Reference = ['FAA Grannis interpretation (PDF)', 'https://www.faa.gov/sites/faa.gov/files/faa_migrate/interps/2016/Grannis_2016_Legal_Interpretation.pdf'];
const creditWindow = 'To receive credit for previously passed areas, pass the remainder within 60 days after discontinuance, present the original notice or letter, complete any required additional training and endorsements, and present a properly completed and signed application (§ 61.43(f)).';

export const commercialInstrumentCreditSummary = 'An instrument rating or logged instrument time alone does not establish § 61.129 compliance. Verify the required content, airplane-class time and instructor qualifications in the training records.';
export const commercialSoloGuidance = 'Important: Under § 61.129(a)(4) or (b)(4), all ten qualifying hours must be completed using one of the two permitted alternatives: solo flight or performing the duties of pilot in command with an authorized instructor. The qualifying long cross-country and night experience must be accomplished under the same alternative.';

function classGuidance(subpart: 'a' | 'b'): NonNullable<Extract<Block, { kind: 'experience-rows' }>['rowGuidance']> {
  const operations = subpart === 'a' ? '61.127(b)(1)' : '61.127(b)(2)';
  const experience = `61.129(${subpart})(3)(i)`;
  return {
    1: [
      text('Verify that you have received and logged ten hours of qualifying instrument training in accordance with the applicable commercial pilot aeronautical experience requirements, including at least five hours in the airplane class for which you are applying.'),
      text('The training must use a view-limiting device and include:'),
      { kind: 'bullets', items: ['Attitude instrument flying.', 'Partial panel skills.', 'Recovery from unusual flight attitudes.', 'Intercepting and tracking navigational systems.'] },
      text('The applicable training must have been provided by an appropriately qualified instrument flight instructor. Verify the instructor’s applicable ratings under § 61.195(c).'),
      { kind: 'callout-group', title: 'Important — Previously completed instrument rating training', paragraphs: [
        'Instrument training previously completed toward an instrument rating under § 61.65 may be credited toward the commercial pilot requirements under § 61.129, provided that the training satisfies the applicable commercial training requirements and is properly documented.',
        'Possession of an instrument rating, or a logbook showing sufficient instrument time alone, does not establish that these requirements have been met.',
        'Review your training records with your instructor to ensure that the entries clearly establish the applicable commercial training content and the experience being credited toward § 61.129.',
      ] },
      text(`§ ${operations} identifies the commercial areas of operation for the airplane class. § ${experience} specifies the instrument training within the commercial aeronautical experience. Your records must show that the credited training satisfies both.`),
      details('Recommended logbook documentation', text(`“Instrument training applicable to §§ ${operations} and ${experience}, including attitude instrument flying, partial panel skills, recovery from unusual flight attitudes, and intercepting and tracking navigational systems.”`),
        text('This is an illustrative entry only. Identify the actual qualifying training, including when it is also credited toward the instrument rating. Do not certify training that was not accomplished. The regulations do not prescribe a mandatory phrase or a separate standardized endorsement solely to establish this experience; the signed records must substantiate compliance.'),
        text('If earlier entries are incomplete, work with the instructor who provided the training to substantiate what was actually completed, or complete the remaining requirements.'), links(rule('61.51'), rule('61.127'), rule('61.129'), rule('61.195'))),
      links(...instrumentInterpretations),
    ],
    ...(subpart === 'a' ? { 2: [details('Does this airplane qualify as a technically advanced airplane (TAA)?',
      text('A glass cockpit or GPS alone does not qualify. Unless otherwise authorized by the FAA, § 61.129(j) requires the following installed, integrated equipment and display features:'),
      { kind: 'bullets', items: [
        'An electronic primary flight display with airspeed, turn coordinator, attitude, heading, altitude and vertical-speed indications.',
        'An electronic multifunction display with a GPS moving map that shows aircraft position.',
        'A two-axis autopilot integrated with the navigation and heading guidance system.',
        'The required PFD and MFD display elements must remain continuously visible.',
      ] }, links(rule('61.129')))] } : {}),
    6: [
      { kind: 'callout', important: true, text: commercialSoloGuidance },
      details('Performing PIC duties is not ordinary dual instruction', text('Under the instructor-on-board alternative, the applicant performs the pilot-in-command duties and the authorized instructor oversees the flight. The instructor’s presence alone does not make ordinary dual instruction eligible. Have the records identify the alternative actually completed and verify logging and any PIC credit with your instructor under §§ 61.51 and 61.129.'), links(grannis, rule('61.51'), rule('61.129'))),
    ],
  };
}

// Common totals keep their review status when switching class. Class-specific
// training and flights have separate worksheet prefixes.
export const commercialTotals: ExperienceRow[] = [
  ['Total flight time as a pilot', '250 hours', '61.129(a)/(b)'],
  ['Powered aircraft time, including at least 50 hours in airplanes', '100 hours', '61.129(a)/(b)(1)', { title: 'Flight Time in Powered Aircraft', description: 'Include at least 50 hours in airplanes.' }],
  ['PIC time, including at least 50 hours in airplanes', '100 hours', '61.129(a)/(b)(2)', { title: 'PIC Flight Time', description: 'Include at least 50 hours in airplanes.' }],
  ['PIC cross-country time, including at least 10 hours in airplanes', '50 hours', '61.129(a)/(b)(2)(ii)', { title: 'PIC Cross-Country Flight Time', description: 'Include at least 10 hours in airplanes.' }],
];
function classRows(aircraft: 'single-engine' | 'multiengine', subpart: 'a' | 'b'): ExperienceRow[] {
  const ref = `61.129(${subpart})`;
  const rows: ExperienceRow[] = [
    [`Flight training received in the applicable ${aircraft} areas of operation`, '20 hours', `${ref}(3)`],
    ['Commercial instrument training', '10 hours', `${ref}(3)(i)`],
    [subpart === 'a' ? 'Flight training received in a complex, turbine-powered or qualifying technically advanced airplane, or a combination, appropriate to the land rating' :
      'Flight training received in a multiengine complex or turbine-powered airplane', '10 hours', `${ref}(3)(ii)`],
    [`Daytime cross-country flight training received in a ${aircraft} airplane, more than 100 NM straight-line from the original departure point`, 'One 2-hour flight', `${ref}(3)(iii)`],
    [`Nighttime cross-country flight training received in a ${aircraft} airplane, more than 100 NM straight-line from the original departure point`, 'One 2-hour flight', `${ref}(3)(iv)`],
    [`Practical test preparation flight training received in a ${aircraft} airplane within the preceding two calendar months from the month of the test`, '3 hours', `${ref}(3)(v)`],
    [`Solo or performing PIC duties with an authorized instructor aboard in a ${aircraft} airplane`, '10 hours', `${ref}(4)`],
    [`Qualifying ${aircraft} cross-country with at least three landing points and one at least 250 NM straight-line from the original departure point (Hawaii exception: longest segment at least 150 NM straight-line)`, '300 NM total', `${ref}(4)(i)`],
    [`Night VFR in a ${aircraft} airplane with 10 takeoffs and 10 landings, each landing involving a traffic pattern, at an airport with an operating control tower`, '5 hours', `${ref}(4)(ii)`],
  ];
  const display: Partial<Record<number, NonNullable<ExperienceRow[3]>>> = {
    0: { title: 'Flight Training Received', description: `Receive this training in the applicable ${aircraft} areas of operation.` },
    2: subpart === 'a'
      ? { title: 'Complex, Turbine-Powered, or Technically Advanced Airplane Training', description: 'Receive flight training in a complex, turbine-powered, or qualifying technically advanced airplane, or a combination, appropriate to the land rating.' }
      : { title: 'Multiengine Complex or Turbine-Powered Airplane Training', description: 'Receive flight training in a multiengine complex or turbine-powered airplane.' },
    3: { title: 'Daytime Cross-Country Flight Training', description: `Receive this training in a ${aircraft} airplane, more than 100 NM straight-line from the original departure point.` },
    4: { title: 'Nighttime Cross-Country Flight Training', description: `Receive this training in a ${aircraft} airplane, more than 100 NM straight-line from the original departure point.` },
    5: { title: 'Practical Test Preparation Flight Training', description: `Receive this training in a ${aircraft} airplane within the preceding two calendar months from the month of the test.` },
    6: { title: 'Solo Flight or Performing the Duties of PIC', description: `Log the time in a ${aircraft} airplane, either solo or while performing the duties of PIC with an authorized instructor aboard.` },
    7: { title: 'Qualifying Cross-Country Flight', description: `Complete the flight in a ${aircraft} airplane with at least three landing points, one at least 250 NM straight-line from the original departure point. In Hawaii, the longest segment must be at least 150 NM straight-line.` },
    8: { title: 'Night VFR Flight', description: `In a ${aircraft} airplane, make 10 takeoffs and 10 landings at an airport with an operating control tower. Each landing must involve a flight in the traffic pattern.` },
  };
  return rows.map(([subject, minimum, reference], index) => [subject, minimum, reference, display[index]]);
}
export const commercialAselRows = classRows('single-engine', 'a');
export const commercialAmelRows = classRows('multiengine', 'b');
const rows = (values: ExperienceRow[], subpart?: 'a' | 'b', rowRange?: readonly [number, number?]): Block => ({ kind: 'experience-rows', rows: values, rowRange, rowGuidance: subpart ? classGuidance(subpart) : undefined });

const classExperience = (subpart: 'a' | 'b'): Block[] => {
  const values = subpart === 'a' ? commercialAselRows : commercialAmelRows;
  const aircraft = subpart === 'a' ? 'single-engine land' : 'multiengine land';
  return [
    text(`The following ${aircraft} requirements are components of the applicable commercial pilot training requirements under §§ 61.127 and 61.129(${subpart})(3). The specified instrument, specialized-airplane, training cross-country and recent preparation items are included in the 20-hour training requirement, not additional hours on top of it.`),
    rows(values, subpart, [0, 6]),
  ];
};

// The first tuple member is the existing review key source, independent of the displayed title.
export const commercialEndorsementItems = {
  initial: ['Commercial training and practical test recommendation', 'Verify that the recommending instructor has certified completion of the applicable commercial training requirements and readiness for the practical test under §§ 61.123(e), 61.127, and 61.129. If using approved course credit, confirm the applicable training basis with your school.', 'A.39 — Commercial Flight Proficiency and Practical Test Recommendation'],
  category: ['Additional category training and endorsement', 'Verify applicable training and the signed endorsement attesting competence in the appropriate knowledge areas and proficiency in the areas of operation under § 61.63(b).', 'A.78 — Additional Category Training and Endorsement'],
  class: ['Additional class endorsement', 'Verify the signed instructor endorsement attesting competence and proficiency for the class sought under § 61.63(c). Do not apply initial commercial hour minimums.', 'A.78 — Additional Class Endorsement'],
  prerequisites: ['Practical test prerequisites and recent preparation', 'Verify the applicable recent practical test preparation and readiness endorsement under § 61.39(a)(6)(i) and (ii): logged preparation within the two calendar months preceding the month of application. This is distinct from the three hours of commercial preparation under § 61.129(a)(3)(v) or (b)(3)(v), which are measured from the month of the test. The same training may support both if it meets both rules.', 'A.1 — Practical Test Prerequisites'],
  retest: ['Additional training and retest endorsement', 'Complete the additional training and obtain the applicable § 61.49 endorsement from the instructor who provided it.', 'A.77 — Retesting Following Failure'],
} as const satisfies Record<string, Item>;
const addOnSample = sample('A.78', text('The published sample ends with “type rating.” For an airplane category or class add-on, identify the actual rating sought and make sure the endorsement attests to the competence and proficiency required by § 61.63(b) or (c).'));
const withSample = ([subject, description, label]: Item, ...supporting: Block[]): Item => [subject, description, label, supporting];

export const commercialSections: GuideSection[] = [
  { id: 'timeline', short: 'Timeline & logistics', title: 'Preparation Timeline & Logistics', groups: [
    group(undefined, { kind: 'notes', items: [
      ['After confirmation', 'Reserve a suitable aircraft and review your briefing, assigned scenario (if provided), and confirmed test location. A request is not a confirmation.'],
      ['About seven days before', 'Aim to complete IACRA and obtain the required instructor signature. An IACRA signature does not replace logbook endorsements.'],
      ['Before test day', 'Review eligibility and signed maintenance records with your instructor. Update actual-flight planning for current conditions and arrange who will act as PIC under § 61.47. Do not assume the examiner will act as PIC or provide instrument privileges.'],
      ['On test day', `Arrive about 15 minutes early unless instructed otherwise. Follow your written confirmation for the approved location. At WST, meet at ${WST_TERMINAL}, not at Ryan’s office.`],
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
    ), links(['IACRA', IACRA], rule('61.39'), rule('61.123'))),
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
    group('Total Flight and PIC Experience', rows(commercialTotals), text('Airplane and cross-country amounts are subsets of the listed totals, not additional hours. Verify the applicable § 61.1 cross-country definition and the underlying logbook entries.')),
    when('cp-asel-part61', 'Required Flight Training (Dual Received)', ...classExperience('a')),
    when('cp-amel-part61', 'Required Flight Training (Dual Received)', ...classExperience('b')),
    when('cp-asel-part61', 'Solo or Performing Duties of PIC Experience — § 61.129(a)(4)', rows(commercialAselRows, 'a', [6])),
    when('cp-amel-part61', 'Solo or Performing Duties of PIC Experience — § 61.129(b)(4)', rows(commercialAmelRows, 'b', [6])),
    group(undefined, details('How to review commercial training records',
      text(TRAINING_LOG_GUIDANCE),
      links(rule('61.1'), rule('61.51'), rule('61.127'), rule('61.129')))),
  ] },
  { id: 'part141', short: 'Part 141 course', title: 'Part 141 Approved Course', only: ['part141'], groups: [
    group(undefined, checks(
      ['Approved course graduation certificate', 'Verify graduation from the approved course applicable to the certificate and class sought.'],
      ['Graduation credit and timing', 'When relying on § 61.71 graduation credit, present the certificate and pass the practical test within 60 days of graduation. Coordinate an alternative eligibility basis with your school and Ryan if outside that window.'],
      ['Approved curriculum and training records', 'Verify training, stage checks, end-of-course tests and any authorized credit with your school. Use the approved course and signed records rather than applying the standard Part 61 minimums.'],
    ), links(rule('61.71'), contact)),
    when('cp-initial-141', 'Initial Commercial Pilot airplane course', details('Standard Appendix D requirements',
      text('The standard airplane course includes 35 hours of ground training and 120 hours of flight training, including the applicable 55-hour instructor flight training component. Review required instrument and specialized-airplane training, day and night training cross-countries, and three hours of practical test preparation within 60 days before the test against the approved syllabus.'),
      text('Before enrolling in the flight portion, the student must hold at least a Private Pilot certificate and must hold the appropriate instrument rating or be enrolled concurrently in the appropriate instrument course and pass its practical test before completing the commercial course.')),
      { kind: 'notes', items: [
        ['Standard Appendix D long cross-country', 'Outside Hawaii, land at a minimum of three points and complete at least one segment of 250 NM or more straight-line distance. In Hawaii, the qualifying segment is at least 150 NM straight-line, with the same three-point minimum. Complete the flight within the applicable 10-hour solo or instructor-on-board PIC-duty alternative.'],
        ['Night VFR experience', 'Within the same applicable alternative, verify five hours of night VFR with ten takeoffs and ten landings at an airport with an operating control tower. Each landing must involve a flight in the traffic pattern.'],
      ] },
      details('Compare the long cross-country rules (outside Hawaii)',
        { kind: 'notes', items: [
          ['Minimum total flight distance', 'Part 61: 300 NM. Part 141 Appendix D: no separate 300 NM minimum specified.'],
          ['Minimum qualifying distance', 'Part 61: a landing point at least 250 NM straight-line from the original departure point. Part 141 Appendix D: one segment of at least 250 NM straight-line distance.'],
          ['Minimum landing points', 'Three for either pathway.'],
        ] }, { kind: 'callout', important: true, text: 'This comparison is for reference only. Use your school’s approved curriculum and confirmed variations when claiming Part 141 credit.' }, links(rule('61.129'), appendix('D')))),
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
      withSample(commercialEndorsementItems.initial, sample('A.39')),
    )),
    when('category', 'Additional aircraft category', checks(
      withSample(commercialEndorsementItems.category, addOnSample),
    )),
    when('class', 'Additional airplane class', checks(
      withSample(commercialEndorsementItems.class, addOnSample),
    )),
    group('Practical Test Eligibility Endorsements', checks(withSample(commercialEndorsementItems.prerequisites, sample('A.1')))),
    when('cp-knowledge', undefined,
      { kind: 'notes', items: [['A.2 — Knowledge Test Deficiencies (if applicable)', 'Verify that the instructor has documented satisfactory knowledge of the deficient subject areas identified on the Airman Knowledge Test Report under § 61.39(a)(6)(iii). Review this with the practical test prerequisites above; no separate checklist action is needed.']] },
      sample('A.2'), sample('A.38', text('Historical prerequisite when a commercial knowledge test was required. Do not obtain a new knowledge-test endorsement merely because the practical test is next.'))),
    group('Aircraft-Specific and Conditional Endorsements', checks(
      ['Aircraft or operating endorsements (if applicable)', 'Verify only endorsements required for the aircraft and privileges exercised. Examples: A.76 for solo PIC without the appropriate category or class rating; A.72 complex, A.73 high-performance, A.74 qualifying pressurized aircraft and A.75 tailwheel. These are not universal test prerequisites.', undefined, [...aircraftEndorsementSamples, links(rule('61.31'))]],
    ),
    text('AC 61-65K samples are guidance, not prescribed wording. One legally sufficient entry may cover multiple requirements; verify its actual content rather than asking for duplicate endorsements.'), links(acPdf, rule('61.39'), rule('61.63'), rule('61.123'))),
  ] },
  { id: 'airworthiness', short: 'Airworthiness', title: 'Aircraft Airworthiness & Maintenance', groups: [
    group('Aircraft documents and records', checks(
      ['Airworthiness certificate and registration', 'Verify that the certificates are appropriate, current as applicable, and available or displayed as required.'],
      ['POH/AFM and current loading data', 'Verify current aircraft empty weight, moment/CG, equipment list, operating limitations, placards and applicable supplements.'],
    ), text('Use signed maintenance records. Verify operationally applicable inspections, including § 91.411 only when operating under IFR in controlled airspace, and the VOR check if using VOR equipment under IFR. Worksheet entries are optional.'),
    { kind: 'maintenance' }, links(rule('61.45'), rule('91.205'), rule('91.213'), rule('91.409'), rule('91.411'), rule('91.413'), INOPERATIVE_EQUIPMENT_GUIDANCE,
      ['Debrief Digest: Establish Airworthiness from the Actual Records', digestTopic('maintenance-records-and-airworthiness-directives')])),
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
    group('Actual practical test flight', checks(['Actual practical test flight calculations', PRACTICAL_TEST_FLIGHT_PLANNING]), links(rule('61.47'), rule('91.103'),
      ['Debrief Digest: Check Electronic Planning and Weight-and-Balance Inputs', digestTopic('oral-and-ground-private-pilot-navigation')])),
  ] },
  { id: 'retest', short: 'Retest', title: 'Retest Following Disapproval', only: ['retest'], groups: [
    group(undefined, checks(
      withSample(commercialEndorsementItems.retest, sample('A.77')),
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
      links(acs, ac, acPdf, ['14 CFR Part 61', PART_61], appendix('D'), appendix('I'), ['Debrief Digest — Commercial Pilot', '/debrief-digest?rating=commercial']),
      links(...instrumentInterpretations, grannis)),
  ] },
];
