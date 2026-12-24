import { ADMINISTRATIVE_FEES } from '../supabase/functions/server/bae-services';

type Reference = { label: string; href: string };
type Part =
  | { kind: 'text' | 'callout' | 'quote'; text: string }
  | { kind: 'list'; items: string[]; label?: string }
  | { kind: 'link'; reference: Reference };

export type AdminChecklist = {
  title: string;
  appointment: string;
  intro: string;
  regulation: Reference | Reference[];
  steps: { title: string; parts: Part[] }[];
  closing?: Part[];
  references: Reference[];
};

const rule = (section: string): Reference => ({
  label: `14 CFR § 61.${section}`,
  href: `https://www.ecfr.gov/current/title-14/chapter-I/subchapter-D/part-61/section-61.${section}`,
});
const iacra = { label: 'IACRA', href: 'https://iacra.faa.gov/' };
const foreignVerification = {
  label: 'FAA foreign license verification instructions',
  href: 'https://www.faa.gov/licenses_certificates/airmen_certification/foreign_license_verification',
};
const usas = { label: 'FAA U.S. Agent for Service portal', href: 'https://usas.faa.gov/' };
const usasFaq = { label: 'U.S. Agent for Service FAQ', href: 'https://usas.faa.gov/faq' };
const mcn = { label: 'FAA Military Competence ACS and knowledge test information', href: 'https://www.faa.gov/training_testing/testing/acs/mcn_acs.pdf' };
const text = (value: string): Part => ({ kind: 'text', text: value });
const callout = (value: string): Part => ({ kind: 'callout', text: value });
const quote = (value: string): Part => ({ kind: 'quote', text: value });
const link = (reference: Reference): Part => ({ kind: 'link', reference });
const list = (items: string[], label?: string): Part => ({ kind: 'list', items, label });
const processingFee = (id: keyof typeof ADMINISTRATIVE_FEES) => `**$${ADMINISTRATIVE_FEES[id].toLocaleString('en-US')} processing fee**`;
const regulations = (...sections: string[]): Reference[] => sections.map(section => ({
  label: `§ ${section}`,
  href: `https://www.ecfr.gov/current/title-14/section-${section}`,
}));
const instructorRegulations = regulations('61.197', '61.199');
const groundRegulations = regulations('61.213', '61.215', '61.217');
const remotePilotRegulations = regulations('107.61', '107.63', '107.65');
const [nightRegulation, nightTraining] = regulations('61.110', '61.109');
const faaSafety = { label: 'FAASTeam', href: 'https://www.faasafety.gov/' };
const droneGuide = { label: 'FAA Remote Pilot Certification Guide', href: 'https://www.faa.gov/uas/commercial_operators/become_a_drone_pilot' };

