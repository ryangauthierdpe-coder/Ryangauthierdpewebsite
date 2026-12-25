export const ENDORSEMENTS_AC = 'https://www.faa.gov/regulations_policies/advisory_circulars/index.cfm/go/document.current/documentNumber/61-65';
export const INOPERATIVE_EQUIPMENT_AC = {
  title: 'Minimum Equipment Requirements for General Aviation Operations Under 14 CFR Part 91, § 91.213',
  href: 'https://www.faa.gov/regulations_policies/advisory_circulars/index.cfm/go/document.information/documentID/1042212',
  pdf: 'https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_91-67A.pdf',
} as const;
export const INOPERATIVE_EQUIPMENT_GUIDANCE = [
  'AC 91-67A, Paragraph 4.2.2 — Deactivation (FAA Advisory Guidance)',
  `${INOPERATIVE_EQUIPMENT_AC.pdf}#page=24`,
] as const;
export const ACS_DIRECTORY = 'https://www.faa.gov/training_testing/testing/acs';
export const PRIVATE_ACS = `${ACS_DIRECTORY}/private_airplane_acs_6.pdf`;
export const INSTRUMENT_ACS = `${ACS_DIRECTORY}/instrument_rating_airplane_acs_8.pdf`;
export const COMMERCIAL_ACS = `${ACS_DIRECTORY}/commercial_airplane_acs_7.pdf`;
export const PRIVATE_ACS_TITLE = 'Private Pilot for Airplane Category Airman Certification Standards (FAA-S-ACS-6C)';
export const INSTRUMENT_ACS_TITLE = 'Instrument Rating – Airplane Airman Certification Standards (FAA-S-ACS-8C)';
export const COMMERCIAL_ACS_TITLE = 'Commercial Pilot for Airplane Category Airman Certification Standards (FAA-S-ACS-7B)';
export const PART_61 = 'https://www.ecfr.gov/current/title-14/chapter-I/subchapter-D/part-61';
export const CFR_SECTION = (section: string) => `https://www.ecfr.gov/current/title-14/section-${section}`;
export const IACRA = 'https://iacra.faa.gov/';
export const USAS_PORTAL = 'https://usas.faa.gov/';
export const USAS_FAQ = `${USAS_PORTAL}faq`;
export const FAA_DESIGNEE_LOCATOR = 'https://designee.faa.gov/designeeLocator';
export const FAA_HANDBOOKS = 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation';
export const FAA_AIM = 'https://www.faa.gov/air_traffic/publications/';
