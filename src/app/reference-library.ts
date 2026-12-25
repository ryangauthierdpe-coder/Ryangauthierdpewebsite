import { preparationGuides, publicResources, referenceCategories, serviceAnchor } from './applicant-links';
import { ACS_DIRECTORY, CFR_SECTION, COMMERCIAL_ACS, ENDORSEMENTS_AC, FAA_AIM, FAA_DESIGNEE_LOCATOR, FAA_HANDBOOKS, IACRA, INOPERATIVE_EQUIPMENT_AC, INOPERATIVE_EQUIPMENT_GUIDANCE, INSTRUMENT_ACS, PRIVATE_ACS } from './official-references';
import { certificationSections, operatingSections } from './reference-library-regulations';

export const audiences = [
  ['all', 'All Resources'], ['private', 'Private Pilot'], ['instrument', 'Instrument Rating'],
  ['commercial', 'Commercial Pilot'], ['instructor', 'Flight Instructor'], ['administrative', 'Administrative Services'],
] as const;
export type LibraryAudience = (typeof audiences)[number][0];
type Audience = Exclude<LibraryAudience, 'all'>;
export const libraryCategories = [
  ['airman-certification-standards', 'Airman Certification Standards'],
  ['federal-aviation-regulations', 'Federal Aviation Regulations'],
  ['handbooks-and-manuals', 'FAA Handbooks and Manuals'],
  ['advisory-circulars', 'Advisory Circulars'],
  ['legal-interpretations', 'FAA Legal Interpretations and Regulatory Guidance'],
  [referenceCategories.navigation, 'Aeronautical Information and Flight Planning'],
  [referenceCategories.weather, 'Aviation Weather'],
  ['airworthiness', 'Airworthiness and Aircraft Documentation'],
  ['certification-and-administrative-services', 'Certification and Administrative Services'],
  ['medical-and-basicmed', 'Medical Certification and BasicMed'],
  ['aviation-safety', 'Aviation Safety and Continued Proficiency'],
] as const;
export type CategoryId = (typeof libraryCategories)[number][0];
const [acs, far, handbooks, circulars, legal, flight, weather, aircraft, certification, medical, safety] = libraryCategories.map(([id]) => id);
export const legacyReferenceAnchors = {
  [referenceCategories.tools]: 'frequently-used-references',
  [referenceCategories.standards]: acs,
  [referenceCategories.additional]: safety,
} as const;
export const regulatoryGroups = {
  'pilot-certification': 'Pilot Certification and Eligibility',
  'aircraft-operation': 'Aircraft Operation and Airworthiness',
} as const;
export type ResourceLink = { label: string; href: string };
export type ReferenceResource = {
  id: string;
  category: CategoryId;
  title: string;
  description?: string;
  href: string;
  publisher: string;
  source: 'Regulation' | 'Certification Standard' | 'FAA Guidance' | 'Official Publication' | 'Operational Tool' | 'Supplemental Resource' | 'Legal Interpretation';
  audiences?: readonly Audience[];
  keywords?: string;
  code?: string;
  revision?: string;
  effectiveDate?: string;
  issuedDate?: string;
  verifiedDate?: string;
  group?: keyof typeof regulatoryGroups | 'selected-interpretations';
  links?: readonly ResourceLink[];
};

const faa = 'https://www.faa.gov';
const ecfr = 'https://www.ecfr.gov/current/title-14';
const handbookPdf = `${faa}/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation`;
const aero = `${faa}/air_traffic/flight_info/aeronav`;
const cert = `${faa}/licenses_certificates/airmen_certification`;
const gfa = 'https://aviationweather.gov/gfa/';
const noaa = 'NOAA / National Weather Service';
const drs = 'https://drs.faa.gov';
const editionChecked = '2026-12-25';
type Details = Partial<Omit<ReferenceResource, 'id' | 'title' | 'category' | 'description' | 'href'>>;
const resource = (category: CategoryId, id: string, title: string, href: string, description: string, details: Details = {}): ReferenceResource =>
  ({ category, id, title, href, description, publisher: 'FAA', source: 'Official Publication', ...details });
const standard = (id: string, title: string, href: string, description: string, code: string, audience: Audience, guide?: ResourceLink) =>
  resource(acs, id, title, href, description, { source: 'Certification Standard', code, audiences: [audience], effectiveDate: '2024-05-31', verifiedDate: editionChecked, links: guide ? [guide] : undefined });
