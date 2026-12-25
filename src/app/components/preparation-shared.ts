export const INITIAL_PRIVATE_DURATION = 'Allow approximately five to six hours for an initial Private Pilot practical test. Duration varies with preparation, aircraft, rating and conditions.';
export const PRIVATE_GROUND_DURATION = 'Approximately 1.5–2 hours';
export const PRIVATE_FLIGHT_DURATION = 'Approximately 1.5–2 hours';
export const PRACTICAL_TEST_PAYMENT = 'Cash is preferred; a certified cashier’s check is accepted. Personal checks and credit cards are not accepted for practical tests.';

export const EXAMINER_FLIGHT_PLANNING = {
  weightLbs: 225,
  equipment: 'Headset only',
  baggage: 'No additional baggage is anticipated.',
} as const;

const examiner = EXAMINER_FLIGHT_PLANNING;
export const EXAMINER_LOADING_DETAILS = `Examiner weight: ${examiner.weightLbs} lbs. Examiner equipment: ${examiner.equipment}. ${examiner.baggage}`;

export const PRACTICAL_TEST_FLIGHT_PLANNING = `Prepare separate weight-and-balance and performance calculations for the assigned cross-country scenario, if applicable, and the actual practical test flight. Use the passenger weights and baggage specified in the assignment for the scenario. For the actual flight, use the actual aircraft, occupants, equipment, fuel, airports and conditions. ${EXAMINER_LOADING_DETAILS}`;
