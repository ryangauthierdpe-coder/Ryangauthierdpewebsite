export const FAA = 'https://www.faa.gov';
export const ACS_DIRECTORY = `${FAA}/training_testing/testing/acs`;
export const PTS_DIRECTORY = `${FAA}/training_testing/testing/test_standards`;
export const FAA_HANDBOOKS = `${FAA}/regulations_policies/handbooks_manuals/aviation`;
export const HANDBOOK_PDF = `${FAA}/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation`;
export const FAA_AIM = `${FAA}/air_traffic/publications/`;
export const DRS = 'https://drs.faa.gov';
export const CFR_TITLE_14 = 'https://www.ecfr.gov/current/title-14';
export const CFR_PART = (part: string, subchapter: string) => `${CFR_TITLE_14}/chapter-I/subchapter-${subchapter}/part-${part}`;
export const CFR_SECTION = (section: string) => `${CFR_TITLE_14}/section-${section}`;
export const CFR_APPENDIX = (part: string, subchapter: string, letter: string) => `${CFR_PART(part, subchapter)}/appendix-Appendix%20${letter}%20to%20Part%20${part}`;
export const FTSP_REGULATIONS = 'https://www.ecfr.gov/current/title-49/subtitle-B/chapter-XII/subchapter-C/part-1552';
export const AC_DIRECTORY_ENTRY = (number: string) => `${FAA}/regulations_policies/advisory_circulars/index.cfm/go/document.current/documentNumber/${number}`;
export const phakChapterUrl = (slug: string) => `${FAA}/regulationspolicies/handbooksmanuals/aviation/phak/chapter-${slug}`;
export const afhChapterUrl = (chapter: number) => `${HANDBOOK_PDF}/airplane_handbook/${String(chapter + 1).padStart(2, '0')}_afh_ch${chapter}.pdf`;
export const aimSectionUrl = (chapter: number, section: number) => `${FAA_AIM}atpubs/aim_html/chap${chapter}_section_${section}.html`;
export const AIM_EXPLANATION_OF_CHANGES = aimSectionUrl(0, 0);

export const AMENDMENT_91_385 = {
  label: 'Amendment 91-385 — Federal Register Final Rule',
  href: 'https://www.govinfo.gov/content/pkg/FR-2026-11-10/pdf/2026-22953.pdf',
  issuedDate: '2026-11-10',
  effectiveDate: '2027-01-11',
} as const;
export const MAINTENANCE_RULE_TRANSITION = 'Amendment 91-385 takes effect January 11, 2027. Before that date, use the existing rules. On and after that date, use revised §§ 91.401, 91.403, 91.405 and 91.409 to confirm applicability, airworthiness limitations, how discrepancies are addressed, and the required inspections for the actual aircraft and operation. The amendment does not remove the usual annual or applicable 100-hour inspection requirement or replace § 91.213 or Part 43.';

export type Publication = {
  title: string;
  href: string;
  pdf?: string;
  code?: string;
  revision?: string;
  issuedDate?: string; // YYYY, YYYY-MM or YYYY-MM-DD, as published
  effectiveDate?: string; // When the issuing authority makes this edition applicable.
  applicability?: string;
  // Source/edition review only; does not certify website content or checklist requirements.
  verification?: { date: string; source: string; status?: 'current' | 'future-effective' | 'superseded' | 'withdrawn' };
};
const checkedACS = { date: '2026-12-26', source: ACS_DIRECTORY, status: 'current' } as const;
const checkedHandbook = { date: '2026-12-26', source: FAA_HANDBOOKS, status: 'current' } as const;
const airplaneStandard = (title: string, code: string, file: string, applicability: string): Publication => ({
  title, code, href: `${ACS_DIRECTORY}/${file}.pdf`, issuedDate: '2023-11', effectiveDate: '2024-05-31', applicability, verification: checkedACS,
});