const acCurrent = (number: string) => `${faa}/regulations_policies/advisory_circulars/index.cfm/go/document.current/documentNumber/${number}`;
const circular = (number: string, revision: string, title: string, issuedDate: string, description: string, keywords?: string, href = acCurrent(number)) =>
  resource(circulars, `ac-${number}`, title, href, description, { source: 'FAA Guidance', code: `AC ${number}`, revision, issuedDate, verifiedDate: editionChecked, keywords });
const part = (number: string, subchapter: string, title: string, description: string, keywords?: string) =>
  resource(far, `part-${number}`, title, `${ecfr}/chapter-I/subchapter-${subchapter}/part-${number}`, description,
    { source: 'Regulation', publisher: 'eCFR', code: `14 CFR Part ${number}`, keywords });
const sections = (group: keyof typeof regulatoryGroups, rows: readonly (readonly [string, string, string?])[]): ReferenceResource[] =>
  rows.map(([number, title, keywords]) => ({
    id: `section-${number.replace('.', '-')}`, category: far, code: `§ ${number}`, href: CFR_SECTION(number), title, keywords,
    publisher: 'eCFR', source: 'Regulation', group,
    audiences: /^61\.(10[3579]|113)$/.test(number) ? ['private', 'instructor']
      : /^61\.(12[3579]|133)$/.test(number) ? ['commercial', 'instructor', ...(number === '61.129' ? ['instrument' as const] : [])] : undefined,
  }));
const publication = (id: string, title: string, href: string, description: string, code: string, keywords?: string, links?: readonly ResourceLink[], audiences?: readonly Audience[]) =>
  resource(handbooks, id, title, href, description, { code, keywords, links, audiences, verifiedDate: editionChecked });
const afhChapter = (chapter: number, label: string): ResourceLink => ({
  label, href: `${handbookPdf}/airplane_handbook/${String(chapter + 1).padStart(2, '0')}_afh_ch${chapter}.pdf`,
});
const phakChapter = (chapter: string, label: string): ResourceLink =>
  ({ label, href: `${faa}/regulationspolicies/handbooksmanuals/aviation/phak/chapter-${chapter}` });
const checklist = (id: string): ResourceLink => ({ label: 'View Related Service Checklist', href: `/#${serviceAnchor(id)}` });
const interpretation = (id: string, title: string, issuedDate: string, code: string, href: string, description: string, keywords: string) =>
  resource(legal, id, title, href, description, { group: 'selected-interpretations', source: 'Legal Interpretation', publisher: 'FAA Office of the Chief Counsel', code, issuedDate, verifiedDate: editionChecked, keywords });

