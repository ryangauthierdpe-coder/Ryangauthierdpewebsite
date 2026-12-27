import { ADMINISTRATIVE_FEES } from '../supabase/functions/server/bae-services';
import { CFR_SECTION, DRS, IACRA, publicationLink, USAS_FAQ, USAS_PORTAL } from '../official-references';
import { INITIAL_FOI_AUTHORIZATION, KNOWLEDGE_RETEST_AFTER_FAILURE } from '../instructor-testing';

type Reference = { label: string; href: string };
type Part =
  | { kind: 'text' | 'callout' | 'quote'; text: string }
  | { kind: 'list'; items: string[]; label?: string; ordered?: boolean }
  | { kind: 'table'; headers: [string, string]; rows: [string, string][] }
  | { kind: 'disclosure'; label: string; parts: Part[] }
  | { kind: 'link'; reference: Reference };

export type AdminChecklist = {
  reviewKey?: string;
  title: string;
  intro: string;
  regulation: Reference | Reference[];
  steps: { title: string; parts: Part[] }[];
  closing?: Part[];
  references: Reference[];
};

const rule = (section: string): Reference => ({
  label: `14 CFR § 61.${section}`,
  href: CFR_SECTION(`61.${section}`),
});
const iacra = { label: 'IACRA', href: IACRA };
const foreignVerification = publicationLink('foreign-license-verification', 'FAA Foreign License Verification Instructions');
const usas = { label: 'FAA U.S. Agent for Service Portal', href: USAS_PORTAL };
const usasFaq = { label: 'U.S. Agent for Service FAQ', href: USAS_FAQ };
const mcn = publicationLink('military-competency');
const text = (value: string): Part => ({ kind: 'text', text: value });
const callout = (value: string): Part => ({ kind: 'callout', text: value });
const quote = (value: string): Part => ({ kind: 'quote', text: value });
const link = (reference: Reference): Part => ({ kind: 'link', reference });
const list = (items: string[], label?: string): Part => ({ kind: 'list', items, label });
const processingFee = (id: keyof typeof ADMINISTRATIVE_FEES) => `**$${ADMINISTRATIVE_FEES[id].toLocaleString('en-US')} processing fee**`;
const ipl = publicationLink('ac-61-135', 'FAA–TCCA Conversion Guidance');
const tipl = publicationLink('faa-easa-tipl');
const paper8710 = publicationLink('8710-1', 'FAA Form 8710-1');
const testingMatrix = publicationLink('knowledge-testing-matrix');
const order = (section: string, id: string, paragraphs: string): Reference => ({
  label: `FAA Order 8900.1, ${section} — ${paragraphs}`,
  href: `${DRS}/browse/excelExternalWindow/${id}`,
});
const identityOrder = order('Vol. 5, Ch. 1, Sec. 3', 'DRSDOCID194144483220250902164802.0001', '¶ 5-55A');
const bilateralOrder = (paragraphs: string) => publicationLink('order-8900-1-5-2-23', `FAA Order 8900.1, Vol. 5, Ch. 2, Sec. 23 — ${paragraphs}`);
const bilateralReferences = [rule('71'), paper8710, foreignVerification, testingMatrix, iacra, usas];
const appointmentId = 'Original, current government-issued photo identification. Bring supplemental documentation if needed to show your signature or, when it differs from your mailing address, your actual residential address.';
const agentForService = 'If you have a foreign address and no U.S. physical address of record with the FAA, designate a U.S. agent for service under 14 CFR Part 3, Subpart C.';
const sharedPart61References = [identityOrder, usas];
const regulations = (...sections: string[]): Reference[] => sections.map(section => ({
  label: `§ ${section}`,
  href: CFR_SECTION(section),
}));
const instructorRegulations = regulations('61.197', '61.199');
const groundRegulations = regulations('61.213', '61.215', '61.217');
const remotePilotRegulations = regulations('107.61', '107.63', '107.65');
const [nightRegulation, nightTraining] = regulations('61.110', '61.109');
const faaSafety = { label: 'FAASTeam', href: 'https://www.faasafety.gov/' };
const droneGuide = publicationLink('remote-pilot', 'FAA Remote Pilot Certification Guide');