// Shared editions and entry points. Directory and PDF links are separate:
// a directory may roll forward while an inline quotation still uses an older edition.
export const publications = {
  aim: { title: 'Aeronautical Information Manual', href: `${FAA_AIM}atpubs/aim_html/index.html`, pdf: `${FAA_AIM}media/AIM_Basic_dtd_12-24-26_Final.pdf`, code: 'AIM', revision: 'Basic', effectiveDate: '2026-12-24' },
  'pilot-controller-glossary': { title: 'Pilot/Controller Glossary', href: `${FAA_AIM}atpubs/pcg_html/index.html`, pdf: `${FAA_AIM}media/PCG_Basic_dtd_12-24-26.pdf`, code: 'PCG', revision: 'Basic', effectiveDate: '2026-12-24' },
  'private-pilot-acs': airplaneStandard('Private Pilot for Airplane Category Airman Certification Standards', 'FAA-S-ACS-6C', 'private_airplane_acs_6', 'Private Pilot, airplane. Use the task applicability for the class sought (including ASEL and AMEL).'),
  'instrument-airplane-acs': airplaneStandard('Instrument Rating – Airplane Airman Certification Standards', 'FAA-S-ACS-8C', 'instrument_rating_airplane_acs_8', 'Instrument Rating – Airplane. Apply single-engine or multiengine tasks as specified in the standard. Not the flight instructor instrument PTS.'),
  'commercial-pilot-acs': airplaneStandard('Commercial Pilot for Airplane Category Airman Certification Standards', 'FAA-S-ACS-7B', 'commercial_airplane_acs_7', 'Commercial Pilot, airplane. Use the task applicability for the class sought (including ASEL and AMEL).'),
  'flight-instructor-acs': airplaneStandard('Flight Instructor for Airplane Category Airman Certification Standards', 'FAA-S-ACS-25', 'cfi_airplane_acs_25', 'Flight Instructor – Airplane. For the separate flight instructor instrument test, see the applicable flight instructor instrument PTS.'),
  'flight-instructor-instrument-pts': { title: 'Flight Instructor Instrument Practical Test Standards for Airplane Rating and Helicopter Rating', code: 'FAA-S-8081-9E', href: `${ACS_DIRECTORY}/cfi_instrument_pts_9.pdf`, issuedDate: '2023-11', effectiveDate: '2024-05-31', verification: { date: '2026-12-26', source: PTS_DIRECTORY, status: 'current' } },
  'military-competency': { title: 'Commercial Pilot – Military Competence Airman Certification Standards', href: `${ACS_DIRECTORY}/mcn_acs.pdf`, code: 'FAA-S-ACS-12', issuedDate: '2018-08', effectiveDate: '2018-09-15', verification: checkedACS },
  'acs-companion-guide': { title: 'Airman Certification Standards Companion Guide for Pilots', href: `${ACS_DIRECTORY}/acs_companion_guide_pilots.pdf`, code: 'FAA-G-ACS-2', revision: 'Changes 1 & 2', verification: { date: '2026-12-26', source: `${ACS_DIRECTORY}/acs_companion_guide_pilots.pdf` } },
  'ac-61-65': {
    title: 'Certification: Pilots and Flight and Ground Instructors', code: 'AC 61-65', revision: 'K',
    href: AC_DIRECTORY_ENTRY('61-65'), pdf: `${FAA}/documentLibrary/media/Advisory_Circular/AC_61-65K.pdf`,
    issuedDate: '2025-11-14', verification: { date: '2026-12-26', source: AC_DIRECTORY_ENTRY('61-65'), status: 'current' },
  },
  'ac-91-67a': {
    title: 'Minimum Equipment Requirements for General Aviation Operations Under 14 CFR Part 91, § 91.213',
    code: 'AC 91-67', revision: 'A', issuedDate: '2023-10-16',
    href: `${FAA}/regulations_policies/advisory_circulars/index.cfm/go/document.information/documentID/1042212`,
    pdf: `${FAA}/documentLibrary/media/Advisory_Circular/AC_91-67A.pdf`,
    verification: { date: '2026-12-26', source: `${FAA}/regulations_policies/advisory_circulars/index.cfm/go/document.information/documentID/1042212`, status: 'current' },
  },
  'ac-91-78a': { title: 'Use of Electronic Flight Bags', code: 'AC 91-78', revision: 'A', issuedDate: '2024-02-23', href: `${FAA}/airports/resources/advisory_circulars/index.cfm/go/document.information/documentID/1042512` },
  'ac-61-136b': { title: 'FAA Approval of Aviation Training Devices and Their Use for Training and Experience', code: 'AC 61-136', revision: 'B', issuedDate: '2018-09-12', href: `${FAA}/regulations_policies/advisory_circulars/index.cfm/go/document.information/documentID/1034348` },
  'ac-60-28b': { title: 'FAA English Language Standard for an FAA Certificate Issued Under 14 CFR Parts 61, 63, 65, and 107', code: 'AC 60-28', revision: 'B', issuedDate: '2017-06-02', href: `${FAA}/regulations_policies/advisory_circulars/index.cfm/go/document.information/documentID/1031388`, pdf: `${FAA}/documentLibrary/media/Advisory_Circular/AC_60-28B_Ed_Upd_2_(5-19-25).pdf` },
  'ac-61-98': { title: 'Currency Requirements and Guidance for the Flight Review and Instrument Proficiency Check', code: 'AC 61-98', revision: 'E', issuedDate: '2024-10-30', href: AC_DIRECTORY_ENTRY('61-98'), pdf: `${FAA}/documentLibrary/media/Advisory_Circular/AC_61-98E.pdf` },
  'ac-61-135': { title: 'Conversion Process for Pilot Certificates in Accordance with the Implementation Procedures for Licensing as Part of the Bilateral Aviation Safety Agreement Between the Federal Aviation Administration and Transport Canada Civil Aviation', code: 'AC 61-135A', revision: 'Change 1', issuedDate: '2024-11-12', href: `${FAA}/documentLibrary/media/Advisory_Circular/AC_61-135A_CHG_1.pdf`, verification: { date: '2026-12-26', source: `${FAA}/documentLibrary/media/Advisory_Circular/AC_61-135A_CHG_1.pdf` } },
  'faa-easa-tipl': { title: 'FAA–EASA Technical Implementation Procedures—Licensing', href: `${FAA}/sites/faa.gov/files/EU_TIP-L.pdf`, effectiveDate: '2021-05-18', verification: { date: '2026-12-26', source: `${FAA}/sites/faa.gov/files/EU_TIP-L.pdf` } },
  'order-8900-1-5-2-23': { title: 'Flight Standards Information Management System', code: 'FAA Order 8900.1, Vol. 5, Ch. 2, Sec. 23', href: `${DRS}/browse/excelExternalWindow/DRSDOCID139147823120250903162730.0001` },
  'foreign-license-verification': { title: 'Foreign License Verification', href: `${FAA}/licenses_certificates/airmen_certification/foreign_license_verification` },
  'knowledge-testing-matrix': { title: 'FAA Airman Knowledge Testing Matrix', href: `${FAA}/training_testing/testing/testing_matrix`, issuedDate: '2026-09-25', verification: { date: '2026-12-26', source: `${FAA}/training_testing/testing/testing_matrix` } },
  '8710-1': { title: 'Airman Certificate and/or Rating Application', code: 'FAA Form 8710-1', href: `${FAA}/forms/index.cfm/go/document.information/documentID/1031493` },
  'remote-pilot': { title: 'Become a Drone Pilot', href: `${FAA}/uas/commercial_operators/become_a_drone_pilot` },
  'hartzell-2010': { title: 'Kristine Hartzell Legal Interpretation', issuedDate: '2010-12-17', href: `${FAA}/media/14131` },
  'oord-2018': { title: 'David J. Oord Legal Interpretation', issuedDate: '2018-08-02', href: `${FAA}/media/11141` },
  'jablecki-2016': { title: 'Jablecki Legal Interpretation', issuedDate: '2016-06-30', href: `${FAA}/media/11531` },
  'grannis-2016': { title: 'William Grannis Legal Interpretation', issuedDate: '2016-04-21', href: `${FAA}/sites/faa.gov/files/faa_migrate/interps/2016/Grannis_2016_Legal_Interpretation.pdf` },
  'phak': { title: 'Pilot’s Handbook of Aeronautical Knowledge', code: 'FAA-H-8083-25C', issuedDate: '2023', href: `${FAA_HANDBOOKS}/phak`, verification: checkedHandbook },
  'afh': { title: 'Airplane Flying Handbook', code: 'FAA-H-8083-3C', issuedDate: '2021', href: `${FAA_HANDBOOKS}/airplane_handbook`, verification: checkedHandbook },
  'ifh': { title: 'Instrument Flying Handbook', code: 'FAA-H-8083-15B', issuedDate: '2012', href: `${HANDBOOK_PDF}/FAA-H-8083-15B.pdf`, verification: checkedHandbook },
  'iph': { title: 'Instrument Procedures Handbook', code: 'FAA-H-8083-16B', issuedDate: '2017', href: `${FAA_HANDBOOKS}/instrument_procedures_handbook`, verification: checkedHandbook },
  'awh': { title: 'Aviation Weather Handbook', code: 'FAA-H-8083-28B', issuedDate: '2026', href: `${FAA}/regulationspolicies/handbooksmanuals/aviation/faa-h-8083-28-aviation-weather-handbook`, verification: checkedHandbook },
  'risk-management-handbook': { title: 'Risk Management Handbook', code: 'FAA-H-8083-2A', issuedDate: '2022', href: `${FAA}/regulationspolicies/handbooksmanuals/risk-management-handbook-faa-h-8083-2a`, verification: checkedHandbook },
  'instructor-handbook': { title: 'Aviation Instructor’s Handbook', code: 'FAA-H-8083-9B', issuedDate: '2020', href: `${FAA_HANDBOOKS}/aviation_instructors_handbook`, verification: checkedHandbook },
} satisfies Record<string, Publication>;
export type PublicationId = keyof typeof publications;
export const publicationCode = ({ code, revision }: Publication) => code && (revision ?
  /^[A-Z]$/.test(revision) ? `${code}${revision}` : `${code}, ${revision}` : code);