export const referenceResources: readonly ReferenceResource[] = [
  resource(acs, 'acs-directory', 'Airman Certification Standards', ACS_DIRECTORY, 'Find the FAA’s current standards and effective dates for each certificate and rating.', { source: 'Certification Standard', code: 'ACS' }),
  standard('private-pilot-acs', 'Private Pilot for Airplane Category Airman Certification Standards', PRIVATE_ACS, 'Identify the knowledge, risk management, and flight skills evaluated on a private airplane practical test.', 'FAA-S-ACS-6C', 'private', preparationGuides['private-pilot']),
  standard('instrument-airplane-acs', 'Instrument Rating – Airplane Airman Certification Standards', INSTRUMENT_ACS, 'Review the tasks and tolerances evaluated on the instrument airplane practical test.', 'FAA-S-ACS-8C', 'instrument', preparationGuides.instrument),
  standard('commercial-pilot-acs', 'Commercial Pilot for Airplane Category Airman Certification Standards', COMMERCIAL_ACS, 'Review the knowledge, risk management, and flight skills evaluated on a commercial airplane practical test.', 'FAA-S-ACS-7B', 'commercial', preparationGuides.commercial),
  standard('flight-instructor-acs', 'Flight Instructor for Airplane Category Airman Certification Standards', `${ACS_DIRECTORY}/cfi_airplane_acs_25.pdf`, 'Review the teaching, technical, and flight tasks for airplane instructor certification.', 'FAA-S-ACS-25', 'instructor'),
  resource(acs, 'acs-companion-guide', 'ACS Companion Guide for Pilots', `${ACS_DIRECTORY}/acs_companion_guide_pilots.pdf`, 'Use alongside the applicable ACS to understand its structure, codes, and practical test guidance.', { source: 'FAA Guidance', code: 'FAA-G-ACS-2', revision: 'Changes 1 & 2', verifiedDate: editionChecked }),
  resource(acs, 'pts-directory', 'Practical Test Standards', `${faa}/training_testing/testing/test_standards`,
    'Applicable to certain certificates and ratings that continue to use the Practical Test Standards, including glider, gyroplane, lighter-than-air, recreational pilot, sport pilot airplane, and flight instructor instrument airplane certifications. Private Pilot, Instrument Rating, and Commercial Pilot airplane practical tests are conducted in accordance with the applicable Airman Certification Standards (ACS), not the PTS.',
    { code: 'PTS', source: 'Certification Standard', audiences: ['instructor'] }),

  resource(far, 'federal-aviation-regulations', 'Federal Aviation Regulations', ecfr, 'Browse the current Title 14 text, or jump to frequently used parts and sections below.', { source: 'Regulation', publisher: 'eCFR', code: '14 CFR', keywords: 'FAR FARs Federal Aviation Regulations' }),
  part('1', 'A', 'Definitions and Abbreviations', 'Look up terms and abbreviations used across Title 14.'),
  part('39', 'C', 'Airworthiness Directives', 'Read the regulatory framework for FAA airworthiness directives.', 'AD ADs airworthiness directives'),
  part('43', 'C', 'Maintenance, Preventive Maintenance, Rebuilding, and Alteration', 'Review maintenance, preventive maintenance, and record-entry provisions.'),
  part('45', 'C', 'Identification and Registration Marking', 'Find aircraft identification and registration marking rules.'),
  part('47', 'C', 'Aircraft Registration', 'Review U.S. aircraft registration requirements and procedures.'),
  part('61', 'D', 'Certification: Pilots, Flight Instructors, and Ground Instructors', 'Find certification, eligibility, experience, privileges, and limitations.', 'endorsements'),
  part('67', 'D', 'Medical Standards and Certification', 'Locate the medical certification standards and procedures.'),
  part('68', 'D', 'Requirements for Operating Certain Small Aircraft Without a Medical Certificate', 'Review the regulatory text associated with BasicMed.', 'BasicMed'),
  part('91', 'F', 'General Operating and Flight Rules', 'Look up operating, equipment, and maintenance rules.'),
  part('107', 'F', 'Small Unmanned Aircraft Systems', 'Find small UAS operating and remote pilot certification rules.', 'drone remote pilot'),
  part('141', 'H', 'Pilot Schools', 'Review the rules covering certificated pilot schools and approved training courses.'),
  ...sections('pilot-certification', certificationSections),
  ...sections('aircraft-operation', operatingSections),

  resource(handbooks, 'faa-handbooks', 'FAA Handbooks & Manuals', FAA_HANDBOOKS, 'Check the FAA’s publication directory for current editions, addenda, and chapter downloads.', { keywords: 'aviation handbooks manuals' }),
  publication('phak', 'Pilot’s Handbook of Aeronautical Knowledge', `${FAA_HANDBOOKS}/phak`, 'Study aerodynamics, flight instruments, performance, weather, navigation, and pilot decision-making.', 'FAA-H-8083-25C', 'PHAK', [
    phakChapter('2-aeronautical-decision-making', 'Aeronautical Decision-Making'), phakChapter('12-weather-theory', 'Weather Theory'), phakChapter('13-aviation-weather-services', 'Aviation Weather Services'),
  ]),
  publication('afh', 'Airplane Flying Handbook', `${FAA_HANDBOOKS}/airplane_handbook`, 'Review airplane flight techniques, maneuvers, energy management, and transitions.', 'FAA-H-8083-3C', 'AFH stall recognition and recovery', [
    afhChapter(4, 'Energy Management'), afhChapter(5, 'Aircraft Control and Stall Recovery'), afhChapter(6, 'Takeoffs and Departure Climbs'),
    afhChapter(9, 'Approaches and Landings'), afhChapter(10, 'Performance Maneuvers'), afhChapter(13, 'Multiengine Airplanes'), afhChapter(18, 'Emergency Procedures'),
  ]),
  publication('ifh', 'Instrument Flying Handbook', `${handbookPdf}/FAA-H-8083-15B.pdf`, 'Study instrument flight fundamentals, instrument systems, and control by reference to instruments.', 'FAA-H-8083-15B', 'IFH', [{ label: 'FAA Directory and Addenda', href: FAA_HANDBOOKS }]),
  publication('iph', 'Instrument Procedures Handbook', `${FAA_HANDBOOKS}/instrument_procedures_handbook`, 'Use for instrument departure, en route, arrival, approach, and landing procedure study.', 'FAA-H-8083-16B', 'IPH'),
  publication('awh', 'Aviation Weather Handbook', `${faa}/regulationspolicies/handbooksmanuals/aviation/faa-h-8083-28-aviation-weather-handbook`, 'Learn how aviation weather develops and how to use official observations, forecasts, and advisories.', 'FAA-H-8083-28B', 'AWH meteorology weather theory weather services'),
  publication('risk-management-handbook', 'Risk Management Handbook', `${faa}/regulationspolicies/handbooksmanuals/risk-management-handbook-faa-h-8083-2a`, 'Study hazard identification, risk assessment, and aeronautical decision-making.', 'FAA-H-8083-2A', 'ADM SRM'),
  publication('weight-and-balance-handbook', 'Weight and Balance Handbook', `${handbookPdf}/FAA-H-8083-1.pdf`, 'Review loading, center of gravity, and aircraft weight-and-balance documentation.', 'FAA-H-8083-1B', 'W&B'),
  publication('instructor-handbook', 'Aviation Instructor’s Handbook', `${FAA_HANDBOOKS}/aviation_instructors_handbook`, 'Review learning, instruction, assessment, and practical risk-management teaching.', 'FAA-H-8083-9B', 'AIH FOI fundamentals of instruction'),
  publication('plane-sense', 'Plane Sense: General Aviation Information', `${handbookPdf}/faa-h-8083-19A.pdf`, 'Use as a general ownership and aircraft-records orientation; check current FAA sources and rules for specific decisions.', 'FAA-H-8083-19A', 'ownership maintenance records'),

  circular('61-65', 'K', 'Certification: Pilots and Flight and Ground Instructors', '2025-11-14', 'Find certification guidance and sample endorsements in Appendix A.', 'endorsements CFI ground instructor', ENDORSEMENTS_AC),
  circular('61-98', 'E', 'Currency Requirements and Guidance for the Flight Review and Instrument Proficiency Check', '2024-10-30', 'Use when planning flight reviews, instrument proficiency checks, and recurrent training.', 'BFR IPC currency 61.56 61.57'),
  circular('90-66', 'C', 'Non-Towered Airport Flight Operations', '2023-06-06', 'Review recommended traffic patterns, communications, and practices at non-towered airports.', 'CTAF traffic pattern'),
  resource(circulars, 'ac-91-67a', INOPERATIVE_EQUIPMENT_AC.title, INOPERATIVE_EQUIPMENT_AC.href,
    'FAA guidance concerning operations with inoperative instruments and equipment, including equipment eligibility, removal, deactivation, placarding, maintenance documentation, and safety determinations.', {
      source: 'FAA Guidance', code: 'AC 91-67', revision: 'A', issuedDate: '2023-10-16',
      audiences: ['private', 'instrument', 'commercial', 'instructor'],
      keywords: 'inoperative equipment INOP circuit breaker CB deactivation placarding MEL minimum equipment list preventive maintenance airworthiness',
      links: [
        { label: 'Download AC 91-67A (PDF)', href: INOPERATIVE_EQUIPMENT_AC.pdf },
        { label: 'Paragraph 4.2.2 — Deactivation (PDF)', href: INOPERATIVE_EQUIPMENT_GUIDANCE[1] },
      ],
    }),
  circular('91-73', 'B', 'Parts 91 and 135 Single Pilot, Flight School Procedures During Taxi Operations', '2012-07-30', 'Develop taxi procedures and briefings to reduce runway incursion risk.', 'runway safety incursion taxi'),
  circular('68-1', 'A', 'BasicMed', '2017-05-03', 'Use alongside current FAA BasicMed guidance and regulations; this AC predates later changes.', 'medical certification'),
  circular('90-108', 'Change 1', 'Use of Suitable Area Navigation (RNAV) System on Conventional Routes and Procedures', '2011-03-03', 'Review FAA guidance on suitable RNAV equipment for conventional routes and procedures.', 'IFR GPS instrument'),
  circular('91-78', 'A', 'Use of Electronic Flight Bags', '2024-02-23', 'Review FAA guidance for Part 91 electronic flight bag use.', 'EFB tablets'),
  circular('90-48', 'E', 'Pilots’ Role in Collision Avoidance', '2022-10-20', 'Review visual scanning and other practices that reduce the risk of midair collisions.', 'see and avoid'),
  circular('91-92', '', 'Pilot’s Guide to a Preflight Briefing', '2021-03-15', 'Use when developing a preflight briefing routine and assessing the information needed for a flight.', 'weather briefing flight service'),

  resource(legal, 'chief-counsel-directory', 'FAA Chief Counsel Legal Interpretations', `${faa}/about/office_org/headquarters_offices/agc/practice_areas/regulations/interpretations`, 'Start here to search FAA Chief Counsel letters and opinions in the Dynamic Regulatory System.', { publisher: 'FAA Office of the Chief Counsel', source: 'Legal Interpretation' }),
  interpretation('hartzell-2010', 'Kristine Hartzell', '2010-12-17', '§§ 61.65 and 61.129', `${faa}/media/14131`, 'Clarifies how documented instrument-rating training may be evaluated against commercial pilot instrument experience requirements.', 'commercial instrument training documentation 61.127 61.129 endorsements'),
  interpretation('oord-2018', 'David J. Oord', '2018-08-02', '§§ 61.65, 61.129 and 61.195', `${faa}/media/11141`, 'Explains how the Theriault, Hartzell, and Jablecki letters relate to one another when evaluating commercial instrument training.', 'commercial instrument training documentation 61.127 61.129'),
  interpretation('grannis-2016', 'William Grannis', '2016-04-21', '§ 61.129(a)(4)', `${faa}/sites/faa.gov/files/faa_migrate/interps/2016/Grannis_2016_Legal_Interpretation.pdf`, 'Addresses whether the commercial single-engine airplane applicant in the letter can combine solo hours with hours performing the duties of PIC with an instructor on board.', 'commercial solo performing PIC duties 61.129'),
  interpretation('gebhart-2009', 'Jeff Gebhart', '2009-06-22', '§§ 61.51, 61.65 and 91.109', `${faa}/sites/faa.gov/files/faa_migrate/interps/2009/Gebhart_2009_Legal_Interpretation.pdf`, 'Addresses pilot-in-command and cross-country logging in a simulated instrument flight with a safety pilot.', 'PIC logging safety pilot cross-country instrument experience'),
  interpretation('speranza-2009', 'John Speranza', '2009-12-14', '§ 61.51', `${faa}/sites/faa.gov/files/faa_migrate/interps/2009/Speranza_2009_Legal_Interpretation.pdf`, 'Addresses logging pilot-in-command time versus acting as pilot in command in the letter’s sole-manipulator scenario.', 'PIC logging IFR pilot logbooks'),

  resource(flight, 'aim', 'Aeronautical Information Manual', FAA_AIM, 'Find the current AIM and changes for airspace, ATC procedures, and national operating practices.', { code: 'AIM' }),
  resource(flight, 'pilot-controller-glossary', 'Pilot/Controller Glossary', 'https://www.faa.gov/air_traffic/publications/atpubs/pcg_html/', 'Look up terms used in pilot and controller communications.', { code: 'PCG' }),
  resource(flight, 'aeronautical-chart-users-guide', 'FAA Aeronautical Chart Users’ Guide', `${aero}/Digital_Products/aero_guide/`, 'Interpret chart symbols, markings, and abbreviations.'),
  resource(flight, 'chart-supplement', 'Chart Supplement', `${aero}/Digital_Products/dafd/`, 'Check airport, facility, communications, and other regional information.', { keywords: 'AFD A/FD Airport Facility Directory chart supplement' }),
  resource(flight, 'aeronautical-charts', 'FAA Aeronautical Navigation Products', aero, 'Browse the FAA source directory for aeronautical charts and digital products.'),
  resource(flight, 'vfr-charts', 'FAA VFR Aeronautical Charts', `${aero}/digital_products/vfr/`, 'Find sectional, terminal area, and other FAA VFR charts.'),
  resource(flight, 'ifr-enroute-charts', 'FAA IFR Enroute Charts', `${aero}/digital_products/ifr/`, 'Find current low- and high-altitude en route, area, and planning charts.'),
  resource(flight, 'terminal-procedures', 'Digital Terminal Procedures Publication', `${aero}/digital_products/dtpp/`, 'Find published approaches, departures, arrivals, and airport diagrams.', { code: 'd-TPP' }),
  resource(flight, 'airport-diagrams', 'Airport Diagrams', `${faa}/airports/runway_safety/diagrams/`, 'Review runway and taxiway layouts and hot spots before taxiing.'),
  resource(flight, 'notams', 'NOTAM Search', 'https://notams.aim.faa.gov/notamSearch/', 'Search current FAA notices affecting airports, airspace, and facilities.', { source: 'Operational Tool', links: [{ label: 'FAA NOTAM Information', href: `${aero}/notams/` }] }),
  resource(flight, 'tfrs', 'Temporary Flight Restrictions', 'https://tfr.faa.gov/', 'Review temporary flight restrictions and check the governing notice for applicable details.', { source: 'Operational Tool', code: 'TFR' }),
  resource(flight, 'skyvector', 'SkyVector', 'https://skyvector.com/', 'Supplemental chart viewing and route planning; verify operational information through current official sources.', { publisher: 'SkyVector', source: 'Supplemental Resource' }),

  resource(weather, 'awc', 'Aviation Weather Center', 'https://aviationweather.gov/', 'Start here for official U.S. aviation weather observations, forecasts, and advisories.', { source: 'Operational Tool', publisher: noaa, code: 'AWC' }),
  resource(weather, 'flight-service', 'Flight Service / 1800WXBrief', 'https://www.1800wxbrief.com/', 'Access Flight Service briefing and flight-plan tools.', { source: 'Operational Tool', publisher: 'Leidos Flight Service' }),
  resource(weather, 'nws', 'National Weather Service', 'https://www.weather.gov/', 'Check regional forecasts, warnings, and broader weather context.', { publisher: noaa, code: 'NWS' }),
  resource(weather, 'awc-help', 'Aviation Weather Center Help', 'https://aviationweather.gov/help/', 'Look up product guidance, map controls, and official legends.', { publisher: noaa }),
  resource(weather, 'metars-tafs', 'METARs and TAFs', 'https://aviationweather.gov/data/metar/', 'Look up airport observations and terminal forecasts by station.', {
    source: 'Operational Tool', publisher: noaa, links: [{ label: 'TAF Data', href: 'https://aviationweather.gov/data/taf/' }],
  }),
  ...([
    ['gfa', 'Graphical Forecasts for Aviation', gfa, 'Explore aviation forecasts and observations by layer and valid time.'],
    ['airmets-sigmets', 'G-AIRMETs and SIGMETs', `${gfa}?tab=obs&layers=sigmet`, 'Review significant weather advisories and enable G-AIRMET layers as needed.'],
    ['pireps', 'Pilot Reports (PIREPs)', `${gfa}?tab=obs&layers=airep`, 'Use pilot reports to compare observed flight conditions with forecasts.'],
    ['winds-aloft', 'Winds and Temperatures Aloft', `${gfa}?tab=winds`, 'Check forecast winds and temperatures at planned altitudes.'],
    ['radar-satellite', 'Radar and Satellite Imagery', `${gfa}?tab=obs&layers=sat,rad`, 'Compare precipitation radar and satellite imagery using their valid times.'],
  ] as const).map(([id, title, href, description]) => resource(weather, id, title, href, description, { source: 'Operational Tool', publisher: noaa })),

  resource(aircraft, 'airworthiness-directives', 'Airworthiness Directives', `${faa}/regulations_policies/airworthiness_directives`, 'Start the FAA’s AD lookup and follow the link to search directives in DRS.', { code: 'AD', keywords: 'ADs airworthiness directives maintenance compliance' }),
  resource(aircraft, 'drs', 'Dynamic Regulatory System', drs, 'Search FAA regulatory and guidance documents, certificates, and approved data collections.', { source: 'Operational Tool', code: 'DRS' }),
  resource(aircraft, 'aircraft-registry', 'Aircraft Registration', `${faa}/licenses_certificates/aircraft_certification/aircraft_registry/`, 'Find registration procedures, forms, and aircraft ownership information.'),
  resource(aircraft, 'n-number-inquiry', 'N-Number Inquiry', 'https://registry.faa.gov/aircraftinquiry/Search/NNumberInquiry', 'Look up public U.S. aircraft registration information by N-number.', { source: 'Operational Tool' }),
  resource(aircraft, 'tcds', 'Type Certificate Data Sheets', `${drs}/browse/TCDSMODEL/doctypeDetails`, 'Locate approved type-design information for a make and model.', { code: 'TCDS' }),
  resource(aircraft, 'stc', 'Supplemental Type Certificates', `${faa}/aircraft/air_cert/design_approvals/stc`, 'Find FAA resources for approved modifications and related certification documents.', { code: 'STC' }),
  resource(aircraft, 'maintenance-records', 'Maintenance Records and FAA Form 8130-3 Return to Service', acCurrent('43-9'), 'Use FAA maintenance-record guidance alongside current Parts 43 and 91 and the aircraft’s actual records.', { source: 'FAA Guidance', code: 'AC 43-9D', issuedDate: '2025-09-22', verifiedDate: editionChecked }),
  resource(aircraft, 'form-337', 'Major Repair and Alteration (Airframe, Powerplant, Propeller, or Appliance)', `${faa}/forms/index.cfm/go/document.information/documentID/185675`, 'Find the FAA form used to document applicable major repairs or alterations.', { code: 'FAA Form 337' }),

  resource(certification, 'iacra', 'Integrated Airman Certification and Rating Application', IACRA, 'Create and submit eligible airman certification applications and find your FAA Tracking Number.', { source: 'Operational Tool', code: 'IACRA', keywords: 'FAA Tracking Number FTN 8710-1' }),
  resource(certification, 'ftn', 'IACRA Help and FAA Tracking Number Guidance', `${IACRA}IACRA/FAQ.aspx`, 'Use the IACRA help pages for registration, FAA Tracking Number, and application questions.', { code: 'FTN' }),
  resource(certification, 'airman-testing', 'Airman Testing', `${faa}/training_testing/testing`, 'Start here for FAA testing policies, test standards, and applicant resources.'),
  resource(certification, 'knowledge-testing-matrix', 'Airman Knowledge Testing Authorization Requirements Matrix', `${faa}/training_testing/testing/testing_matrix`, 'Check the FAA’s authorization and identification guidance for the intended knowledge test.', { keywords: 'endorsements knowledge test AKT' }),
  resource(certification, 'psi', 'PSI Services Knowledge Testing Centers', 'https://faa.psiexams.com/FAA/login', 'Find testing locations and schedule FAA knowledge tests through the provider linked by FAA.', { source: 'Operational Tool', publisher: 'PSI Services' }),
  resource(certification, '8710-1', 'Airman Certificate and/or Rating Application', `${faa}/forms/index.cfm/go/document.information/documentID/1031493`, 'Find the FAA form and instructions; use IACRA when the applicable process calls for electronic submission.', { code: 'FAA Form 8710-1' }),
  resource(certification, 'airmen-certification', 'Airmen Certification', cert, 'Access the FAA Airmen Certification Branch’s services and forms.'),
  resource(certification, 'airmen-inquiry', 'Airmen Inquiry', 'https://amsrvs.registry.faa.gov/airmeninquiry/', 'Look up publicly available airman certificate information.', { source: 'Operational Tool' }),
  resource(certification, 'designee-locator', 'FAA Designee Locator', FAA_DESIGNEE_LOCATOR, 'Find FAA designees by type and location.', { source: 'Operational Tool', keywords: 'DPE designated pilot examiner' }),
  resource(certification, 'foreign-license-verification', 'Foreign License Verification', `${cert}/foreign_license_verification`, 'Start the FAA verification process for an application based on a foreign pilot license.', { audiences: ['private', 'administrative'], code: '§ 61.75', links: [checklist('foreign')] }),
  resource(certification, 'military-competency', 'Commercial Pilot – Military Competence Airman Certification Standards', `${ACS_DIRECTORY}/mcn_acs.pdf`, 'Review the FAA’s military competency standard and consult § 61.73 and current application guidance.', { source: 'Certification Standard', audiences: ['commercial', 'administrative'], code: 'FAA-S-ACS-12 · § 61.73', links: [checklist('military')] }),
  resource(certification, 'flight-instructor-recent-experience', 'Recent experience requirements for flight instructor certification.', CFR_SECTION('61.197'), 'Read the rule governing flight instructor recent experience; consult FAA certification guidance for the applicable pathway.', { publisher: 'eCFR', source: 'Regulation', code: '§ 61.197', audiences: ['instructor', 'administrative'], keywords: 'CFI renewal reinstatement', links: [checklist('cfi-renewal')] }),
  resource(certification, 'ground-instructor', 'Ground Instructors', `${ecfr}/chapter-I/subchapter-D/part-61/subpart-I`, 'Review ground instructor eligibility, privileges, and recent experience provisions.', { publisher: 'eCFR', source: 'Regulation', code: 'Part 61 Subpart I', audiences: ['instructor', 'administrative'], links: [checklist('ground-instructor')] }),
  resource(certification, 'remote-pilot', 'Become a Drone Pilot', `${faa}/uas/commercial_operators/become_a_drone_pilot`, 'Find FAA Remote Pilot certification and recurrent training instructions.', { code: 'Part 107', audiences: ['administrative'], links: [checklist('remote')] }),

  resource(medical, 'medical-certification', 'FAA Medical Certification', `${faa}/pilots/medical_certification`, 'Find official medical certification resources and guidance for contacting the right office.'),
  resource(medical, 'medxpress', 'FAA MedXPress', 'https://medxpress.faa.gov/', 'Access the electronic application for FAA medical certification.', { source: 'Operational Tool' }),
  resource(medical, 'ame-locator', 'Aviation Medical Examiner Locator', `${faa}/pilots/amelocator`, 'Find an FAA-designated aviation medical examiner.', { source: 'Operational Tool', code: 'AME' }),
  resource(medical, 'basicmed', 'BasicMed', `${cert}/basic_med`, 'Use the FAA’s current BasicMed overview, forms, and course links; review applicable regulations for your operation.'),
  resource(medical, 'basicmed-cmec', 'BasicMed Comprehensive Medical Examination Checklist', `${faa}/forms/index.cfm/go/document.information/documentID/1030366`, 'Get the checklist required for the BasicMed examination process.', { code: 'FAA Form 8700-2 · CMEC' }),
  resource(medical, 'basicmed-courses', 'BasicMed Education Courses', `${cert}/basic_med/#basicMed`, 'Find the FAA-listed education course providers and confirm current acceptable options.', {
    links: [{ label: 'AOPA BasicMed Course', href: 'https://basicmedicalcourse.aopa.org/' }, { label: 'Mayo Clinic BasicMed Course', href: 'https://basicmed.mayo.edu/' }],
  }),

  resource(safety, 'faasteam', 'FAA Safety Team', 'https://www.faasafety.gov/', 'Find FAASTeam safety seminars, training, and proficiency resources.', { code: 'FAASTeam' }),
  resource(safety, 'wings', 'WINGS Pilot Proficiency Program', 'https://www.faasafety.gov/WINGS/pub/learn_more.aspx', 'Build a recurrent proficiency plan using FAA WINGS knowledge and flight activities.'),
  resource(safety, 'flight-deck', 'FAA From the Flight Deck', `${faa}/flight_deck`, 'Watch airport-specific runway safety videos and review general aviation safety material.'),
  resource(safety, 'safety-briefing', 'FAA Safety Briefing Magazine', `${faa}/newsroom/safety-briefing/faa-safety-briefing-magazine`, 'Read FAA articles about general aviation safety and proficiency.'),
  resource(safety, 'asrs', 'Aviation Safety Reporting System', 'https://asrs.arc.nasa.gov/', 'Access NASA’s confidential reporting program and de-identified safety lessons.', { publisher: 'NASA', code: 'ASRS' }),
  resource(safety, 'aopa-asi', 'AOPA Air Safety Institute', 'https://www.aopa.org/training-and-safety/air-safety-institute', 'Explore supplemental general aviation safety courses, case studies, and educational materials.', { publisher: 'AOPA', source: 'Supplemental Resource', code: 'ASI' }),
  resource(safety, 'debrief-digest', 'Debrief Digest', publicResources.digest, 'Explore Ryan’s educational observations and suggested reading; these are not official FAA publications.', { publisher: 'DPERyan.com', source: 'Supplemental Resource' }),
];

