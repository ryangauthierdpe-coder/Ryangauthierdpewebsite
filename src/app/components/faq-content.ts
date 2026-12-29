import { ADMINISTRATIVE_SERVICES, digestTopic, MEETING_LOCATION, PREPARATION_CENTER, preparationGuides, publicResources } from '../applicant-links';
import { ADMIN_LOCATION_POLICY, TRAVEL_POLICY, WST_TERMINAL } from '../appointment-policy';
import { APPOINTMENT_LABELS, CANCELLATION_FEE_NOTICE, CANCELLATION_REASONS, PRACTICAL_TEST_PAYMENT, WAIT_FOR_CONFIRMATION, WEATHER_RESCHEDULING } from '../booking-copy';
import { INITIAL_FOI_AUTHORIZATION, KNOWLEDGE_RETEST_AFTER_FAILURE } from '../instructor-testing';
import { ACS_DIRECTORY, afhChapterUrl, AMENDMENT_91_385, CFR_PART, CFR_SECTION, ENDORSEMENTS_EDITION, FAA, FAA_BASICMED, FTSP_REGULATIONS, IACRA, MAINTENANCE_RULE_TRANSITION, phakChapterUrl, publications, publicationCode, publicationLink } from '../official-references';
import { PRACTICAL_TEST_CREDIT, PRACTICAL_TEST_INCREMENTS, RETEST_FEE_DISTINCTION, RETEST_POLICY } from '../retest-policy';
import { examinerEmail } from '../site-metadata';
import { RT_DESCRIPTION } from '../supabase/functions/server/scheduling';
import { EXAMINER_FLIGHT_PLANNING, INITIAL_PRIVATE_DURATION, PRIVATE_FLIGHT_DURATION, PRIVATE_GROUND_DURATION } from './preparation-shared';

type FaqLink = { label: string; href: string };
type AnswerBlock = string | { label?: string; list: readonly string[] };
export type FaqItem = { id: string; question: string; answer: readonly AnswerBlock[]; keywords?: string; links?: readonly FaqLink[]; references?: readonly FaqLink[] };
type FaqSection = { id: string; title: string; nav: string; items: readonly FaqItem[] };
export const faqIntro = 'Find answers to common questions about scheduling, practical test preparation, FAA certification requirements, and what to expect during your appointment.';
const link = (label: string, href: string): FaqLink => ({ label, href });
const rule = (section: string, title: string, subsection = '') =>
  link(`14 CFR § ${section}${subsection} — ${title}`, CFR_SECTION(section));
const acsFor = (part?: string) => ([
  ['private-pilot-acs', 'Private Pilot — Airplane'],
  ['instrument-airplane-acs', 'Instrument Rating — Airplane'],
  ['commercial-pilot-acs', 'Commercial Pilot — Airplane'],
] as const).map(([id, label]) => publicationLink(id, [publicationCode(publications[id]), label, part].filter(Boolean).join(' — ')));
const appendix1 = acsFor('Appendix 1');
const appendix3 = acsFor('Appendix 3');
const aels = publicationLink('ac-60-28b', 'AC 60-28B — Aviation English (May 19, 2025 Editorial Update)', true);
const endorsements = publicationLink('ac-61-65', `${ENDORSEMENTS_EDITION} — Appendix A: Sample Endorsements`);
const retestCredit = link('FAA Credit for Previously Passed Areas', '#practical-test-credit');
const preparation = link('Preparation Center', PREPARATION_CENTER);
const administrative = link('Administrative Service Checklists', ADMINISTRATIVE_SERVICES);
const ftsp = link('49 CFR Part 1552 — Flight Training Security Program', FTSP_REGULATIONS);
const availability = link(APPOINTMENT_LABELS.availability, publicResources.schedule);
const services = link('Services and Current Fees', '/#services-section');
const iacra = link('FAA IACRA', `${IACRA}IACRA/Default.aspx`);
const riskHandbook = publicationLink('risk-management-handbook');