export const foreignBilateralChecklists: AdminChecklist[] = [
  {
    reviewKey: 'foreign-canada',
    title: 'Canadian Pilot Certificate Conversion — §61.71(c), FAA–TCCA IPL',
    intro: 'The FAA–Transport Canada bilateral agreement lets eligible Canadian license holders obtain a standalone FAA Private, Commercial, or Airline Transport Pilot Certificate. Eligible airplane class ratings, instrument ratings, and certain type ratings may also be converted. See AC 61-135A, Change 1, and FAA Order 8900.1, Volume 5, Chapter 2, Section 23, paragraphs 5-2-23-21 through 5-2-23-29.',
    regulation: { ...rule('71'), label: '14 CFR § 61.71(c)' },
    steps: [
      { title: 'Determine Eligibility', parts: [list([
        '**Canadian license:** Hold a valid TCCA-issued license with the appropriate ratings. A license issued solely on the basis of another country’s license is not eligible.',
        '**English proficiency:** Hold the applicable TCCA English proficiency endorsement and meet FAA English language requirements.',
        '**Age:** At least 17 for Private Pilot, 18 for Commercial Pilot, or 23 for ATP.',
        '**FAA medical:** For pilot certificate issuance, hold at least a valid third-class FAA medical. An instrument rating or airplane type rating converted on its own does not require a medical; a helicopter type rating conversion requires at least an FAA third-class medical. A higher class may be required to exercise commercial or ATP privileges.',
        '**Commercial airplane experience:** Document at least 250 hours of flight time and PIC experience in each airplane class sought. Hold the applicable Canadian ratings, including a landplane rating.',
        '**ATP conversion:** Hold the appropriate Canadian ATPL, document applicable PIC experience, and provide the ATP CTP graduation certificate for multiengine ATP knowledge testing when required.',
        '**Aircraft ratings and limitations:** An expired Canadian rating can be considered if otherwise eligible; the license cannot be under suspension or revocation. For type rating conversion, the type must be equivalent in both countries and tested in Canada. SIC-only and experimental aircraft type ratings do not qualify. Contact Ryan about night qualifications or unusual cases.',
      ])] },
      { title: 'Complete FAA License Verification', parts: [
        { kind: 'list', ordered: true, items: [
          'Create an **IACRA** account and obtain an **FTN** if you do not already have one.',
          'Submit **AC 8060-71** through IACRA, preferably at least 90 days before your intended appointment.',
          'Include legible copies of your Canadian license, ratings, and Canadian medical certificate or endorsement for verification. If applying for a medical-exempt rating only and you have no Canadian medical to submit, check with Ryan before requesting verification.',
          'Select **Boston FSDO (EA-61)** if you plan to meet with Ryan.',
          'Complete any additional Transport Canada verification procedures.',
          'Obtain the **FAA Verification of Authenticity letter** and check its expiration date.',
        ] },
        text('If your letter identifies a different FSDO, contact Ryan before booking.'),
      ] },
      { title: 'Complete the Applicable Knowledge Examinations', parts: [
        text('Bring valid passing Airman Knowledge Test Reports for the certificate and ratings requested. Confirm acceptable codes before paying for a test.'),
        { kind: 'table', headers: ['Certification Sought', 'Applicable Airplane Knowledge Examination'], rows: [
          ['Private Pilot', '**PCP**; **PFB** if authorized for your application'],
          ['Commercial Pilot', '**CCP**'],
          ['ATP Single-Engine', '**ASC**, as applicable'],
          ['ATP Multiengine', '**ACM**, with ATP CTP prerequisite as applicable'],
          ['Instrument–Airplane', '**ICP**; **IFB** if authorized. Ask Ryan whether a qualifying **IRA** report can be accepted.'],
        ] },
        callout('**CCP alone does not qualify you for an FAA instrument rating.** For an instrument conversion you need a Canadian instrument rating in the appropriate group and must satisfy the applicable instrument knowledge requirement. **IFP is not accepted for this bilateral conversion.**'),
        text('Ask Ryan to review any older or alternative report before you pay for another examination. For IRA, ask whether a report from the preceding **24 calendar months** qualifies under FAA Order 8900.1, paragraph 5-2-23-27D(1)(d). The FAA matrix lists PFB and IFB for bilateral testing; confirm whether those codes apply to your conversion.'),
        text('A commercial airplane certificate issued without instrument privileges may prohibit carrying passengers for hire at night or on cross-country flights of more than 50 nautical miles.'),
        link(testingMatrix),
      ] },
      { title: 'Complete the Paper FAA Application', parts: [
        callout('**Do not start a standard IACRA pilot certificate application for this conversion.** Request foreign license verification in IACRA; bring a completed **paper FAA Form 8710-1** to the **in-person** conversion appointment.'),
        list([
          'Download the current paper FAA Form 8710-1 and select the certificate and ratings sought.',
          'Select the **IPL** checkbox in **Section I**.',
          'Complete **Section II**, including **Holder of Foreign License**, and applicable pilot experience fields in **Section III**.',
          'Bring the completed paper application for examiner review and signature processing.',
        ]), link(paper8710),
      ] },
      { title: 'Appointment Document Checklist', parts: [list([
        'Completed paper **FAA Form 8710-1** with **IPL** selected, your **FTN**, and a valid FAA Verification of Authenticity letter.',
        'Original Canadian pilot license and rating documents, and Canadian and FAA medical certificates where applicable.',
        'Existing FAA pilot certificate, if applicable, and applicable passing knowledge test reports.',
        'Logbooks and records supporting eligibility, total flight time, PIC experience by class, and relevant night or instrument qualifications. If converting a type rating, identify where it was tested in Canada.',
        'ATP CTP graduation certificate and U.S. Agent for Service confirmation, if applicable.',
        `${processingFee('foreign')}.`,
      ])] },
      { title: 'Certificate Issuance', parts: [
        text('An eligible conversion ordinarily does not require an additional FAA practical test. If all requirements are met, Ryan may issue a **temporary FAA airman certificate**, generally valid for up to 120 days.'),
        text('A standalone FAA certificate is distinct from a foreign-based certificate issued under § 61.75. Issuance does not establish flight review, passenger currency or instrument proficiency. Before exercising privileges, meet the applicable FAA medical, flight review, recent experience and operating requirements.'),
      ] },
    ],
    references: [ipl, bilateralOrder('¶¶ 5-2-23-25 through 5-2-23-29'), ...bilateralReferences, rule('56'), rule('57')],
  },
  {
    reviewKey: 'foreign-easa',
    title: 'European Pilot Certificate Conversion — §61.71(c), FAA–EASA TIP-L',
    intro: 'This pathway is governed by the FAA–EASA Technical Implementation Procedures—Licensing, Annex 3, and FAA Order 8900.1, Volume 5, Chapter 2, Section 23, paragraphs 5-2-23-9 through 5-2-23-13.',
    regulation: { ...rule('71'), label: '14 CFR § 61.71(c)' },
    steps: [
      { title: 'Determine Eligibility', parts: [list([
        '**Certificate level:** Eligible EU Part-FCL license holders can obtain a standalone FAA Private Pilot Certificate with applicable single-engine or multiengine land airplane ratings and eligible instrument-airplane privileges. A higher-level EU license does not convert directly into an FAA Commercial or ATP Certificate under this agreement.',
        '**Class ratings:** Hold valid applicable SEP or single-pilot MEP land ratings. Aircraft type ratings cannot substitute for these class ratings and are not transferable under this pathway.',
        '**Medical and language:** Hold valid applicable EU and FAA medical certificates, including at least an FAA third-class medical at application. Meet FAA English language proficiency requirements; an applicable EU Level 4 or higher endorsement may establish this.',
        '**AMEL:** Document applicable aeronautical experience under § 61.109(b).',
        '**Issuing country:** Contact Ryan if your license is from the United Kingdom, Switzerland, Norway, Iceland, or Liechtenstein. Do not assume the EU agreement applies. Switzerland has a separate bilateral procedure.',
      ])] },
      { title: 'Complete FAA Verification and Knowledge Examinations', parts: [
        text('Submit **AC 8060-71** via IACRA. Request verification of your EU license, ratings, and medical through the applicable aviation authority and obtain a valid FAA verification letter.'),
        list(['**Private Pilot:** PEP, or PFB if authorized for your application.', '**Instrument–Airplane:** IEP, or IFB if authorized for your application.']),
        text('If you are applying for both private pilot and instrument privileges at the same time, bring **both** valid passing reports. Check the current FAA testing matrix and ask Ryan to confirm the accepted codes before testing.'),
        link(testingMatrix),
      ] },
      { title: 'Complete the Flight Review and Applicable Flight Training', parts: [
        list([
          '**Flight review:** For initial FAA Private Pilot issuance, complete and document a satisfactory flight review under § 61.56 before the application is processed.',
          '**Night qualifications:** Bring an EU night rating or evidence of the applicable FAA night experience. Otherwise, a Night Flying Prohibited limitation may apply.',
          '**Instrument conversion:** Before the IPC, complete applicable acclimatization training in the United States, including its territories, with an FAA-authorized flight instructor who holds an instrument–airplane rating on their instructor certificate. The instructor determines the training needed for the § 61.65(c) areas of operation using the Instrument Rating–Airplane ACS.',
          '**Acclimatization exception:** After initial issuance of your EU Part-FCL IR(A), at least **50 hours** of airplane PIC time under IFR, or **10 hours** of airplane PIC time under IFR in the United States, can qualify you for an exception. Bring supporting flight records. If claiming credit for actual or simulated instrument time flown solely by reference to instruments, record that time and certify the entries with your signature.',
          '**Instrument proficiency check (IPC):** Complete a § 61.57(d) IPC in the United States with an FAA-authorized examiner or instructor, or an FAA aviation safety inspector, **before submitting your conversion application**. Bring the signed logbook endorsement. The IPC is required even if you qualify for the acclimatization exception.',
        ]),
        callout('European flight review and instrument requirements differ substantially from the Canadian conversion. The **$400 administrative processing fee** does not cover separate flight instruction or separately arranged flight evaluation services.'),
      ] },
      { title: 'Complete the Paper FAA Application', parts: [
        callout('For an in-person conversion appointment with Ryan, use the current **paper FAA Form 8710-1**. In **Section I**, enter **“EU TIP-L Conversion”** and the issuing country in **Specify Other**. **Do not select IPL**; it is for Canadian conversions.'),
        text('If using flight experience to qualify, bring the supporting logbook or other flight records and enter that experience in **Section III — Record of Pilot Time**.'),
        link(paper8710),
      ] },
      { title: 'Appointment Document Checklist', parts: [list([
        'Completed paper **FAA Form 8710-1**, **FTN**, and valid FAA Verification of Authenticity letter.',
        'Original current EU Part-FCL license and applicable class and instrument ratings.',
        'Current EU and FAA medical certificates.',
        'Existing FAA certificate, if applicable, and applicable passing knowledge test reports.',
        'Flight review and IPC endorsements, as applicable.',
        'Evidence of completed acclimatization training or supporting flight records for the exception, as applicable.',
        'Logbooks documenting applicable multiengine and night experience.',
        'U.S. Agent for Service confirmation, if applicable.',
        `${processingFee('foreign')}.`,
      ])] },
    ],
    references: [tipl, bilateralOrder('¶¶ 5-2-23-11 and 5-2-23-13'), ...bilateralReferences, rule('56'), rule('57'), rule('65'), rule('109')],
  },
];