const byId = new Map(referenceResources.map(item => [item.id, item]));
export const quickReferences = [
  ['acs-directory', 'Airman Certification Standards'], ['federal-aviation-regulations', 'Federal Aviation Regulations'],
  ['aim', 'Aeronautical Information Manual'], ['ac-61-65', 'AC 61-65 — Certification: Pilots and Flight and Ground Instructors'],
  ['faa-handbooks', 'FAA Handbooks & Manuals'], ['iacra', 'IACRA'],
  ['awc', 'Aviation Weather Center'], ['chart-supplement', 'Chart Supplement'],
].map(([id, label]) => ({ label, resource: byId.get(id)! }));

const normalize = (value: string) => value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
  .replace(/[’']/g, '').replace(/\b(?:far[s]?|federal aviation regulations)\b/g, ' far ')
  .replace(/\b(?:a\/fd|afd|airport facility directory|chart supplements?)\b/g, ' chartsupplement ')
  .replace(/\b(?:elts?|emergency locator transmitters?)\b/g, ' elt ')
  .replace(/\bbasic[\s-]*med\b/g, ' basicmed ')
  .replace(/[^\w]+/g, ' ').trim();
const categoryNames = new Map(libraryCategories);
const index = referenceResources.map(item => ({
  item,
  words: new Set(normalize([item.title, item.code, item.revision && `${item.code ?? ''}${item.revision}`, item.revision, item.description, item.keywords,
    categoryNames.get(item.category), item.publisher, item.source, ...(item.links?.map(link => link.label) ?? [])].filter(Boolean).join(' ')).split(/\s+/)),
}));

export function searchReferenceLibrary(query: string, audience: LibraryAudience) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const results = index.filter(({ item, words }) =>
    (audience === 'all' || !item.audiences || item.audiences.includes(audience)) && terms.every(term => words.has(term) ||
      (term.length >= 3 && !/^\d+$/.test(term) && [...words].some(word => word.startsWith(term))))).map(({ item }) => item);
  return libraryCategories.map(([id, title]) => ({ id, title, items: results.filter(item => item.category === id) }));
}