export const adminChecklists: Readonly<Partial<Record<string, AdminChecklist>>> = {
  foreign: {
    title: 'Foreign-Based Pilot Certification',
    appointment: 'In-person appointment required',
    intro: 'This service is for applicants seeking an FAA Private Pilot Certificate based on a qualifying foreign pilot license. The FAA certificate includes the eligible ratings and remains subject to the limitations of the underlying foreign license.',
    regulation: rule('75'),
    steps: [
      { title: 'Obtain FAA verification of your foreign license', parts: [
        list([
          'Create an IACRA account and obtain your **FAA Tracking Number (FTN)**.',
          'Submit a **Foreign License Verification request** through IACRA.',
          'Provide a legible copy of your **foreign pilot license**, including all pages containing relevant ratings, privileges or limitations.',
          'Include your **foreign medical certificate** if you are requesting verification of that certificate.',
          'Complete any additional verification procedures required by the civil aviation authority that issued your license.',
          'If you intend to meet with Ryan, identify the Boston Flight Standards District Office (EA-61) when applicable. If the letter names another office or examiner, contact Ryan before arranging the appointment.',
        ]),
        text('The FAA coordinates verification directly with your foreign aviation authority. Allow approximately **45–90 days**. The letter generally remains valid for **six months** unless the underlying license expires sooner or the issuing authority specifies a shorter period.'),
        callout('Do not make **nonrefundable travel arrangements** until you have received a valid verification letter and your appointment has been confirmed.'),
        link(iacra), link(foreignVerification),
      ] },
      { title: 'Complete your FAA pilot certificate application in IACRA', parts: [
        callout('The foreign license verification request is not an application for an FAA pilot certificate. You must complete a **separate application**.'),
        list([
          'Application Type: Pilot',
          'Pilot Certification: **Private Pilot**',
          'Certificate Basis: **Foreign-Based**',
          'Regulation: CFR 61',
          'Application Purpose: Original (for initial issuance)',
        ], 'Select Start a New Application and choose:'),
        text('Complete each applicable section, verify the information and submit the application. Notify Ryan once submitted and provide your FTN and application ID using the review instructions he provides.'),
        text('If you already hold an FAA pilot certificate or need a replacement or additional rating, contact Ryan before selecting an application pathway.'),
      ] },
      { title: 'Prepare documentation for preliminary review', parts: [
        list([
          '**FAA Tracking Number (FTN)** and submitted **IACRA application ID**.',
          'Valid **FAA Verification of Authenticity letter**.',
          'Current **foreign pilot license** with rating and validity information.',
          'Current medical certificate issued by the FAA or the country that issued your foreign pilot license.',
          'Valid passport or other acceptable identification.',
          'Existing FAA pilot certificate, if applicable.',
          'English-language documents or official English transcriptions of the foreign license and medical certificate, authenticated by the issuing aviation authority when applicable.',
          'If requesting instrument privileges under § 61.75(d), bring the passing **FAA Instrument Rating Foreign Pilot knowledge test report**. The test must have been passed within the **24 months preceding the month of application**, and your foreign license must authorize the applicable instrument privileges.',
          'Confirmation of U.S. Agent for Service designation, if required.',
        ]),
        callout('If you have a foreign address of record and no U.S. physical address of record, designate a U.S. Agent for Service in the FAA’s USAS portal. The agent’s address does not replace your own residential address in IACRA.'),
        link(usas),
      ] },
      { title: 'Attend your in-person appointment', parts: [
        list([
          '**Original foreign pilot license** and applicable rating documentation.',
          '**Original current medical certificate**.',
          '**FAA Verification of Authenticity letter**.',
          '**Original valid passport** or other acceptable identification.',
          'Existing FAA pilot certificate, if applicable.',
          'Applicable knowledge test report and supporting documents.',
          'Access to your own IACRA account to complete certification.',
          `${processingFee('foreign')}. Cash is preferred; Venmo is also accepted.`,
        ], 'Bring to your appointment:'),
        text('Allow approximately 30 minutes for the appointment.'),
      ] },
      { title: 'Receive the certificate and prepare to exercise privileges', parts: [
        text('If your application and documentation are in order, a **Temporary Airman Certificate** may be issued at the conclusion of the appointment.'),
        text('A foreign-based FAA Private Pilot Certificate is not an unrestricted conversion to a standalone FAA certificate. Comply with the privileges and limitations of both certificates, maintain required medical eligibility, and have the foreign license in your personal possession or readily accessible in the aircraft when exercising these privileges.'),
        text('Before acting as pilot in command, satisfy applicable FAA flight review and recent experience requirements, including §§ 61.56 and 61.57.'),
      ] },
    ],
    references: [rule('75'), rule('56'), rule('57'), iacra, foreignVerification, usasFaq],
  },
  sic: {
    title: 'Second-in-Command (SIC) Type Rating',
    appointment: 'In-person appointment required',
    intro: 'This service provides for issuance of an aircraft type rating limited to SIC privileges after completion of the applicable aircraft-specific qualification training. No additional practical test is required for issuance of the SIC Privileges Only rating when the requirements are met.',
    regulation: rule('55'),
    steps: [
      { title: 'Complete your IACRA application', parts: [
        list([
          'Select your current applicable pilot certificate level.',
          'Select Standard.',
          'Select CFR 61 (Completion of Required Test), when applicable.',
          'Select **Second In Command**.',
          'Select the appropriate FAA aircraft type designation.',
          'Complete and submit the application.',
        ], 'Start a new Pilot application:'),
        callout('Select **“Second In Command,” not “Added Type Rating.”** The FAA type rating designation may differ from the manufacturer’s marketing name or individual aircraft model.'),
        text('Provide your **FTN and IACRA application ID** for review. Ensure the person who provided the training or an appropriately qualified management official completes the required **instructor recommendation** on the application.'),
      ] },
      { title: 'Prepare your pilot documentation', parts: [
        list([
          'Copy of **both sides of your current FAA pilot certificate**.',
          'Valid government-issued **photo identification**.',
          'Current **FAA medical certificate**, as applicable.',
          '**Pilot logbook or applicable training records**.',
          'Date of completion of your SIC training.',
          'Aircraft make and model and applicable FAA type rating designation.',
        ]),
        text('You must hold at least the appropriate private pilot certificate with applicable category and class ratings, plus the appropriate instrument rating or privileges for IFR operations.'),
      ] },
      { title: 'Document your aircraft-specific training', parts: [
        text('For the standard familiarization pathway under § 61.55(b) and (d), document training in the specific aircraft type within the **12 calendar months preceding the month of application**.'),
        list([
          'Powerplant, equipment and aircraft systems.',
          'Aircraft performance and operating limitations.',
          'Normal, abnormal and emergency procedures.',
          'Applicable aircraft flight manual.',
          'Aircraft placards and markings.',
        ], 'Ground training'),
        list([
          '**Three takeoffs and three full-stop landings** as sole manipulator of the controls.',
          '**Engine-out procedures and practical engine-out maneuvering** while performing PIC duties, as applicable.',
          '**Crew Resource Management (CRM)** training.',
        ], 'Flight training'),
        text('For the approved SIC training program or check pathway under § 61.55(e), submit the applicable approved program completion records, proficiency or competency check records, and endorsements.'),
        text('If simulator training was used, include the simulator and approved course documentation. For initial qualification accomplished entirely in a simulator, provide evidence of the required aircraft takeoff and landing unless an applicable regulatory exception is established.'),
        callout('Records must identify the required items as completed and logged. A general completion certificate alone may not establish every item. Document CRM, the number of full-stop landings and the practical engine-out exercises explicitly.'),
      ] },
      { title: 'Obtain the required logbook endorsement', parts: [
        text('The trainer or qualified management official must sign the training records and provide the required endorsement in accordance with § 61.55(d)(2) or (e)(2).'),
        quote('“[Applicant’s Name and Pilot Certificate Number] has demonstrated the skill and knowledge required for the safe operation of the [Type of Aircraft], relevant to the duties and responsibilities of a second in command.”'),
        text('A qualified management official may be the Chief Pilot, Director of Training, Director of Operations or someone in an equivalent management position within the organization that provided the training who can verify its completion.'),
        text('For electronic records, bring complete printed copies with the required signatures. Do not crop logbook pages in a way that omits signatures or training details.'),
      ] },
      { title: 'Attend your in-person appointment', parts: [
        list([
          'Current FAA pilot certificate.',
          'Applicable medical certificate.',
          'Valid government-issued photo ID.',
          '**Original logbook and training records**, or signed printed copies of electronic records.',
          'Required **SIC endorsement**.',
          'Completed and signed FAA Form 8710-1/IACRA application with the instructor recommendation.',
          'Access to your own IACRA account.',
          `${processingFee('sic')}. Cash is preferred; Venmo is also accepted.`,
        ], 'Once the application and records have been reviewed, bring:'),
        text('Allow approximately 20–30 minutes. If you meet the eligibility requirements, the temporary certificate will reflect the applicable type rating with SIC-only privileges. Issuance does not replace applicable currency, recurrent training or operator qualification requirements.'),
      ] },
    ],
    references: [rule('55'), rule('51'), iacra],
  },
  military: {
    title: 'Military Competency Certification',
    appointment: 'In person or Remote Technology (RT), when eligible',
    intro: 'Eligible current and former U.S. military pilots may obtain FAA Commercial Pilot certification and applicable aircraft category, class, instrument and type ratings based on documented military qualifications.',
    regulation: rule('73'),
    steps: [
      { title: 'Complete the applicable knowledge test', parts: [
        text('For initial Commercial Pilot certification under the military competency provisions, pass the **Military Competency Non-Category (MCN)** FAA aeronautical knowledge test.'),
        list([
          'Register for IACRA and obtain your FTN before scheduling the knowledge test.',
          'Retain your passing **Airman Knowledge Test Report**.',
          'If you already hold an FAA pilot certificate and seek additional ratings, contact Ryan before scheduling a test to determine whether another knowledge test is required.',
        ]),
        link(mcn),
      ] },
      { title: 'Complete your IACRA application', parts: [
        list([
          'Application Type: Pilot',
          'Certificate: Commercial Pilot',
          'Standard/Restricted: Standard',
          'Basis/Regulation: **Military Competency**',
          'Application Purpose: Original',
        ], 'For initial Commercial Pilot certification, select Start a New Application and choose:'),
        text('Complete each applicable section and identify the category, class, instrument and type ratings requested. Verify that aircraft designations and aeronautical experience entries are accurate and supported by official military documentation.'),
        text('Submit the application and provide your FTN and application ID for review. If adding ratings to an FAA certificate, use the appropriate additional-rating pathway.'),
      ] },
      { title: 'Prepare supporting military documentation', parts: [
        list([
          '**Official orders, designation orders or other official service records** establishing current or former military pilot status.',
          'Military undergraduate pilot training graduation documentation and pilot qualification or designation certificate, such as a Naval Aviator designation or service equivalent.',
          'Official **military pilot proficiency check and instrument proficiency check records**.',
          '**Aircraft-specific qualification, checkout or designation records**, including applicable category, class and type.',
          'Official **military flight records or logbook summaries** substantiating flight experience for each requested rating.',
          'Passing **MCN knowledge test report**, when required.',
          'Copy of any existing FAA pilot certificate.',
          'Valid government-issued photo identification for identity verification.',
        ]),
        callout('Under § 61.73(b)(3), support the rating with the applicable official military pilot and instrument proficiency check for that kind of aircraft, or documented evidence of **at least 10 hours of military pilot time** in the applicable category, class and type, as appropriate. The underlying military pilot qualification and documentation requirements still apply.'),
        text('Former military pilots should provide applicable official separation, retirement or service-status records if needed to establish military pilot status.'),
      ] },
      { title: 'Document each instrument or type rating requested', parts: [
        list([
          'Successful completion of a **military instrument proficiency check** in the aircraft category sought.',
          'Military qualification to **conduct instrument flight on Federal airways** in the applicable category and class.',
        ], 'Instrument ratings — document both:'),
        text('If seeking both Instrument Airplane and Instrument Helicopter, provide qualification documentation for each. An intermediate stage check or instrument training alone may not establish final instrument qualification; provide the final qualification or proficiency evaluation record.'),
        list([
          'Provide official qualification and flight experience records for the actual military aircraft flown.',
          'Do not substitute a similar civilian aircraft designation when reporting military experience.',
        ], 'Aircraft type ratings'),
        text('The FAA must have assigned a comparable civilian type designation. The applicable civilian type rating will be determined during review.'),
      ] },
      { title: 'Prepare flight instructor documentation, if applicable', parts: [
        list([
          'Appropriate FAA Commercial Pilot or ATP certificate and instrument privileges.',
          'Applicable military instructor pilot or examiner designation or qualification orders.',
          'Official military instructor or examiner course completion documentation.',
          'Applicable instructor pilot or examiner proficiency check records.',
          'Passing applicable instructor knowledge test report when required, or evidence of an existing FAA flight instructor certificate where permitted.',
        ], 'For military instructor pilots or military pilot examiners applying under § 61.73(g):'),
        text('Contact Ryan first to confirm the pathway for initial issuance, additional ratings or reinstatement.'),
      ] },
      { title: 'Attend your final certification appointment', parts: [
        text('Once your IACRA application and documents have been reviewed, Ryan can arrange the appointment. Eligible applications may be processed via Zoom under applicable FAA Remote Technology procedures.'),
        list([
          'Approximately 20–30 minutes available.',
          'Valid original government-issued photo identification.',
          'Existing FAA pilot certificate, if applicable.',
          'Original or official supporting documentation available for verification.',
          'Access to your own IACRA account.',
          `${processingFee('military')}, payable at the appointment. Venmo or credit card is accepted for remote appointments.`,
        ]),
        text('For a remote appointment, use a device with a working camera, microphone, reliable internet connection and access to IACRA.'),
        text('If you meet all eligibility requirements, a Temporary Airman Certificate may be issued following the meeting. Print and sign it as instructed. Before exercising privileges, satisfy applicable flight review, proficiency, medical and recent experience requirements.'),
      ] },
    ],
    closing: [callout('Special circumstances: Foreign military pilots are subject to different eligibility requirements under § 61.73(c). Foreign military flight training in the United States alone does not establish eligibility. Contact Ryan for review before taking a knowledge test or incurring other expenses.')],
    references: [rule('73'), mcn, iacra],
  },
  'cfi-renewal': {
    title: 'Flight Instructor Recent Experience / Renewal',
    appointment: 'In person or eligible Remote Technology (RT)',
    regulation: instructorRegulations,
    intro: 'Flight instructor certificates issued under the current FAA rules no longer carry an expiration date. However, flight instructors must continue to establish recent experience every 24 calendar months to exercise their instructor privileges. This service assists eligible instructors with documenting recent experience or applicable administrative reinstatement of instructor privileges.',
    steps: [
      { title: 'Determine your recent experience end date', parts: [
        list([
          'Verify your **current recent experience end date** through your FAA records.',
          'If you hold an older flight instructor certificate that displays an expiration date, provide that date.',
          'Contact me well before the end of your current period to allow sufficient time for documentation review and processing.',
        ]),
        text('Under § 61.197(a)(3), completing a qualifying recent experience activity during the last month of your current period or the three calendar months preceding it allows you to retain the same recurring month.'),
        text('For example, an instructor whose recent experience ends in August can normally complete the qualifying activity during May, June, July or August and retain August as the recurring end month.'),
      ] },
      { title: 'Identify your basis for establishing recent experience', parts: [
        text('Provide documentation supporting the applicable method:'),
        list([
          '**Completion certificate** from an FAA-approved FIRC provider.',
          'Course completion date within the **preceding three calendar months**.',
          'Confirm that the provider is not already handling your FAA certification application.',
        ], 'Flight Instructor Refresher Course (FIRC) — § 61.197(b)(2)(iii)'),
        list([
          'A record of **at least five applicants endorsed** for practical tests during the preceding 24 calendar months.',
          'Evidence that **at least 80% of all applicants you endorsed passed** their practical tests on their initial attempts.',
          'Include each applicant’s name, certificate or rating sought, endorsement date, test date and result, together with supporting endorsement or testing records.',
          'Include **all applicable applicants**, not just those who passed.',
        ], 'Practical test recommendation record — § 61.197(b)(2)(i)'),
        list([
          'An **official employer or organizational letter** identifying your position, dates of service, and responsibilities.',
          'Documentation demonstrating your service as a chief flight instructor, company check pilot, check airman, qualifying Part 121 or Part 135 instructor, or other position involving regular pilot evaluations during the preceding 24 calendar months.',
          '**Ordinary flight instruction alone does not establish eligibility** under this provision.',
        ], 'Qualifying professional duties — § 61.197(b)(2)(ii)'),
        text('Certain duties-based applications may require additional FAA review or processing through the Flight Standards District Office. Contact me to confirm the appropriate pathway.'),
        list([
          'Official **U.S. military instructor pilot or examiner qualification documentation**.',
          'Official **proficiency check record** identifying the aircraft and date of completion within the preceding 24 calendar months.',
          'Additional military rating documentation, if applicable.',
        ], 'Military instructor pilot or pilot examiner — § 61.197(b)(2)(iv)'),
        list([
          'Evidence of applicable flight instructor recent experience.',
          'Evidence that you completed **at least one WINGS phase** during the previous 12 calendar months.',
          'Records showing **at least 15 qualifying WINGS flight activities** involving evaluation of **at least five different pilots** within the preceding 24 calendar months.',
          'Supporting pilot logbook endorsements and WINGS activity validation records.',
        ], 'FAA WINGS activity — § 61.197(b)(2)(v)'),
        text('A successful flight instructor practical test for an existing or additional instructor rating is also an eligible recent experience method under § 61.197(b)(1). This administrative service does not include administering a practical test.'),
      ] },
      { title: 'Complete your IACRA application', parts: [
        link(iacra),
        list([
          'Application Type: Instructor.',
          'Certification: Flight Instructor.',
          'Standard, when applicable.',
          'The appropriate basis for recency: FIRC, Activities, Duties and Responsibilities, Military Competency, or WINGS.',
          'Application Purpose: **Recency**.',
        ], 'Log into IACRA and start a new application. Select:'),
        text('Complete and submit the application. Provide your FAA Tracking Number (FTN), application ID, and supporting documentation to me for preliminary review.'),
      ] },
      { title: 'If your recent experience has already lapsed', parts: [
        text('You **may not exercise flight instructor privileges** until they are properly reinstated.'),
        list([
          'If **three calendar months or less** have elapsed since the last month of your recent experience period, you may be eligible for administrative reinstatement after completing an approved FIRC under § 61.199(a)(1).',
          'Beyond that period, reinstatement generally requires a flight instructor practical test.',
          'Military instructor pilots and pilot examiners may qualify through the separate provisions of § 61.199(a)(3), based on qualifying military records from within the preceding six calendar months.',
        ]),
        text('Please contact me before submitting a reinstatement application. Certain military applications and other exceptional cases may require a paper FAA Form 8710-1 and an in-person meeting rather than RT.'),
        callout('Important: The three-month reinstatement period is **not an extension of your authority to provide flight instruction**.'),
      ] },
      { title: 'Final appointment', parts: [
        list([
          'Current FAA flight instructor certificate.',
          'FAA pilot certificate, including applicable ratings.',
          'Valid original government-issued photo identification.',
          'Current recent experience end date or previous certificate expiration date.',
          'Applicable FIRC certificate, recommendation history, military records, WINGS records, or other qualifying supporting documents.',
          'Access to your own IACRA account.',
          `${processingFee('cfi-renewal')}, payable at the appointment.`,
        ], 'Please have available:'),
        text('Eligible electronic applications may be completed via Zoom. Paper applications or cases requiring additional identity verification must be handled in person.'),
        text('Following successful processing, verify and retain your updated FAA recent experience information. Ensure you continue to comply with all applicable instructor privilege requirements.'),
      ] },
    ],
    references: [...instructorRegulations, { label: 'FAA AC 61-65K', href: 'https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_61-65K.pdf' }, iacra],
  },
  'ground-instructor': {
    title: 'Ground Instructor Certification',
    appointment: 'In person or eligible RT',
    regulation: groundRegulations,
    intro: 'This service provides for the issuance of an FAA Ground Instructor Certificate or the addition of ground instructor ratings based on completion of the applicable FAA knowledge tests.',
    steps: [
      { title: 'Determine the rating you are requesting', parts: [
        list([
          '**Basic Ground Instructor (BGI):** Ground instruction relating to sport, recreational and private pilot certificates and associated privileges.',
          '**Advanced Ground Instructor (AGI):** Ground instruction across applicable Part 61 certificates and ratings, other than instrument-rating-specific instruction.',
          '**Instrument Ground Instructor (IGI):** Ground instruction relating to instrument ratings and the ground portion of instrument proficiency checks.',
        ]),
        text('A Ground Instructor Certificate does not require you to hold a pilot certificate, flight instructor certificate, or medical certificate. **No practical test is required** for issuance.'),
        text('Applicants must be at least 18 years old and meet the applicable English language requirements.'),
      ] },
      { title: 'Complete the applicable FAA knowledge tests', parts: [
        list([
          '**Fundamentals of Instructing (FOI)**, unless exempt under § 61.213(b).',
          '**Basic Ground Instructor (BGI)**, if applying for that rating.',
          '**Advanced Ground Instructor (AGI)**, if applying for that rating.',
          '**Instrument Ground Instructor (IGI)**, if applying for that rating.',
        ]),
        text('The FOI requirement does not apply to applicants who already hold an FAA ground instructor or flight instructor certificate, hold an eligible teaching certificate authorizing instruction at seventh-grade level or above, or are employed as a teacher at an accredited college or university.'),
        text('If you qualify for an FOI exemption, provide supporting documentation.'),
        text('If you intend to obtain both AGI and IGI ratings, consider completing both knowledge tests before initiating certification. The two ratings can generally be processed together on one IACRA application.'),
      ] },
      { title: 'Complete your IACRA application', parts: [
        link(iacra),
        list([
          'Application Type: Instructor.',
          'Certification: Ground Instructor.',
          'Standard.',
          'CFR 61 – Completion of Required Test.',
          'Original Issuance, or Added Category if you already hold a ground instructor certificate.',
        ], 'Log into IACRA and select:'),
        text('Select the rating or ratings sought and complete the application. Submit it and provide your FTN and application ID.'),
      ] },
      { title: 'Provide documentation for review', parts: [
        list([
          'Applicable **passing FAA knowledge test reports**.',
          '**FOI test report or documentation establishing an exemption**.',
          'Existing **Ground Instructor Certificate**, if applicable.',
          'Existing Flight Instructor Certificate and/or FAA pilot certificate, if held.',
          'Valid government-issued photo identification.',
          'FTN and submitted IACRA application ID.',
        ]),
        text('Ensure that your legal name and other personal information match across your application, identification and test reports.'),
      ] },
      { title: 'Final appointment', parts: [
        text('Once your documentation has been reviewed, eligible applications can be completed via Zoom or in person.'),
        list([
          'Approximately 20–30 minutes available.',
          'Original government-issued photo ID.',
          'All applicable knowledge test reports and existing FAA certificates.',
          'Access to your own IACRA account.',
          `${processingFee('ground-instructor')}, payable at the appointment.`,
        ], 'Please have:'),
        text('Provided all requirements are met, a Temporary Airman Certificate may be issued.'),
      ] },
    ],
    closing: [callout('Important: A ground instructor certificate does not expire, but § 61.217 requires qualifying instructional activity, completion of an approved FIRC, or an authorized instructor’s knowledge endorsement within the preceding 12 calendar months before exercising ground instructor privileges.')],
    references: [...groundRegulations, { label: 'FAA Airman Knowledge Testing Matrix', href: 'https://www.faa.gov/training_testing/testing/testing_matrix' }, iacra],
  },
  soe: {
    title: 'Supervised Operating Experience (SOE) Limitation Removal',
    appointment: 'In person or eligible RT',
    regulation: { ...rule('64'), label: '14 CFR § 61.64(g)' },
    intro: 'This service is intended for pilots seeking removal of a supervised operating experience limitation associated with a specific aircraft type rating issued under § 61.64(f)(2).',
    steps: [
      { title: 'Verify the required supervised operating experience has been completed', parts: [
        list([
          'Complete **at least 25 hours of flight time in an actual aircraft** of the applicable category, class and type.',
          'Conduct the flights while **performing PIC duties, under direct observation** of a qualified pilot in command.',
          'The observing PIC must hold the applicable category, class and **unrestricted type rating**.',
          '**Log each qualifying flight**.',
          'Obtain the observing PIC’s **written attestation for each flight**.',
        ], 'To qualify for removal of the limitation under § 61.64(g):'),
        callout('Important: **Simulator time does not satisfy** the 25-hour operating experience requirement. Performing duties of SIC or simply logging time aboard the aircraft does not qualify.'),
      ] },
      { title: 'Prepare your operating experience documentation', parts: [
        list([
          'A copy of the front and back of your current FAA pilot certificate showing the existing limitation.',
          'Current medical certificate.',
          'Copy of your operating experience certification letter or letters.',
          'Complete copies of **all applicable logbook entries**.',
          '**Written attestations** from the supervising PIC or PICs for each flight.',
          'Evidence identifying the supervising PIC’s qualifications, including their applicable unrestricted type rating.',
        ], 'Please provide:'),
        list([
          'Your name and aircraft type.',
          'Flight dates.',
          'Aircraft identification.',
          'Qualifying flight time for each flight.',
          'Confirmation that you performed PIC duties under direct observation.',
          'Supervising PIC identification and signature for each flight.',
          'Total qualifying supervised operating experience of at least 25 hours.',
        ], 'The supporting records should clearly identify:'),
        text('A company letter is helpful for summarizing the experience, but it must be supported by the required flight records and individual flight attestations.'),
      ] },
      { title: 'Complete your IACRA application', parts: [
        link(iacra),
        list(['Start a New Application.', '**Administrative Action**.', '**Remove Limitation without a Practical Test**.'], 'Log into IACRA and select:'),
        text('Identify the applicable existing type rating and limitation to be removed. Review the application to ensure that other ratings and limitations remain unchanged.'),
        text('Submit it and provide your FTN and application ID for preliminary review.'),
      ] },
      { title: 'Final appointment', parts: [
        text('Allow a few days for review and preparation of the completed package before scheduling the certification meeting.'),
        text('Eligible SOE limitation removals may be completed via Zoom using Remote Technology.'),
        list([
          'Original FAA pilot certificate.',
          'Applicable medical certificate.',
          'Original valid government-issued photo ID.',
          'All supporting SOE letters, logbook entries, flight attestations and qualification documentation.',
          'Access to your own IACRA account.',
          `${processingFee('soe')}, payable by credit card or Venmo for a remote appointment.`,
        ], 'Please have:'),
        text('Provided the documentation establishes compliance, a Temporary Airman Certificate may be issued reflecting removal of the applicable limitation.'),
      ] },
    ],
    closing: [callout('**Do not operate as unrestricted PIC** in the affected aircraft until the revised certificate has been issued and all other applicable qualifications and currency requirements have been met.')],
    references: [{ ...rule('64'), label: '14 CFR § 61.64(f) and (g)' }, iacra],
  },
  remote: {
    title: 'Remote Pilot Certification (Part 107)',
    appointment: 'In-person appointment required for this service',
    regulation: remotePilotRegulations.slice(0, 2),
    intro: 'This service is available to eligible individuals seeking initial issuance of a Remote Pilot Certificate with a small unmanned aircraft systems rating, particularly existing FAA Part 61 pilot certificate holders using the online training pathway.',
    steps: [
      { title: 'Confirm your eligibility', parts: [
        list([
          'Be **at least 16 years old**.',
          'Meet the applicable English language requirements.',
          'Have no known physical or mental condition that would interfere with safe small UAS operations.',
          'Complete the applicable knowledge test or initial training course.',
        ], 'Applicants must:'),
        text('An **FAA medical certificate is not required** for Part 107 certification.'),
      ] },
      { title: 'Select the applicable certification pathway', parts: [
        list([
          'If you hold a Part 61 pilot certificate other than a student pilot certificate and meet the flight review requirements under § 61.56, log into your FAA Safety Team account.',
          'Complete the **FAA Part 107 Small UAS Initial course (ALC-451)**.',
          'Retain the **course completion certificate**.',
          'Obtain documentation demonstrating current flight review eligibility, such as the appropriate logbook endorsement or qualifying proficiency check record.',
        ], 'Option A: Existing Part 61 pilot certificate holder with current flight review'),
        text('This pathway does not require the initial in-person UAG knowledge test.'),
        list([
          'Create an IACRA account and obtain an FTN.',
          'Complete the **Unmanned Aircraft General – Small (UAG) FAA knowledge test** at an approved testing center.',
          'Retain the passing **Airman Knowledge Test Report**.',
          'Submit the Remote Pilot application through IACRA.',
        ], 'Option B: First-time applicant or pilot without a current flight review'),
        callout('Applicants using the UAG knowledge-test pathway can generally **complete their initial certification directly through IACRA without an examiner appointment**. A fee-based appointment is not ordinarily necessary for that pathway.'),
        link({ ...iacra, label: 'Apply directly through FAA IACRA' }),
      ] },
      { title: 'Complete your IACRA application', parts: [
        list([
          'Application Type: Pilot.',
          'Certification: Remote Pilot.',
          'Standard CFR 107 – Training Certificate.',
          'Original.',
        ], 'For eligible applicants using the Part 61 pilot pathway, log into IACRA and select:'),
        text('Complete FAA Form 8710-13 through IACRA, including your pilot certificate and recent flight review information. Submit your application and provide your FTN and application ID.'),
        text('Applicants using the UAG test pathway select CFR 107 – Knowledge Test instead.'),
      ] },
      { title: 'Provide documentation for preliminary review', parts: [
        list([
          'Copy of your current FAA pilot certificate, front and back.',
          '**FAA ALC-451 initial training course completion certificate**.',
          '**Logbook flight review endorsement** or other documentation establishing compliance with § 61.56.',
          'Valid government-issued photo identification.',
          'Submitted IACRA application and FTN.',
          'Applicable U.S. Agent for Service designation confirmation, if required.',
        ], 'If applying through the Part 61 pilot pathway:'),
      ] },
      { title: 'Attend your in-person appointment', parts: [
        list([
          'Original FAA pilot certificate.',
          'Original valid government-issued photo ID.',
          'Flight review documentation.',
          'FAA initial training course completion certificate.',
          'Access to your own IACRA account.',
          `${processingFee('remote')}.`,
        ], 'Please bring:'),
        text('If all requirements are met, the application will be processed and the applicable Temporary Remote Pilot Certificate issued.'),
      ] },
      { title: 'Maintain your Remote Pilot Certificate privileges', parts: [
        text('The **Remote Pilot Certificate does not expire**. To exercise the privileges of the certificate, meet the applicable aeronautical knowledge recency requirements under § 107.65 **every 24 calendar months**.'),
        text('FAA recurrent online training is available without an examiner appointment. Aircraft registration, Remote ID, airspace authorizations and operating requirements are separate from pilot certification.'),
      ] },
    ],
    references: [...remotePilotRegulations, droneGuide, faaSafety, iacra],
  },
  night: {
    title: 'Night Flight Limitation Removal',
    appointment: 'In-person appointment required',
    regulation: { ...nightRegulation, label: '14 CFR § 61.110' },
    intro: 'This service is intended for eligible pilots whose FAA pilot certificate bears a “Night Flying Prohibited” limitation issued under the provisions of § 61.110.',
    steps: [
      { title: 'Confirm the basis of your existing limitation', parts: [
        text('Provide a copy of your **pilot certificate showing the exact limitation** and tell me the circumstances under which it was issued.'),
        list([
          'The night-training exception for applicants who reside and receive flight training in Alaska.',
          'Certain private pilot applicants in gyroplanes, powered parachutes and weight-shift-control aircraft who have not completed applicable night-training requirements.',
        ], 'Section 61.110 includes:'),
        text('The correct training requirements depend on your aircraft category and class and the regulatory basis for the limitation. Contact me to confirm eligibility and applicable examiner authority before scheduling your appointment.'),
      ] },
      { title: 'Complete the applicable night flight training', parts: [
        text('Complete the night flight training requirements appropriate to your certificate and aircraft rating with an authorized instructor.'),
        text('For example, private pilot airplane applicants who received the Alaska night-training exception must complete the applicable night-training requirements in § 61.109(a)(2) or (b)(2):'),
        list([
          '**At least three hours of night flight training** in the applicable airplane class.',
          '**One night cross-country flight** covering more than 100 nautical miles total distance.',
          '**Ten takeoffs and ten full-stop landings at night**, with a traffic pattern flown for each landing.',
        ]),
        text('Other aircraft categories and classes have different night-experience requirements. Refer to the appropriate subsection of § 61.109.'),
        callout('For those who received the Alaska exception, § 61.110(b) requires completion of the appropriate training **within 12 calendar months after certificate issuance**. After that period, the certificate becomes invalid for use until the training requirement is satisfied.'),
      ] },
      { title: 'Obtain the appropriate instructor endorsement', parts: [
        text('Request an **endorsement in your logbook or training record** from an authorized instructor verifying that you completed the applicable night-training requirements.'),
        text('The endorsement should reference the applicable regulatory provision, aircraft category and class, and identify the completed training. Provide the supporting signed flight training entries, including the night training time, cross-country details and qualifying takeoffs and landings.'),
      ] },
      { title: 'Complete your IACRA application', parts: [
        link(iacra),
        list(['Start a New Application.', '**Administrative Action**.', '**Remove Limitation without a Practical Test**.'], 'Log into IACRA and select:'),
        text('Identify the exact existing limitation to be removed and the affected rating. Submit your application and provide your FTN and application ID for review.'),
        text('If IACRA does not support your particular case, contact me before completing a paper application.'),
      ] },
      { title: 'Attend your in-person appointment', parts: [
        list([
          '**Original FAA pilot certificate displaying the night-flying limitation**.',
          'Government-issued photo identification.',
          'Applicable medical certificate or other medical qualification documentation, if relevant.',
          'Original pilot logbook or copies of the applicable signed electronic training records.',
          '**Authorized instructor endorsement** verifying completion of the applicable night training.',
          'Supporting training entries.',
          'Access to your own IACRA account.',
          `${processingFee('night')}.`,
        ], 'Please bring:'),
        text('Provided your documentation establishes compliance with the applicable requirements, the limitation may be removed and a revised Temporary Airman Certificate issued. An additional practical test is not ordinarily required for removal under § 61.110 when the applicable training and documentation requirements have been met.'),
      ] },
    ],
    closing: [callout('**Do not exercise night-flight privileges** until the applicable certificate limitation has been removed. Separately, ensure that you satisfy applicable night passenger-carrying currency requirements under § 61.57(b).')],
    references: [nightRegulation, nightTraining, iacra],
  },
};