export const adminChecklists: Readonly<Partial<Record<string, AdminChecklist>>> = {
  foreign: {
    title: 'Foreign-Based Private Pilot Certificate — §61.75',
    intro: 'This service is for applicants with a valid pilot license issued by an ICAO Member State at or above the equivalent of U.S. private pilot level. A surrendered, expired, suspended or revoked license cannot be used. The FAA certificate includes eligible ratings and remains subject to the limitations of the underlying foreign license.',
    regulation: rule('75'),
    steps: [
      { title: 'Obtain FAA Verification of Your Foreign License', parts: [
        list([
          'Create an IACRA account and obtain your **FAA Tracking Number (FTN)**.',
          'Submit a **Foreign License Verification request** through IACRA.',
          'Provide a legible copy of your **foreign pilot license**, including all pages containing relevant ratings, privileges or limitations.',
          'Include your **foreign medical certificate or endorsement** when required to establish the validity of the license, or if requesting verification of that medical.',
          'Complete any additional verification procedures required by the civil aviation authority that issued your license.',
        ]),
        text('The FAA coordinates verification directly with your foreign aviation authority. Allow approximately **45–90 days**. The letter generally remains valid for **six months** unless the underlying license expires sooner or the issuing authority specifies a shorter period.'),
        link(iacra), link(foreignVerification),
      ] },
      { title: 'Complete Your FAA Pilot Certificate Application in IACRA', parts: [
        callout('Complete the **separate Foreign-Based Private Pilot application in IACRA** for this pathway, as applicable. These instructions do not apply to bilateral conversions.'),
        list([
          'Application Type: **Pilot**',
          'Pilot Certification: **Private Pilot**',
          'Certificate Basis: **Foreign-Based**',
          'Regulation: **CFR 61**',
          'Application Purpose: **Original** (for initial issuance)',
        ], 'Select Start a New Application and choose:'),
        text('Complete each applicable section, verify the information and submit the application. Notify Ryan once submitted and provide your FTN and application ID using the review instructions he provides.'),
        text('If you already hold a standalone FAA pilot certificate other than a student pilot certificate, consult Ryan before pursuing § 61.75 certification; a new foreign-based certificate generally cannot be issued while you retain the standalone certificate. Also check with Ryan before applying for a replacement or additional rating.'),
      ] },
      { title: 'Prepare Documentation for Preliminary Review', parts: [
        list([
          '**FAA Tracking Number (FTN)** and submitted **IACRA application ID**.',
          'Valid **FAA Verification of Authenticity letter**.',
          'Current **foreign pilot license** with rating and validity information.',
          'Current medical documentation. If the issuing authority requires a foreign medical or endorsement to keep your license valid, an FAA medical alone is not sufficient. Otherwise, bring either an acceptable current foreign medical or an FAA Part 67 medical.',
          'Existing FAA pilot certificate, if applicable.',
          'English-language documents or official English transcriptions of the foreign license and medical certificate, authenticated by the issuing aviation authority when applicable.',
          'If requesting instrument privileges under § 61.75(d), bring the passing **Instrument Rating Foreign Pilot (IFP) knowledge test report**. The test must have been passed within the **24 months preceding the month of application**, and your foreign license must authorize the applicable instrument privileges.',
          'Confirmation of U.S. Agent for Service designation, if required.',
        ]),
        text('A U.S. Agent for Service address does not replace your own residential address in IACRA.'),
      ] },
      { title: 'Attend Your In-Person Appointment', parts: [
        list([
          '**Original foreign pilot license** and applicable rating documentation.',
          '**Original applicable medical certificate or endorsement**.',
          '**FAA Verification of Authenticity letter**.',
          'Existing FAA pilot certificate, if applicable.',
          'Applicable knowledge test report, authenticated English translations when required, and supporting documents.',
          'Access to your own IACRA account to complete certification.',
        ], 'Bring to your appointment:'),
        text('Allow approximately 30 minutes for the appointment.'),
      ] },
      { title: 'Receive the Certificate and Prepare to Exercise Privileges', parts: [
        text('If your application and documentation are in order, a **Temporary Airman Certificate** may be issued at the conclusion of the appointment.'),
        text('This is not a standalone bilateral conversion. Keep your **underlying foreign license valid**, comply with the privileges and limitations of both certificates, maintain required medical eligibility, and have the foreign license in your personal possession or readily accessible in the aircraft when exercising these privileges.'),
        text('Before acting as pilot in command, satisfy applicable FAA flight review and recent experience requirements, including §§ 61.56 and 61.57.'),
      ] },
    ],
    references: [rule('75'), order('Vol. 5, Ch. 2, Sec. 14', 'DRSDOCID136030338320250903162124.0001', '¶¶ 5-593, 5-594, 5-596 and 5-599'), rule('56'), rule('57'), iacra, foreignVerification, testingMatrix, usas, usasFaq],
  },
  sic: {
    title: 'Second-in-Command (SIC) Type Rating',
    intro: 'This service provides for issuance of an aircraft type rating limited to SIC privileges after completion of the applicable aircraft-specific qualification training. No additional practical test is required for issuance of the SIC Privileges Only rating when the requirements are met.',
    regulation: rule('55'),
    steps: [
      { title: 'Complete Your IACRA Application', parts: [
        list([
          'Select your current applicable pilot certificate level.',
          'Select **Standard**.',
          'Select **CFR 61** (Completion of Required Test), when applicable.',
          'Select **Second In Command**.',
          'Select the appropriate FAA aircraft type designation.',
          'Complete and submit the application.',
        ], 'Start a new Pilot application:'),
        callout('Select “**Second In Command**,” not “Added Type Rating.” The FAA type rating designation may differ from the manufacturer’s marketing name or individual aircraft model.'),
        text('Provide your **FTN and IACRA application ID** for review. Ensure the person who provided the training or an appropriately qualified management official completes the required **instructor recommendation** on the application.'),
      ] },
      { title: 'Prepare Your Pilot Documentation', parts: [
        list([
          'Copy of **both sides of your current FAA pilot certificate**.',
          'Valid government-issued **photo identification**.',
          'Current **FAA medical certificate**, as applicable.',
          '**Pilot logbook or applicable training records**.',
          'Date of completion of your SIC training.',
          'Aircraft make and model and applicable FAA type rating designation.',
        ]),
        text('You must hold at least the appropriate private pilot certificate with applicable category and class ratings, plus the appropriate instrument rating or privileges for IFR operations. If your FAA certificate was issued under § 61.75, request FAA verification of the underlying foreign license and contact Ryan before applying.'),
      ] },
      { title: 'Document Your Aircraft-Specific Training', parts: [
        text('Use the pathway that matches your records. For **either pathway**, document completion in the specific aircraft type within the **12 calendar months before the month of application**.'),
        text('**Familiarization — § 61.55(d):** Document the ground and flight items below under § 61.55(b). Identify CRM, the full-stop landings and applicable practical engine-out exercises in the records.'),
        list([
          'Powerplant, equipment and aircraft systems.',
          'Aircraft performance and operating limitations.',
          'Normal, abnormal and emergency procedures.',
          'Applicable aircraft flight manual.',
          'Aircraft placards and markings.',
        ], 'Ground Training'),
        list([
          '**Three takeoffs and three full-stop landings** as sole manipulator of the controls.',
          '**Engine-out procedures and practical engine-out maneuvering** while performing PIC duties, as applicable.',
          '**Crew Resource Management (CRM)** training.',
        ], 'Flight Training'),
        text('**Approved operator training or checking — § 61.55(e):** Provide records of the applicable approved SIC training program, proficiency check or competency check under Part 91 Subpart K, Part 125 or Part 135, plus the required endorsement. You do not need to document the separate familiarization items above. Part 121 training alone does not qualify under § 61.55(e). Check with Ryan before scheduling to confirm who can process your operator-based application.'),
        text('A qualifying competency check may be documented by a company letter signed by a qualified management official that identifies the operator and date the check was completed. It does not need to appear separately in your personal logbook.'),
        text('If you used a simulator, include the simulator and approved course documentation. For initial qualification completed entirely in a flight simulator, document **one takeoff and one landing in an aircraft of the same type** under § 61.55(j), unless you completed a qualifying Part 121 proficiency check or a Part 91 Subpart K, Part 125 or Part 135 competency check in that type. The Part 121 exception is to the aircraft takeoff and landing requirement only, not a basis to qualify under § 61.55(e).'),
      ] },
      { title: 'Obtain the Required Logbook Endorsement', parts: [
        text('The trainer or qualified management official must sign the training records and provide the required endorsement in accordance with § 61.55(d)(2) or (e)(2).'),
        quote('“[Applicant’s Name and Pilot Certificate Number] has demonstrated the skill and knowledge required for the safe operation of the [Type of Aircraft], relevant to the duties and responsibilities of a second in command.”'),
        text('A qualified management official may be the Chief Pilot, Director of Training, Director of Operations or someone in an equivalent management position within the organization that provided the training who can verify its completion.'),
        text('For electronic records, bring complete printed copies with the required signatures. Do not crop logbook pages in a way that omits signatures or training details.'),
      ] },
      { title: 'Attend Your In-Person Appointment', parts: [
        list([
          'Current FAA pilot certificate.',
          'Applicable medical certificate.',
          appointmentId,
          '**Original logbook and training records**, or signed printed copies of electronic records.',
          'Required **SIC endorsement**.',
          'Completed and signed FAA Form 8710-1/IACRA application with the instructor recommendation.',
          'Access to your own IACRA account.',
          agentForService,
          `${processingFee('sic')}. Cash is preferred; Venmo is also accepted.`,
        ], 'Once the application and records have been reviewed, bring:'),
        text('Allow approximately 20–30 minutes. If you meet the eligibility requirements, the temporary certificate will reflect the applicable type rating with SIC-only privileges. Issuance does not replace applicable currency, recurrent training or operator qualification requirements.'),
      ] },
    ],
    references: [rule('55'), order('Vol. 5, Ch. 2, Sec. 22', 'DRSDOCID138349891220250903162416.0001', '¶¶ 5-2-22-7 and 5-2-22-9'), rule('51'), iacra, foreignVerification, ...sharedPart61References],
  },
  military: {
    title: 'Military Competency Certification',
    intro: 'Eligible current and former U.S. military pilots may obtain FAA Commercial Pilot certification and applicable aircraft category, class, instrument and type ratings based on documented military qualifications.',
    regulation: rule('73'),
    steps: [
      { title: 'Complete the Applicable Knowledge Test', parts: [
        text('For original Commercial Pilot issuance under § 61.73, pass the **Military Competence Non-Category (MCN)** knowledge test within the **24 calendar months preceding the month of application**.'),
        list([
          'Register for IACRA and obtain your FTN before scheduling the knowledge test.',
          'Retain your passing **Airman Knowledge Test Report**.',
          'If you already hold an FAA pilot certificate and seek additional ratings, contact Ryan before scheduling a test to determine whether another knowledge test is required.',
        ]),
        link(mcn),
      ] },
      { title: 'Complete Your IACRA Application', parts: [
        list([
          'Application Type: **Pilot**',
          'Certificate: **Commercial Pilot**',
          'Standard/Restricted: **Standard**',
          'Basis/Regulation: **Military Competency**',
          'Application Purpose: **Original**',
        ], 'For initial Commercial Pilot certification, select Start a New Application and choose:'),
        text('Complete each applicable section and identify the category, class, instrument and type ratings requested. Verify that aircraft designations and aeronautical experience entries are accurate and supported by official military documentation.'),
        text('Submit the application and provide your FTN and application ID for review. If adding ratings to an FAA certificate, use the appropriate additional-rating pathway.'),
        text('If applying for both a pilot and a flight instructor certificate, submit a separate application for each.'),
      ] },
      { title: 'Prepare Supporting Military Documentation', parts: [
        list([
          '**Official orders, designation orders or other official service records** establishing current or former military pilot status.',
          'Military undergraduate pilot training graduation documentation and pilot qualification or designation certificate, such as a Naval Aviator designation or service equivalent.',
          'Official **military pilot proficiency check and instrument proficiency check records**.',
          '**Aircraft-specific qualification, checkout or designation records**, including applicable category, class and type.',
          'Official **military flight records or military logbook summaries** substantiating flight experience for each requested rating. Personal logbooks may supplement, but not replace, official military records.',
          'Passing **MCN or MCI knowledge test report**, as applicable.',
          'Copy of any existing FAA pilot certificate.',
        ]),
        callout('Under § 61.73(b)(3), support the rating with the applicable official military pilot and instrument proficiency check for that kind of aircraft, or documented evidence of **at least 10 hours of military pilot time** in the applicable category, class and type, as appropriate. The underlying military pilot qualification and documentation requirements still apply.'),
        text('Former military pilots should provide applicable official separation, retirement or service-status records if needed to establish military pilot status.'),
        text('Under § 61.73(a), you are not eligible through military competency if you were removed from military flying status for lack of proficiency or for disciplinary action involving aircraft operations while on active flying status.'),
        { kind: 'disclosure', label: 'Table 5-5 — Acceptable Records for Various Armed Services', parts: [
          text('Use these examples to identify the official records that apply to your service and the certificate or rating you seek. You do not need every form listed.'),
          { kind: 'table', headers: ['Service', 'Examples of Official Records'], rows: [
            ['U.S. Air Force', 'Aeronautical orders awarding Pilot, Senior Pilot or Command Pilot status; AF Form 8 (Certificate of Aircrew Qualification); AF Form 942 (Record of Evaluation); or an applicable AFMAN 11-202v2 memorandum.'],
            ['U.S. Army', 'Aeronautical orders awarding the Army, Senior or Master Aviator Badge; DA Form 759 (flight hours); DA Form 7120 (Commander’s Task List); DA Form 7122 (Crew Member Training Record); or an instructor pilot or instrument examiner course diploma referencing DA Form 1059.'],
            ['U.S. Coast Guard', 'OPNAV 3710/31 (Aviators Flight Log Book). Look under “Qualification and Achievements” for instrument qualification.'],
            ['U.S. Marine Corps and U.S. Navy', 'OPNAV 3710/2 (NATOPS Instrument Rating Request), 3710/7 (NATOPS Evaluation Report), 3760/31 (Aviators Flight Log Book), or 3760/32 (NATOPS training/qualification jacket). For instructor or examiner designation, a squadron commander’s signed NATOPS designation letter can document that designation.'],
          ] },
        ] },
      ] },
      { title: 'Document Each Instrument or Type Rating Requested', parts: [
        list([
          'Successful completion of a **military instrument proficiency check** in the aircraft category sought.',
          'Official documentation of military qualification to **conduct instrument flight on Federal airways** in the aircraft category sought.',
        ], 'Instrument Ratings — document both:'),
        text('If seeking both Instrument Airplane and Instrument Helicopter, provide qualification documentation for each. An intermediate stage check or instrument training alone may not establish final instrument qualification; provide the final qualification or proficiency evaluation record.'),
        list([
          'Provide official qualification and flight experience records for the actual military aircraft flown.',
          'Do not substitute a similar civilian aircraft designation when reporting military experience.',
        ], 'Aircraft Type Ratings'),
        text('The FAA must have assigned a comparable civilian type designation. The applicable civilian type rating will be determined during review.'),
      ] },
      { title: 'Prepare Flight Instructor Documentation, if applicable', parts: [
        list([
          'Appropriate FAA Commercial Pilot or ATP certificate and instrument privileges.',
          'Official orders or records showing military instructor pilot or pilot examiner designation or qualification for the rating sought.',
          'Official records of instructor pilot or pilot examiner course completion and the resulting qualification in an appropriate manned aircraft.',
          'Official record of a passed instructor pilot or pilot examiner proficiency check in a manned aircraft appropriate to the rating sought. For an instructor instrument rating, document the instrument instructor designation or authority to evaluate instrument proficiency.',
          'Passing **Military Competence Instructor (MCI)** report from the **24 calendar months preceding the month of application**, unless you already hold an FAA Part 61 Subpart H flight instructor certificate. A sport-only instructor certificate does not waive the MCI for an added rating under § 61.73(g). The MCI replaces the FOI and other instructor knowledge tests for this pathway.',
        ], 'For military instructor pilots or military pilot examiners applying under § 61.73(g):'),
        text('Contact Ryan first to confirm the pathway for initial issuance, additional ratings or reinstatement.'),
      ] },
      { title: 'Attend Your Final Certification Appointment', parts: [
        text('Once your IACRA application and documents have been reviewed, Ryan can arrange the appointment. Eligible applications may be processed via Zoom under applicable FAA RT procedures.'),
        list([
          'Approximately 20–30 minutes available.',
          appointmentId,
          'Existing FAA pilot certificate, if applicable.',
          'Original or official supporting documentation available for verification.',
          'Access to your own IACRA account.',
          agentForService,
          `${processingFee('military')}, payable at the appointment. Venmo or credit card is accepted for RT appointments.`,
        ]),
        text('For an RT appointment, use a device with a working camera, microphone, reliable internet connection and access to IACRA.'),
        text('An FAA medical certificate is not required for issuance under § 61.73. If eligible, you may receive a Temporary Airman Certificate to print and sign. Before exercising privileges, satisfy applicable flight review, proficiency, medical and recent experience requirements.'),
      ] },
    ],
    closing: [callout('Special circumstances: Foreign military pilots are subject to different eligibility requirements under § 61.73(c). Foreign military flight training in the United States alone does not establish eligibility. Contact Ryan for review before taking a knowledge test or incurring other expenses.')],
    references: [rule('73'), order('Vol. 5, Ch. 2, Sec. 15', 'DRSDOCID106115130120250902172733.0001', '¶¶ 5-618 through 5-620, 5-623 and Table 5-5'), mcn, testingMatrix, iacra, ...sharedPart61References],
  },
  'cfi-renewal': {
    title: 'Flight Instructor Recent Experience / Renewal',
    regulation: instructorRegulations,
    intro: 'Flight instructor certificates issued under the current FAA rules no longer carry an expiration date. However, flight instructors must continue to establish recent experience every 24 calendar months to exercise their instructor privileges. This service assists eligible instructors with documenting recent experience or applicable administrative reinstatement of instructor privileges.',
    steps: [
      { title: 'Determine Your Recent Experience End Date', parts: [
        list([
          'Verify your **current recent experience end date** through your FAA records.',
          'If you hold an older flight instructor certificate that displays an expiration date, provide that date.',
          'Contact me well before the end of your current period to allow sufficient time for documentation review and processing.',
        ]),
        text('Under § 61.197(a)(3), completing a qualifying recent experience activity during the last month of your current period or the three calendar months preceding it allows you to retain the same recurring month.'),
        text('For example, an instructor whose recent experience ends in August can normally complete the qualifying activity during May, June, July or August and retain August as the recurring end month.'),
      ] },
      { title: 'Identify Your Basis for Establishing Recent Experience', parts: [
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
        ], 'Practical Test Recommendation Record — § 61.197(b)(2)(i)'),
        list([
          'Documentation of your qualifying position and service during the preceding 24 calendar months, such as chief flight instructor, company check pilot, check airman, qualifying Part 121 or Part 135 instructor, or regular pilot evaluator. Include an official letter identifying your position, dates of service and responsibilities.',
          'If qualifying through **regular pilot evaluation**, include relevant company manual excerpts describing those duties. Have a management official sign the supporting letter on company letterhead and attest to the evaluation duties you performed.',
          'Routine Part 61 or Part 141 flight instruction, including training student pilots, does not qualify as regular pilot evaluation.',
        ], 'Qualifying Professional Duties — § 61.197(b)(2)(ii)'),
        text('Certain duties-based applications may require additional FAA review or processing through the Flight Standards District Office. Contact me to confirm the appropriate pathway.'),
        list([
          'Official **U.S. military instructor pilot or examiner qualification documentation**.',
          'Official **proficiency check record** identifying the aircraft and date of completion within the preceding 24 calendar months.',
          'Additional military rating documentation, if applicable.',
        ], 'Military Instructor Pilot or Pilot Examiner — § 61.197(b)(2)(iv)'),
        list([
          'Evidence of applicable flight instructor recent experience.',
          'Evidence that you completed **at least one WINGS phase** during the previous 12 calendar months.',
          'Records showing **at least 15 qualifying WINGS flight activities** involving evaluation of **at least five different pilots** within the preceding 24 calendar months.',
          'Supporting pilot logbook endorsements and WINGS activity validation records.',
        ], 'FAA WINGS Activity — § 61.197(b)(2)(v)'),
        text('A successful flight instructor practical test for an existing or additional instructor rating is also an eligible recent experience method under § 61.197(b)(1). This administrative service does not include administering a practical test.'),
      ] },
      { title: 'Complete Your IACRA Application', parts: [
        link(iacra),
        list([
          'Application Type: **Instructor**.',
          'Certification: **Flight Instructor**.',
          '**Standard**, when applicable.',
          'The appropriate basis for recency: **FIRC**, **Activities**, **Duties and Responsibilities**, **Military Competency**, or **WINGS**.',
          'Application Purpose: **Recency**.',
        ], 'Log into IACRA and start a new application. Select:'),
        text('Complete and submit the application. Provide your FAA Tracking Number (FTN), application ID, and supporting documentation to me for preliminary review.'),
      ] },
      { title: 'If Your Recent Experience Has Already Lapsed', parts: [
        text('You **may not exercise flight instructor privileges** until they are properly reinstated.'),
        list([
          'If **three calendar months or less** have elapsed since the last month of your recent experience period, you may be eligible for administrative reinstatement after completing an approved FIRC under § 61.199(a)(1).',
          'Beyond that period, reinstatement generally requires a flight instructor practical test.',
          'Military instructor pilots and pilot examiners may qualify through the separate provisions of § 61.199(a)(3), based on qualifying military records from within the preceding six calendar months.',
        ]),
        text('Please contact me before submitting a reinstatement application. Certain military applications and other exceptional cases may require a paper FAA Form 8710-1 and an in-person meeting rather than RT.'),
        callout('Important: The three-month reinstatement period is **not an extension of your authority to provide flight instruction**.'),
      ] },
      { title: 'Final Appointment', parts: [
        list([
          'Current FAA flight instructor certificate.',
          'FAA pilot certificate, including applicable ratings.',
          appointmentId,
          'Current recent experience end date or previous certificate expiration date.',
          'Applicable FIRC certificate, recommendation history, military records, WINGS records, or other qualifying supporting documents.',
          'Access to your own IACRA account.',
          agentForService,
          `${processingFee('cfi-renewal')}, payable at the appointment.`,
        ], 'Please have available:'),
        text('Eligible electronic applications may be completed via Zoom. Paper applications or cases requiring additional identity verification must be handled in person.'),
        text('Following successful processing, verify and retain your updated FAA recent experience information. Ensure you continue to comply with all applicable instructor privilege requirements.'),
      ] },
    ],
    references: [...instructorRegulations, order('Vol. 5, Ch. 2, Sec. 11', 'DRSDOCID186536780820250903161338.0001', '¶¶ 5-502 and 5-504C'), publicationLink('ac-61-65', undefined, true), iacra, ...sharedPart61References],
  },
  'ground-instructor': {
    title: 'Ground Instructor Certification',
    regulation: groundRegulations,
    intro: 'This service provides for the issuance of an FAA Ground Instructor Certificate or the addition of ground instructor ratings based on completion of the applicable FAA knowledge tests.',
    steps: [
      { title: 'Determine the Rating You Are Requesting', parts: [
        list([
          '**Basic Ground Instructor (BGI):** Ground instruction relating to sport, recreational and private pilot certificates and associated privileges.',
          '**Advanced Ground Instructor (AGI):** Ground instruction across applicable Part 61 certificates and ratings, other than instrument-rating-specific instruction.',
          '**Instrument Ground Instructor (IGI):** Ground instruction relating to instrument ratings and the ground portion of instrument proficiency checks.',
        ]),
        text('A Ground Instructor Certificate does not require you to hold a pilot certificate, flight instructor certificate, or medical certificate. **No practical test is required** for issuance.'),
        text('Applicants must be at least 18 years old and meet the applicable English language requirements.'),
      ] },
      { title: 'Complete the Applicable FAA Knowledge Tests', parts: [
        list([
          '**Fundamentals of Instructing (FOI)**, unless exempt under § 61.213(b).',
          '**Basic Ground Instructor (BGI)**, if applying for that rating.',
          '**Advanced Ground Instructor (AGI)**, if applying for that rating.',
          '**Instrument Ground Instructor (IGI)**, if applying for that rating.',
        ]),
        text('The FOI requirement does not apply to applicants who already hold an FAA ground instructor or flight instructor certificate, hold an eligible teaching certificate authorizing instruction at seventh-grade level or above, or are employed as a teacher at an accredited college or university.'),
        text('An emergency teaching certificate does not substitute for the FOI test. If you qualify for an exemption, bring supporting documentation. If you previously passed the FOI test, you do not need to retake it; bring your passing report.'),
        text(INITIAL_FOI_AUTHORIZATION),
        text(KNOWLEDGE_RETEST_AFTER_FAILURE),
        text('If you intend to obtain both AGI and IGI ratings, consider completing both knowledge tests before initiating certification. The two ratings can generally be processed together on one IACRA application.'),
      ] },
      { title: 'Complete Your IACRA Application', parts: [
        link(iacra),
        list([
          'Application Type: **Instructor**.',
          'Certification: **Ground Instructor**.',
          '**Standard**.',
          '**CFR 61 – Completion of Required Test**.',
          '**Original Issuance**, or **Added Category** if you already hold a ground instructor certificate.',
        ], 'Log into IACRA and select:'),
        text('Select the rating or ratings sought and complete the application. Submit it and provide your FTN and application ID.'),
      ] },
      { title: 'Provide Documentation for Review', parts: [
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
      { title: 'Final Appointment', parts: [
        text('Once your documentation has been reviewed, eligible applications can be completed via Zoom or in person.'),
        list([
          'Approximately 20–30 minutes available.',
          appointmentId,
          'All applicable knowledge test reports and existing FAA certificates.',
          'Access to your own IACRA account.',
          agentForService,
          `${processingFee('ground-instructor')}, payable at the appointment.`,
        ], 'Please have:'),
        text('Provided all requirements are met, a Temporary Airman Certificate may be issued.'),
      ] },
    ],
    closing: [callout('Important: A ground instructor certificate does not expire, but § 61.217 requires qualifying instructional activity, completion of an approved FIRC, or an authorized instructor’s knowledge endorsement within the preceding 12 calendar months before exercising ground instructor privileges.')],
    references: [...groundRegulations, order('Vol. 5, Ch. 2, Sec. 17', 'DRSDOCID198746669920250902180923.0001', '¶¶ 5-673 and 5-680E, Table 5-8'), testingMatrix, iacra, ...sharedPart61References],
  },
  soe: {
    title: 'Supervised Operating Experience (SOE) Limitation Removal',
    regulation: { ...rule('64'), label: '14 CFR § 61.64(g)' },
    intro: 'This service is intended for pilots seeking removal of a supervised operating experience limitation associated with a specific aircraft type rating issued under § 61.64(f)(2).',
    steps: [
      { title: 'Verify the Required Supervised Operating Experience Has Been Completed', parts: [
        list([
          'Complete **at least 25 hours of flight time in an actual aircraft** of the applicable category, class and type.',
          'Conduct the flights while **performing PIC duties, under direct observation** of a qualified pilot in command.',
          'The supervising PIC must hold the applicable category, class and type ratings **without the applicable SOE limitation**. They need not be a check pilot or flight instructor; a VMC-only circling limitation does not by itself disqualify them.',
          '**Log each qualifying flight**.',
          'Obtain the observing PIC’s **written attestation for each flight**.',
        ], 'To qualify for removal of the limitation under § 61.64(g):'),
        callout('**Simulator time does not count.** If serving as SIC, time as pilot flying may count when you are the sole manipulator of the controls in the aircraft for which you are rated, the qualified PIC directly observes you, and that PIC attests in writing to each qualifying flight. Time spent only as pilot monitoring does not qualify.'),
      ] },
      { title: 'Prepare Your Operating Experience Documentation', parts: [
        list([
          'A copy of the front and back of your current FAA pilot certificate showing the existing limitation.',
          'Current medical certificate.',
          'Copy of your operating experience certification letter or letters.',
          'Complete copies of **all applicable logbook entries**.',
          '**Written attestations** from the supervising PIC or PICs for each flight.',
          'Evidence of the supervising PIC’s applicable ratings without the SOE limitation.',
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
      { title: 'Complete Your IACRA Application', parts: [
        link(iacra),
        list(['**Start a New Application**.', '**Administrative Action**.', '**Remove Limitation without a Practical Test**.'], 'Log into IACRA and select:'),
        text('Identify the applicable existing type rating and limitation to be removed. Review the application to ensure that other ratings and limitations remain unchanged.'),
        text('Submit it and provide your FTN and application ID for preliminary review.'),
      ] },
      { title: 'Final Appointment', parts: [
        text('Allow a few days for review and preparation of the completed package before scheduling the certification meeting.'),
        text('Eligible SOE limitation removals may be completed via Zoom using RT.'),
        list([
          'Original FAA pilot certificate.',
          'Applicable medical certificate.',
          appointmentId,
          'All supporting SOE letters, logbook entries, flight attestations and qualification documentation.',
          'Access to your own IACRA account.',
          agentForService,
          `${processingFee('soe')}, payable by credit card or Venmo for an RT appointment.`,
        ], 'Please have:'),
        text('Provided the documentation establishes compliance, a Temporary Airman Certificate may be issued reflecting removal of the applicable limitation.'),
      ] },
    ],
    closing: [callout('**Do not operate as unrestricted PIC** in the affected aircraft until the revised certificate has been issued and all other applicable qualifications and currency requirements have been met.')],
    references: [{ ...rule('64'), label: '14 CFR § 61.64(f) and (g)' }, order('Vol. 5, Ch. 2, Sec. 5', 'DRSDOCID145460545820250903160606.0001', '¶ 5-324'), iacra, ...sharedPart61References],
  },
  remote: {
    title: 'Remote Pilot Certification (Part 107)',
    regulation: remotePilotRegulations.slice(0, 2),
    intro: 'This service is available to eligible individuals seeking initial issuance of a Remote Pilot Certificate with a small unmanned aircraft systems rating, particularly existing FAA Part 61 pilot certificate holders using the online training pathway.',
    steps: [
      { title: 'Confirm Your Eligibility', parts: [
        list([
          'Be **at least 16 years old**.',
          'Meet the applicable English language requirements.',
          'Have no known physical or mental condition that would interfere with safe small UAS operations.',
          'Complete the applicable knowledge test or initial training course.',
        ], 'Applicants must:'),
        text('An **FAA medical certificate is not required** for Part 107 certification. Military and foreign UAS qualifications do not directly convert to an FAA Remote Pilot Certificate; use the FAA pathway that applies to you.'),
      ] },
      { title: 'Select the Applicable Certification Pathway', parts: [
        list([
          'If you hold a Part 61 pilot certificate other than a student pilot certificate and meet the flight review requirements under § 61.56, log into your FAA Safety Team account.',
          'Complete the **FAA Part 107 Small UAS Initial course (ALC-451)**.',
          'Retain the **course completion certificate**.',
          'Obtain documentation demonstrating current flight review eligibility, such as the appropriate logbook endorsement or qualifying proficiency check record.',
        ], 'Option A: Existing Part 61 Pilot Certificate Holder with Current Flight Review'),
        text('This pathway does not require the initial in-person UAG knowledge test.'),
        list([
          'Create an IACRA account and obtain an FTN.',
          'Complete the **Unmanned Aircraft General – Small (UAG) FAA knowledge test** at an approved testing center.',
          'Retain the passing **Airman Knowledge Test Report**.',
          'Submit the Remote Pilot application through IACRA.',
        ], 'Option B: First-Time Applicant or Pilot Without a Current Flight Review'),
        callout('Applicants using the UAG knowledge-test pathway can generally **complete their initial certification directly through IACRA without an examiner appointment**. A fee-based appointment is not ordinarily necessary for that pathway.'),
        link({ ...iacra, label: 'Apply Directly Through FAA IACRA' }),
      ] },
      { title: 'Complete Your IACRA Application', parts: [
        list([
          'Application Type: **Pilot**.',
          'Certification: **Remote Pilot**.',
          '**Standard CFR 107 – Training Certificate**.',
          '**Original**.',
        ], 'For eligible applicants using the Part 61 pilot pathway, log into IACRA and select:'),
        text('Complete FAA Form 8710-13 through IACRA, including your pilot certificate and recent flight review information. For the Part 61 pathway, the applicable course completion certificate or initial knowledge test documentation must be uploaded in IACRA by you or the certifying officer. Submit your application and provide your FTN and application ID.'),
        text('Applicants using the UAG test pathway select **CFR 107 – Knowledge Test** instead. Select the test result in IACRA or enter the **17-digit Knowledge Test Exam ID** from your report when prompted so IACRA can link the result.'),
        text(agentForService),
      ] },
      { title: 'Provide Documentation for Preliminary Review', parts: [
        list([
          'Copy of your current FAA pilot certificate, front and back.',
          '**FAA ALC-451 initial training course completion certificate**.',
          '**Logbook flight review endorsement** or other documentation establishing compliance with § 61.56.',
          'Valid government-issued photo identification.',
          'Submitted IACRA application and FTN.',
        ], 'If applying through the Part 61 pilot pathway:'),
      ] },
      { title: 'Attend Your In-Person Appointment', parts: [
        list([
          'Original FAA pilot certificate.',
          appointmentId,
          'Flight review documentation.',
          'FAA initial training course completion certificate.',
          'Access to your own IACRA account.',
          `${processingFee('remote')}.`,
        ], 'Please bring:'),
        text('If all requirements are met, the application will be processed and the applicable Temporary Remote Pilot Certificate issued.'),
      ] },
      { title: 'Maintain Your Remote Pilot Certificate Privileges', parts: [
        text('The **Remote Pilot Certificate does not expire**. To exercise the privileges of the certificate, meet the applicable aeronautical knowledge recency requirements under § 107.65 **every 24 calendar months**.'),
        text('FAA recurrent online training is available without an examiner appointment. Aircraft registration, Remote ID, airspace authorizations and operating requirements are separate from pilot certification.'),
      ] },
    ],
    references: [...remotePilotRegulations, order('Vol. 16, Ch. 3, Sec. 1', 'DRSDOCID115054117620260126172433.0001', '¶¶ 16-3-1-5 and 16-3-1-7'), { label: 'AC 107-2A — ¶ 6.4', href: 'https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_107-2A.pdf' }, droneGuide, faaSafety, iacra, usas],
  },
  night: {
    title: 'Night Flight Limitation Removal',
    regulation: { ...nightRegulation, label: '14 CFR § 61.110' },
    intro: 'This service is intended for eligible pilots whose FAA pilot certificate bears a “Night Flying Prohibited” limitation issued under the provisions of § 61.110.',
    steps: [
      { title: 'Confirm the Basis of Your Existing Limitation', parts: [
        text('Provide a copy of your **pilot certificate showing the exact limitation** and tell me the circumstances under which it was issued.'),
        list([
          'The night-training exception for applicants who reside and receive flight training in Alaska.',
          'Certain private pilot applicants in gyroplanes, powered parachutes and weight-shift-control aircraft who have not completed applicable night-training requirements.',
        ], 'Section 61.110 includes:'),
        text('The correct training requirements depend on your aircraft category and class and the regulatory basis for the limitation. Contact me to confirm eligibility and applicable examiner authority before scheduling your appointment.'),
        text('A similarly worded night limitation from a foreign license conversion may have a different regulatory basis. Have Ryan review the exact limitation before scheduling.'),
      ] },
      { title: 'Complete the Applicable Night Flight Training', parts: [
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
      { title: 'Obtain the Appropriate Instructor Endorsement', parts: [
        text('Request an **endorsement in your logbook or training record** from an authorized instructor verifying that you completed the applicable night-training requirements.'),
        text('The endorsement should reference the applicable regulatory provision, aircraft category and class, and identify the completed training. Provide the supporting signed flight training entries, including the night training time, cross-country details and qualifying takeoffs and landings.'),
      ] },
      { title: 'Complete Your IACRA Application', parts: [
        link(iacra),
        list(['**Start a New Application**.', '**Administrative Action**.', '**Remove Limitation without a Practical Test**.'], 'Log into IACRA and select:'),
        text('Identify the exact existing limitation to be removed and the affected rating. Submit your application and provide your FTN and application ID for review.'),
        text('If IACRA does not support your particular case, contact me before completing a paper application.'),
      ] },
      { title: 'Attend Your In-Person Appointment', parts: [
        list([
          '**Original FAA pilot certificate displaying the night-flying limitation**.',
          appointmentId,
          'Applicable medical certificate or other medical qualification documentation, if relevant.',
          'Original pilot logbook or copies of the applicable signed electronic training records.',
          '**Authorized instructor endorsement** verifying completion of the applicable night training.',
          'Supporting training entries.',
          'Access to your own IACRA account.',
          agentForService,
          `${processingFee('night')}.`,
        ], 'Please bring:'),
        text('Provided your documentation establishes compliance with the applicable requirements, the limitation may be removed and a revised Temporary Airman Certificate issued. An additional practical test is not ordinarily required for removal under § 61.110 when the applicable training and documentation requirements have been met.'),
      ] },
    ],
    closing: [callout('**Do not exercise night-flight privileges** until the applicable certificate limitation has been removed. Separately, ensure that you satisfy applicable night passenger-carrying currency requirements under § 61.57(b).')],
    references: [nightRegulation, nightTraining, order('Vol. 5, Ch. 2, Sec. 7', 'DRSDOCID164846888320250902171233.0001', '¶ 5-376A'), order('Vol. 5, Ch. 2, Sec. 14', 'DRSDOCID136030338320250903162124.0001', '¶ 5-598A'), bilateralOrder('¶ 5-2-23-11D3'), iacra, ...sharedPart61References],
  },
};
