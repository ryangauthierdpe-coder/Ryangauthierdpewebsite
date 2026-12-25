import { EXAMINER } from '../site-metadata';
import { applicantResource } from '../applicant-links';
import { WST_TERMINAL } from '../appointment-policy';

export { PRACTICAL_TEST_PAYMENT } from '../booking-copy';
export { USAS_PORTAL } from '../official-references';

export const INITIAL_PRIVATE_DURATION = 'Allow approximately five to six hours for an initial Private Pilot practical test. Duration varies with preparation, aircraft, rating and conditions.';
export const PRIVATE_GROUND_DURATION = 'Approximately 1.5–2 hours';
export const PRIVATE_FLIGHT_DURATION = 'Approximately 1.5–2 hours';
export const TRAINING_LOG_GUIDANCE = 'Under § 61.51(h), document training received with a description and duration of the lesson and the authorized instructor’s legible endorsement, signature, certificate number, and applicable recent experience end date or certificate expiration date. Training received (dual received) and PIC time may overlap when each independently meets its logging requirements. Do not count the same flight twice toward a total.';
export const FOREIGN_CHECKLIST = applicantResource('foreign').href;
export const FOREIGN_DOCUMENTS = 'If required by your specific certification basis, have your current foreign pilot license, FAA verification letter, and supporting documents available. Confirm what applies to your application with your instructor or examiner.';
export const USAS_GUIDANCE = 'If you have a foreign address and no U.S. physical address of record with the FAA, designate a U.S. Agent for Service as required by 14 CFR Part 3, Subpart C. The agent’s address does not replace your own address in IACRA.';

export const EXAMINER_FLIGHT_PLANNING = EXAMINER.flightPlanning;
export const PREPARATION_PRIVACY = 'Review the materials before test day, preferably with your recommending instructor. Your guide progress is saved on this device and is not submitted to Ryan.';
export const PREPARATION_INTAKE = `For practical tests, Ryan routinely requests only the information on the appointment request form in advance. You do not need to send your completed checklist, logbook, endorsements, aircraft records, or flight planning ahead of time. IACRA is the separate FAA certification application. Follow your written confirmation for the approved meeting location. At WST, meet at ${WST_TERMINAL}, not at Ryan’s office.`;
export const PREPARATION_SCOPE = 'The guide is a preparation aid, not a training syllabus or an additional exam. It does not replace the applicable FAA standards or your instructor’s assessment of readiness.';

const examiner = EXAMINER_FLIGHT_PLANNING;
export const EXAMINER_LOADING_DETAILS = `Examiner weight: ${examiner.weightLbs} lbs. Examiner equipment: ${examiner.equipment}. ${examiner.baggage}`;

export const PRACTICAL_TEST_FLIGHT_PLANNING = `Prepare separate weight-and-balance and performance calculations for the assigned cross-country scenario, if applicable, and the actual practical test flight. Use the passenger weights and baggage specified in the assignment for the scenario. For the actual flight, use the actual aircraft, occupants, equipment, fuel, airports and conditions. ${EXAMINER_LOADING_DETAILS}`;