export const publicationLabel = (publication: Publication) => [publicationCode(publication), publication.title].filter(Boolean).join(' — ');
export function publicationLink(id: PublicationId, label?: string, usePdf = false) {
  const p: Publication = publications[id];
  return { label: label ?? publicationLabel(p), href: usePdf ? p.pdf ?? p.href : p.href };
}
export function publicationTuple(id: PublicationId, label?: string, usePdf = false): [string, string] {
  const reference = publicationLink(id, label, usePdf);
  return [reference.label, reference.href];
}
const withCode = (p: Publication) => `${p.title} (${publicationCode(p)})`;
export const ENDORSEMENTS_AC = publications['ac-61-65'].href;
export const ENDORSEMENTS_EDITION = publicationCode(publications['ac-61-65'])!;
export const INOPERATIVE_EQUIPMENT_AC = publications['ac-91-67a'];
export const INOPERATIVE_EQUIPMENT_GUIDANCE = [
  `${publicationCode(INOPERATIVE_EQUIPMENT_AC)}, Paragraph 4.2.2 — Deactivation (FAA Advisory Guidance)`,
  `${INOPERATIVE_EQUIPMENT_AC.pdf}#page=24`,
] as const;
export const PRIVATE_ACS = publications['private-pilot-acs'].href;
export const INSTRUMENT_ACS = publications['instrument-airplane-acs'].href;
export const COMMERCIAL_ACS = publications['commercial-pilot-acs'].href;
export const PRIVATE_ACS_TITLE = withCode(publications['private-pilot-acs']);
export const INSTRUMENT_ACS_TITLE = withCode(publications['instrument-airplane-acs']);
export const COMMERCIAL_ACS_TITLE = withCode(publications['commercial-pilot-acs']);
export const PART_61 = CFR_PART('61', 'D');
export const PART_91 = CFR_PART('91', 'F');
export const IACRA = 'https://iacra.faa.gov/';
export const FAA_BASICMED = `${FAA}/licenses_certificates/airmen_certification/basic_med`;
export const USAS_PORTAL = 'https://usas.faa.gov/';
export const USAS_FAQ = `${USAS_PORTAL}faq`;
export const FAA_DESIGNEE_LOCATOR = 'https://designee.faa.gov/designeeLocator';