export const faqSections: readonly FaqSection[] = [
  { id: 'booking-policies', nav: 'Scheduling & Fees', title: 'Scheduling, Fees & Appointment Policies', items: [
    { id: 'request-an-appointment', question: 'How do I request an appointment?', keywords: 'book booking schedule slot availability checkride written confirmation pending',
      answer: ['Start with Check Availability, choose your service, and submit a request for a date and time (or a preferred date for a retest or continuation).', WAIT_FOR_CONFIRMATION,
        'Unless a current response notice says otherwise, feel free to email Ryan if you haven’t heard back within two business days. For a practical test, review your appointment instructions and the Preparation Center.'],
      links: [availability, services, preparation, link('Email Ryan', examinerEmail())] },
    { id: 'meeting-location', question: 'Where will my appointment take place?', keywords: 'WST Westerly terminal parking office airport road remote RT virtual Zoom',
      answer: [`Westerly State Airport (WST) is the standard location for practical tests. Follow your written confirmation. At WST, meet at the ${WST_TERMINAL}, not at Ryan’s office.`, `${RT_DESCRIPTION} ${ADMIN_LOCATION_POLICY} Practical tests are in person.`],
      links: [link('Meeting Location and Parking Map', MEETING_LOCATION), administrative] },
    { id: 'alternate-location', question: 'Are practical tests available at other airports?', keywords: 'alternate location GON Groton travel fee proposal',
      answer: [`${TRAVEL_POLICY} Published availability is based on testing at Westerly.`,
        'If an exception is necessary, it must be reviewed and approved. There is no travel fee if Ryan approves Groton–New London Airport (GON). For another airport, Ryan will send a proposal itemizing the practical test fee and travel fee. Accepting a proposal does not confirm your appointment.'] },
    { id: 'payment', question: 'What fees and payment methods apply?', keywords: 'cost price cash certified cashier check card',
      answer: ['See Services for current fees by appointment type. These are Ryan’s fees, not amounts set by the FAA.', PRACTICAL_TEST_PAYMENT], links: [services] },
    { id: 'cancellation-and-weather', question: 'When is there a cancellation or rescheduling fee?', keywords: 'weather rain wind snow low ceilings personal minimums cancel night before morning of',
      answer: [CANCELLATION_FEE_NOTICE, { list: CANCELLATION_REASONS }, WEATHER_RESCHEDULING,
        'Do not fly outside your personal minimums to make an appointment. If you’re unsure about eligibility, endorsements, documentation, experience, or aircraft readiness, contact Ryan before test day.'] },
    { id: 'retest-fees', question: 'What are the fees for a retest or continuation?', keywords: 'recheck failed checkride flight only discontinuance additional cost',
      answer: [RETEST_FEE_DISTINCTION, { list: RETEST_POLICY }, 'Ask Ryan to confirm the fee for your specific continuation before making arrangements.'], links: [retestCredit] },
  ] },
  { id: 'preparation-and-eligibility', nav: 'Preparation & Eligibility', title: 'Practical Test Preparation & Eligibility', items: [
    { id: 'documents-and-endorsements', question: 'What documents and endorsements do I need?', keywords: 'logbook photo ID AROW POH AFM AD ELT VOR written AKTR airworthiness part 61 part 141 add-on',
      answer: ['Requirements depend on the certificate or rating sought, training pathway, and appointment type. Use the applicable guide with your recommending instructor to review eligibility, aeronautical experience, endorsements, pilot documents, IACRA, aircraft documents, maintenance records, and required equipment.',
        `Use the applicable regulations first, then ${ENDORSEMENTS_EDITION}, Appendix A, for sample endorsement language. Not every sample applies to every applicant. Added category or class ratings have their own requirements.`],
      links: Object.values(preparationGuides),
      references: [rule('61.39', 'Prerequisites for Practical Tests'), rule('61.63', 'Additional Aircraft Ratings'), endorsements] },
    { id: 'cross-country-scenario', question: 'When will I receive my cross-country planning scenario?', keywords: 'XC assignment 10 days briefing planning destination passenger baggage short notice',
      answer: ['For applicable practical tests, I typically provide a personalized planning scenario approximately 10 days before your scheduled appointment. It may include an assigned destination, passenger information, baggage, and other planning considerations. For shorter-notice appointments, I’ll provide it as soon as practicable.'], links: [preparation] },
    { id: 'iacra-application', question: 'When should I complete my IACRA application?', keywords: 'Integrated Airman Certification and Rating Application FTN FAA Tracking Number application ID 8710-1 paper',
      answer: ['Coordinate with your recommending instructor, if applicable, and complete the appropriate FAA application before your appointment. Have your FAA Tracking Number (FTN) and IACRA application ID available. Some certification pathways use a paper application or follow different procedures; confirm what applies before submitting.'], links: [administrative], references: [iacra, publicationLink('8710-1')] },
    { id: 'basicmed', question: 'Can I take my practical test using BasicMed?', keywords: 'basic med CMEC healthcare medical certificate course driver license class 3 third class commercial',
      answer: ['Yes, when you meet the applicable BasicMed requirements and the aircraft and operation are within its limits. Using BasicMed to qualify for a commercial pilot practical test does not authorize you to exercise commercial pilot privileges afterward; separate medical requirements apply.',
        'Bring your valid U.S. driver’s license and have your current BasicMed course completion certificate available. Keep your completed Comprehensive Medical Examination Checklist (CMEC) in your records. Do not send it to Ryan or include it in your application.'], references: [rule('61.23', 'Medical Certificates and BasicMed', '(c)(3)'), rule('61.113', 'BasicMed Operating Limits', '(i)'), link('FAA BasicMed — Eligibility and Records', FAA_BASICMED)] },
  ] },
  { id: 'practical-test-and-acs', nav: 'Practical Test & ACS', title: 'Understanding the Practical Test & ACS', items: [
    { id: 'applicable-acs', question: 'What does the practical test evaluate, and which standards apply?', keywords: 'checkride oral exam ACS PTS airman certification aeronautical knowledge skills risk management study topics',
      answer: ['The practical test evaluates the knowledge, risk management, and skills required for the certificate or rating you seek. Use the applicable Airman Certification Standards (ACS), including the Tasks for your aircraft class and test pathway, alongside the governing FAA regulations.',
        'Expect scenario-based discussion and demonstrations that connect what you know to what you would do. Ground topics may include pilot qualifications, airworthiness, weather, airspace, navigation, performance, aircraft systems, and human factors; use your applicable ACS to determine the scope.'],
      references: [...appendix1, publicationLink('acs-companion-guide'), link('FAA ACS Publication Index', ACS_DIRECTORY)] },
    { id: 'acs-codes', question: 'What does an ACS code such as PA.I.C.K2 mean?', keywords: 'AKTR deficiency codes weather IR CA',
      answer: ['In this Private Pilot example, PA identifies the applicable ACS, I is the Area of Operation, C is the Task, and K2 is Knowledge element 2 (weather products and resources for preflight planning). K means Knowledge, R means Risk Management, and S means Skill. Other ACS publications have their own prefixes and Task structures.'], references: appendix1 },
    { id: 'task-sampling', question: 'Must every ACS element be tested?', keywords: 'sampling written knowledge test deficiencies missed questions AKTR',
      answer: ['Not every knowledge or risk management element must be sampled. Appendix 1 calls for the following minimum for each applicable Task:',
        { list: ['Applicable elements identified as deficient on the knowledge test.', 'At least one knowledge element and one risk management element.', 'All skill elements unless otherwise noted.'] }], references: appendix1 },
    { id: 'ground-and-flight', question: 'How do the ground and flight portions work?', keywords: 'oral duration hours how long initial private pilot',
      answer: ['You must pass the ground portion before moving to the flight portion. During flight, the examiner continues assessing knowledge and risk management, including through questions as safety permits.',
        `${INITIAL_PRIVATE_DURATION} Typical estimates for that test are ${PRIVATE_GROUND_DURATION.toLowerCase()} for the ground portion and ${PRIVATE_FLIGHT_DURATION.toLowerCase()} for the flight portion.`], references: appendix1 },
    { id: 'performance-tolerances', question: 'What tolerances must I meet?', keywords: 'altitude heading airspeed deviation standards limits',
      answer: ['Performance tolerances are established by the applicable Airman Certification Standards and vary by certificate or rating and by Task. Review the requirements for each Task rather than relying on one set of tolerances for the entire practical test.'], references: acsFor('Task Skill Elements and Appendix 1') },
    { id: 'perfection', question: 'Am I expected to perform perfectly throughout the practical test?', keywords: 'mistake deviations intervention consistent errors unsatisfactory fail',
      answer: ['No. The test evaluates whether you meet the applicable standards while demonstrating sound judgment, safe operation, effective risk management, and the ability to recognize and correct deviations. Consistent deviations, failure to recognize or correct errors, or actions requiring examiner intervention for safety may be unsatisfactory.'], references: appendix1 },
  ] },
  { id: 'aircraft-equipment-and-planning', nav: 'Aircraft & Flight Planning', title: 'Aircraft, Equipment & Flight Planning', items: [
    { id: 'aircraft-eligibility', question: 'What aircraft and equipment may I use?', keywords: 'airworthiness experimental special light-sport limited airworthiness controls AROW ASEL AMEL foggles hood',
      answer: ['You provide an airworthy aircraft appropriate to the certificate or rating sought, with the equipment needed for the applicable Tasks. Aircraft with other than a standard airworthiness certificate, unusual control arrangements, or operating limitations may require advance review and examiner discretion under § 61.45. Coordinate with Ryan before relying on an exception.',
        'When simulated instrument flight is required, bring a suitable view-limiting device that blocks your outside visual reference without restricting the examiner’s ability to watch for traffic.',
        MAINTENANCE_RULE_TRANSITION], links: [link('Debrief Digest: Reviewing Maintenance Records', digestTopic('maintenance-records-and-airworthiness-directives'))],
      references: [rule('61.45', 'Practical Tests: Required Aircraft and Equipment'), ...appendix3, link(AMENDMENT_91_385.label, AMENDMENT_91_385.href)] },
    { id: 'inoperative-equipment', question: 'Can I use an aircraft with inoperative equipment?', keywords: 'INOP MEL minimum equipment list breaker CB placard maintenance 91.213',
      answer: ['An aircraft may qualify with certain inoperative instruments or equipment if it complies with § 91.213, remains safe and airworthy for the intended operation, and can meet the applicable test requirements. Being legal to fly does not necessarily make it suitable for the test.',
        'Resolve discrepancies before the appointment. Switching equipment off, pulling a circuit breaker, or applying an INOP placard does not by itself establish compliance. AC 91-67A, Section 4.2, explains removal, deactivation, placarding, and documentation. Coordinate unresolved items with appropriately authorized maintenance personnel; a pilot certificate alone does not authorize maintenance.'],
      links: [link('Debrief Digest: Inoperative Equipment', digestTopic('oral-and-ground-private-pilot-inoperative-equipment'))],
      references: [rule('91.213', 'Inoperative Instruments and Equipment'), publicationLink('ac-91-67a', 'AC 91-67A — Section 4.2: Inoperative Equipment (Advisory Guidance)'), ...appendix3] },
    { id: 'examiner-loading', question: 'What examiner weight and equipment should I use for flight planning?', keywords: 'W&B weight and balance performance payload scenario baggage 225',
      answer: [{ label: 'Actual Practical Test Flight', list: [`Examiner weight: ${EXAMINER_FLIGHT_PLANNING.weightLbs} lbs`, `Examiner equipment: ${EXAMINER_FLIGHT_PLANNING.equipment}`, EXAMINER_FLIGHT_PLANNING.baggage.replace(/^No additional baggage is anticipated\.$/, 'Additional examiner baggage: None anticipated')] },
        'Prepare separate weight-and-balance and performance calculations for your assigned scenario and the actual flight. The scenario may specify different passenger and baggage weights; for the actual flight, use the actual aircraft, occupants, fuel, equipment, airports, and conditions.'],
      links: [link('Preparation Center: Flight Planning', `${PREPARATION_CENTER}#flight-planning`)] },
    { id: 'efb-and-automation', question: 'May I use an electronic flight bag or installed automation?', keywords: 'EFB ForeFlight iPad tablet GPS autopilot avionics battery backup failure glass cockpit',
      answer: ['Yes. If you use an electronic flight bag (EFB), be trained and able to demonstrate competent use, manage its risks, and handle a failure. Be ready to demonstrate appropriate knowledge and use of installed, available, operative automation as applicable to the ACS.'], references: [publicationLink('ac-91-78a'), ...appendix3] },
    { id: 'training-devices', question: 'Can I claim training device time or take the test in a simulator?', keywords: 'ATD BATD AATD FSTD FFS FTD simulator LOA letter of authorization flight simulation training device',
      answer: ['Approved basic and advanced aviation training devices (BATDs and AATDs) may be used for eligible training or experience credit. If claiming ATD training credit toward minimum aeronautical experience, provide the applicable FAA-issued manufacturer Letter of Authorization (LOA).',
        'These practical tests cannot be conducted in ATDs. Qualified flight simulation training devices (FSTDs) may be used only as authorized within an approved training program. Ryan does not offer simulator-based practical tests.'],
      references: [publicationLink('ac-61-136b'), rule('61.4', 'Qualification and Approval of Training Devices'), link('14 CFR Part 60 — Flight Simulation Training Device Qualification', CFR_PART('60', 'D')), ...appendix3] },
  ] },
  { id: 'safety-and-performance', nav: 'Safety & Performance', title: 'Safety, Risk Management & Applicant Performance', items: [
    { id: 'safety-in-flight', question: 'How are safety and simulated emergencies handled?', keywords: 'positive exchange flight controls checklist PIC simulation emergency transfer',
      answer: ['Safety of flight takes precedence over completing a maneuver or Task. Expect simulated emergencies where the ACS calls for them. Brief who is flying and how simulations will end. Actual conditions take priority: stop a simulation if continuing would jeopardize safety, and use the appropriate aircraft procedures and checklists.',
        'For a positive exchange of controls, say “You have the flight controls,” receive “I have the flight controls,” then confirm “You have the flight controls” and visually verify the transfer.'],
      links: [link('Debrief Digest: Making the Safety Decision', digestTopic('take-responsibility-for-the-flight'))],
      references: [...acsFor('Appendices 2 and 3'), publicationLink('instructor-handbook', 'Aviation Instructor’s Handbook — Chapter 9: Positive Exchange of Flight Controls')] },
    { id: 'decision-making-and-distractions', question: 'How are risk management and distractions evaluated?', keywords: 'ADM SRM CRM assessment aeronautical decision making single pilot crew resource management',
      answer: ['Risk management is integrated throughout the test. Use aeronautical decision-making (ADM) and the resources appropriate to your operation, including single-pilot or crew resource management (SRM or CRM). Communicate clearly and adjust the plan when conditions change.',
        'An introduced distraction tests prioritization, situational awareness, workload management, and decision-making. Deficient risk management may be unsatisfactory when the applicable standards are not met.'],
      links: [link('Debrief Digest: Making the Safety Decision', digestTopic('take-responsibility-for-the-flight'))],
      references: [riskHandbook, link('Pilot’s Handbook of Aeronautical Knowledge — Chapter 2: Aeronautical Decision-Making', phakChapterUrl('2-aeronautical-decision-making')), ...appendix1] },
    { id: 'slow-flight-and-stalls', question: 'Does a stall warning or altitude loss automatically mean unsatisfactory performance?', keywords: 'slow flight stall horn buffet recovery altitude loss upset',
      answer: ['For the applicable Private and Commercial airplane slow-flight Tasks, a momentary stall warning that is promptly recognized and corrected does not automatically make performance unsatisfactory. That is not permission to intentionally or continuously maneuver with a stall warning.',
        'A predetermined altitude loss is not the controlling stall-recovery standard: aircraft characteristics, configuration, and conditions affect recovery. Follow aircraft-specific procedures and the applicable ACS Task, with safe recognition and recovery as the priority.'],
      links: [link('Debrief Digest: Stall Recognition and Recovery', digestTopic('stall-recognition-and-recovery'))],
      references: [publicationLink('private-pilot-acs', 'Private Pilot Airplane ACS — Appendix 3 and Area VII'), publicationLink('commercial-pilot-acs', 'Commercial Pilot Airplane ACS — Appendix 3 and Area VII'), link('Airplane Flying Handbook — Chapter 5: Upset Prevention and Recovery Training', afhChapterUrl(5))] },
    { id: 'examiner-expectations', question: 'Is the evaluator trying to fail me?',
      answer: ['No. I see the practical test as a snapshot of your abilities on a particular day. My goal is to give you a fair, professional environment to show what you’ve learned. I’ll evaluate you against the applicable FAA standards, looking for sound judgment, safe aircraft operation, and how you recognize and manage errors—not perfection.'], links: [link('About Ryan and His Testing Philosophy', '/about')] },
  ] },
  { id: 'outcomes-and-retests', nav: 'Outcomes & Retests', title: 'Practical Test Outcomes, Retests & Discontinuances', items: [
    { id: 'test-outcomes', question: 'What are the possible outcomes of a practical test?',
      answer: [{ list: ['Satisfactory: For the practical tests Ryan offers, successful completion results in a Temporary Airman Certificate.', 'Unsatisfactory: Failure of a required Task results in a Notice of Disapproval of Application.', 'Discontinued for reasons other than unsatisfactory performance: Weather, aircraft issues, illness, or other safety concerns may warrant a Letter of Discontinuance.'] }],
      links: [retestCredit], references: [rule('61.43', 'Practical Tests: General Procedures'), ...appendix1] },
    { id: 'failed-or-incomplete-task', question: 'Can I continue or repeat a Task after an unsatisfactory result?', keywords: 'second attempt failed maneuver repeat remedial training consent incomplete outcome',
      answer: ['An examiner may stop the test after a failed Task. Continuing with other Tasks requires your consent. A Task already evaluated as unsatisfactory cannot be repeated for a second attempt, practiced, or taught during the test.',
        'If a Task is incomplete or its outcome cannot be determined, the examiner will require you to repeat the Task or the relevant part. After an unsatisfactory test, receive the necessary training and obtain an endorsement from the authorized instructor who gave it before reapplying.'],
      links: [retestCredit], references: [rule('61.49', 'Retesting After Failure', '(a)'), endorsements, ...appendix1] },
    { id: 'practical-test-credit', question: 'How long do I retain credit after a discontinuance or failed test?', keywords: '60 days two calendar months lapse validity test increments letter of discontinuance notice of disapproval',
      answer: [PRACTICAL_TEST_CREDIT, PRACTICAL_TEST_INCREMENTS], links: [link('Ryan’s Retest and Continuation Fees', '#retest-fees')],
      references: [rule('61.43', 'Credit for Previously Passed Areas', '(f)'), rule('61.39', 'Practical Tests Conducted in Increments', '(g)–(h)'), ...appendix1] },
  ] },
  { id: 'administrative-and-faa-requirements', nav: 'Administrative & FAA', title: 'Administrative Certification & FAA Requirements', items: [
    { id: 'administrative-checklists', question: 'How do I prepare for an administrative appointment?', keywords: 'CFI renewal recency FIRC reinstatement PBR bill of rights paper IACRA Zoom RT Remote Technology',
      answer: ['Start with the service-specific checklist. Eligibility, documentation, IACRA availability, paper application requirements, and eligibility for Remote Technology vary by service.',
        'The FAA’s December 1, 2026 IACRA notices say that acknowledgment of the Pilot’s Bill of Rights is part of the signature line on relevant applications, not a separate signed document. CFI recency and FIRC reinstatement applicants do not receive a Temporary Airman Certificate under that notice; other CFI application types may follow different issuance procedures. Check IACRA for current card-issuance notices.'], links: [administrative], references: [iacra] },
    { id: 'aviation-english-standard', question: 'What is the FAA Aviation English Language Standard?', keywords: 'AELS ELP ICAO Level 4 accent English language proficiency eligibility',
      answer: ['The FAA’s Aviation English Language Standard (AELS) concerns your ability to read, write, speak, and understand English as required for the certificate or rating. The FAA uses the equivalent of ICAO Operational Level 4 as the minimum benchmark. An accent does not by itself mean the standard is not met; intelligibility and effective communication matter. Separate provisions may apply to qualifying medical conditions under the relevant eligibility rule.'],
      references: [aels, rule('61.103', 'Private Pilot Eligibility', '(b)'), rule('61.65', 'Instrument Rating Eligibility', '(a)(2)'), rule('61.123', 'Commercial Pilot Eligibility', '(b)')] },
    { id: 'aviation-english-assessment', question: 'How is aviation English proficiency evaluated?', keywords: 'AELS ELP ATC communications read write speak understand',
      answer: ['The examiner evaluates communication before and throughout the evaluation. This can include conversation, reading and explaining aviation information, understanding ATC instructions, and communicating clearly about normal or nonroutine situations. The focus is understandable, effective communication, not whether your accent sounds like someone else’s.'], references: [aels, ...appendix1] },
    { id: 'aviation-english-referral', question: 'What happens if an applicant’s English proficiency comes into question?', keywords: 'AELS referral FSO FSDO 8710 8060-5 disapproval',
      answer: ['Before the practical test begins: The examiner does not start the test, marks the referral on the application, and refers the applicant to the appropriate FAA Flight Standards Office (FSO).',
        'After the test begins: The examiner discontinues the test, marks the referral on the application, and issues FAA Form 8060-5, Notice of Disapproval of Application, with “Does Not Demonstrate FAA AELS” and any unsatisfactory Tasks.',
        'In either case, the examiner completes and submits the application file through normal procedures and notifies the appropriate FSO for determination.'], references: [aels, ...appendix1] },
    { id: 'instructor-knowledge-tests', question: 'Do I need authorization for the FOI or another instructor knowledge test?', keywords: 'CFI FIA FOI AGI IGI fundamentals of instructing written exemption retest IHF SIA SIY',
      answer: ['FOI is not required if you qualify for an exemption under § 61.183(e) for flight instructors or § 61.213(b) for ground instructors.', INITIAL_FOI_AUTHORIZATION,
        'Initial FIA does not require written authorization. The FAA testing matrix identifies FOI, IHF, and SIA–SIY as exceptions to the general no-written-authorization rule for initial instructor and ground instructor tests.', KNOWLEDGE_RETEST_AFTER_FAILURE],
      references: [publicationLink('knowledge-testing-matrix', 'FAA Airman Knowledge Testing Matrix — Instructor Tests'), rule('61.183', 'Flight Instructor Eligibility', '(d)–(f)'), rule('61.213', 'Ground Instructor Eligibility', '(b)'), rule('61.49', 'Retesting After Failure')] },
    { id: 'tsa-for-applicants', question: 'Does TSA require documents for my practical test?', keywords: 'TSA FTSP AFSP citizenship passport noncitizen applicant security eligibility',
      answer: ['The TSA Flight Training Security Program (FTSP) applies to covered flight training as defined in § 1552.3, not as a separate FAA eligibility or document-submission requirement for an examiner appointment. Before covered training, work with your provider to establish eligibility. This may involve proof of U.S. citizenship or nationality, applicable DoD endorsement, or a TSA Determination of Eligibility through the FTSP Portal.'],
      links: [link('FTSP Responsibilities for Providers', '#tsa-for-providers')], references: [ftsp] },
    { id: 'tsa-for-providers', question: 'What are the TSA responsibilities for flight training providers?', keywords: 'CFI school FTSP recordkeeping security awareness employees logbook training portal',
      answer: ['Verify eligibility before providing covered training or access to training equipment under § 1552.7. Verify qualifying government-issued citizenship or nationality evidence, applicable DoD endorsement, or a valid TSA Determination of Eligibility through the FTSP Portal.',
        'Covered employees who work directly with students generally need initial security awareness training within 60 days of hiring and refresher training at least every two years. Qualifying Part 1544 or 1546 training may be used instead. Retain covered employee training records for at least one year after employment ends.',
        'For citizenship or nationality verification, keep a record, make the prescribed endorsement in both the instructor’s and student’s logbooks, or retain document copies. Except for employee security training records, these and other covered records generally must be kept for at least five years after expiration or discontinuance of use. Separate copies are not required for the records specified in § 1552.15(e)(2) that the provider confirms or manages through its FTSP Portal account.'],
      references: [ftsp, ...['7', '13', '15'].map((section, i) => link(`49 CFR § 1552.${section} — ${['Eligibility', 'Security Awareness Training', 'Recordkeeping'][i]}`, `${FTSP_REGULATIONS}/subpart-A/section-1552.${section}`))] },
  ] },
];

export const faqNextSteps = [preparation, link('Debrief Digest', publicResources.digest), link('FAA Reference Library', publicResources.references), link('Contact Ryan', examinerEmail())];

const normalize = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/\bbasic[\s-]+med\b/g, 'basicmed').replace(/[-–—/]+/g, ' ');
const faqIndex = new Map(faqSections.flatMap(section => section.items.map(item => {
  const answer = item.answer.flatMap(block => typeof block === 'string' ? [block] : [block.label ?? '', ...block.list]);
  return [item.id, normalize([section.title, section.nav, item.question, item.keywords ?? '', ...answer,
    ...(item.links ?? []).map(entry => entry.label), ...(item.references ?? []).map(entry => entry.label)].join(' '))] as const;
})));
export function searchFaq(query: string) {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  return faqSections.map(section => ({ ...section, items: section.items.filter(item =>
    terms.every(term => faqIndex.get(item.id)!.includes(term)),
  ) })).filter(section => section.items.length > 0);
}
