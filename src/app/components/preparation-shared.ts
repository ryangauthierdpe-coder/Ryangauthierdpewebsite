export const INITIAL_PRIVATE_DURATION = 'Allow approximately five to six hours for an initial Private Pilot practical test. Duration varies with preparation, aircraft, rating and conditions.';
export const PRIVATE_GROUND_DURATION = 'Approximately 1.5–2 hours';
export const PRIVATE_FLIGHT_DURATION = 'Approximately 1.5–2 hours';
export const PRACTICAL_TEST_PAYMENT = 'Cash is preferred; a certified cashier’s check is accepted. Personal checks and credit cards are not accepted for practical tests.';
export const TRAINING_LOG_GUIDANCE = 'Under § 61.51(h), document training received with a description and duration of the lesson and the authorized instructor’s legible endorsement, signature, certificate number, and applicable recent experience end date or certificate expiration date. Training received (dual received) and PIC time may overlap when each independently meets its logging requirements. Do not count the same flight twice toward a total.';
export const FOREIGN_CHECKLIST = '/#service-foreign';
export const USAS_PORTAL = 'https://usas.faa.gov/';
export const FOREIGN_DOCUMENTS = 'If required by your specific certification basis, have your current foreign pilot license, FAA verification letter, and supporting documents available. Confirm what applies to your application with your instructor or examiner.';
export const USAS_GUIDANCE = 'If you have a foreign address and no U.S. physical address of record with the FAA, designate a U.S. Agent for Service as required by 14 CFR Part 3, Subpart C. The agent’s address does not replace your own address in IACRA.';

export const EXAMINER_FLIGHT_PLANNING = {
  weightLbs: 225,
  equipment: 'Headset only',
  baggage: 'No additional baggage is anticipated.',
} as const;

const examiner = EXAMINER_FLIGHT_PLANNING;
export const EXAMINER_LOADING_DETAILS = `Examiner weight: ${examiner.weightLbs} lbs. Examiner equipment: ${examiner.equipment}. ${examiner.baggage}`;

export const PRACTICAL_TEST_FLIGHT_PLANNING = `Prepare separate weight-and-balance and performance calculations for the assigned cross-country scenario, if applicable, and the actual practical test flight. Use the passenger weights and baggage specified in the assignment for the scenario. For the actual flight, use the actual aircraft, occupants, equipment, fuel, airports and conditions. ${EXAMINER_LOADING_DETAILS}`;