// A provision-level record preserves the scope and evidence without changing
// publication currency, guide verification, or the Library's review status.
const targetedEvidence = 'docs/faa-targeted-corrections.md';
const targetedDate = '2026-12-26';
const part61Evidence = 'https://www.govinfo.gov/content/pkg/CFR-2026-title14-vol2/xml/CFR-2026-title14-vol2-part61.xml';
const ftspEvidence = 'https://www.govinfo.gov/content/pkg/CFR-2025-title49-vol9/xml/CFR-2025-title49-vol9-part1552.xml';
const scopedCheck = (id: string, title: string, href: string, scope: string, source = href) =>
  ({ id, title, href, scope, source, date: targetedDate, evidence: targetedEvidence });
export const targetedReferenceChecks = [
  { id: 'aim', title: publications.aim.title, href: publications.aim.href, source: AIM_EXPLANATION_OF_CHANGES, date: '2026-12-29', evidence: targetedEvidence, scope: 'Basic: paragraphs 1-1-18, 3-2-4, 4-4-14, 5-1-3, 5-4-9, 5-5-4 and 5-5-12' },
  { id: 'pilot-controller-glossary', title: publications['pilot-controller-glossary'].title, href: publications['pilot-controller-glossary'].href, source: FAA_AIM, date: '2026-12-29', evidence: targetedEvidence, scope: 'Basic edition identification and effective date only' },
  ...[
    ['91.401', '(c): applicability of §§ 91.405 and 91.409'],
    ['91.403', '(c) and (e): airworthiness limitations and special flight permits'],
    ['91.405', '(a), (c) and (d): discrepancies, inspection of inoperative equipment, and placarding'],
    ['91.409', '(a)–(c) and (e)–(g): inspection requirements, exceptions, and inspection program selection and approval'],
  ].map(([section, scope]) => ({
    id: `section-${section.replace('.', '-')}`, title: `14 CFR § ${section}`, href: CFR_SECTION(section),
    scope: `Amendment 91-385, effective January 11, 2027 — ${scope}`, source: AMENDMENT_91_385.href, date: '2026-12-29', evidence: targetedEvidence,
  })),
  scopedCheck('section-61-39', '14 CFR § 61.39', `${PART_61}/subpart-A/section-61.39`, '(a)(6)(i): application-month preparation; (g) and (h): separate test increments', part61Evidence),
  scopedCheck('section-61-43', '14 CFR § 61.43', `${PART_61}/subpart-A/section-61.43`, '(f)(1)–(4): retention of previously passed areas of operation', part61Evidence),
  scopedCheck('section-61-49', '14 CFR § 61.49', CFR_SECTION('61.49'), '(a): training and endorsement after failure', part61Evidence),
  scopedCheck('section-61-65', '14 CFR § 61.65', `${PART_61}/subpart-B/section-61.65`, '(d)(2)(i): recent instrument flight training before the test date', part61Evidence),
  scopedCheck('section-61-109', '14 CFR § 61.109', CFR_SECTION('61.109'), '(a)(4) and (b)(4): private airplane preparation measured from the test month', part61Evidence),
  scopedCheck('section-61-129', '14 CFR § 61.129', CFR_SECTION('61.129'), '(a)(3)(v) and (b)(3)(v): commercial airplane preparation measured from the test month', part61Evidence),
  scopedCheck('section-61-183', '14 CFR § 61.183', CFR_SECTION('61.183'), '(d)–(f): instructor knowledge requirements and FOI exceptions', part61Evidence),
  scopedCheck('section-61-213', '14 CFR § 61.213', CFR_SECTION('61.213'), '(a)(3) and (b): ground instructor FOI requirement and exceptions', part61Evidence),
  scopedCheck('ac-61-65', publications['ac-61-65'].title, publications['ac-61-65'].pdf, 'Appendix A: A.44 wording and sample status'),
  scopedCheck('knowledge-testing-matrix', publications['knowledge-testing-matrix'].title, publications['knowledge-testing-matrix'].href, 'Page 10: initial FOI and FIA authorization; retesting after failure'),
  ...[
    ['3', 'Covered flight training, providers, candidates and provider employees'],
    ['7', 'Verification of eligibility before covered training'],
    ['13', 'Initial and refresher security awareness training'],
    ['15', 'Employee and other record retention, verification methods, and Portal exceptions'],
  ].map(([section, scope]) => scopedCheck(`title49-section-1552-${section}`, `49 CFR § 1552.${section}`,
    `${FTSP_REGULATIONS}/subpart-A/section-1552.${section}`, scope, ftspEvidence)),
];
