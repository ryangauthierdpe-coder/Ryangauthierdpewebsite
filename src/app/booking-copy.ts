export { POLICY_PATH as BOOKING_POLICIES, PRACTICAL_TEST_PAYMENT } from './appointment-policy';
export const RETEST_FEES_HEADING = 'Retest Fees and Continuations';

export const APPOINTMENT_LABELS = {
  availability: 'Check Availability',
  request: 'Request an Appointment',
  requestTitle: 'Appointment Request',
  pending: 'Pending Confirmation',
  confirmed: 'Confirmed Appointment',
} as const;

export const WAIT_FOR_CONFIRMATION = 'An appointment request is not a confirmed appointment. Wait for written confirmation from Ryan before making travel or other arrangements.';
export const GENERAL_INQUIRY_PRIVACY = 'Please do not include sensitive personal information, FAA Tracking Numbers (FTNs), certificate numbers, or document contents.';

export const CANCELLATION_FEE_NOTICE = 'A $200 cancellation fee applies if a scheduled practical test must be cancelled for any of the following reasons:';
export const CANCELLATION_REASONS = [
  'Missing or incomplete training documentation',
  'Training requirements not satisfied',
  'Pre-existing aircraft airworthiness discrepancies',
  'Experience requirements not met',
  'Eligibility requirements not met',
] as const;
export const WEATHER_RESCHEDULING = 'Rescheduling due to adverse weather incurs no fee. Please notify Ryan as soon as possible if the forecast is below your personal minimums so he can work with you to find another date.';
