import type { Booking } from './admin-data';
import { EMAIL_SKIPPED } from './appointment-policy';

export type ConfirmationAttempt = { sendEmail: boolean; proposalVersion?: number; terms?: { date: string; time: string } };
export type ConfirmationResult = { booking: Booking; attempt: ConfirmationAttempt; recovered?: boolean };

export function readConfirmationBooking(reply: unknown, id: string): Booking {
  const data = reply as { success?: boolean; booking?: Booking } | null;
  const b = data?.booking;
  if (data?.success !== true || b?.bookingId !== id || !b.recordVersion ||
    typeof b.status !== 'string' || typeof b.serviceType !== 'string' || typeof b.selectedDate !== 'string' ||
    typeof b.selectedTime !== 'string' || (b.communications != null && !Array.isArray(b.communications))) {
    throw new Error('The booking service did not return a usable appointment record.');
  }
  return b;
}

export function confirmationApplied(before: Booking, after: Booking, attempt: ConfirmationAttempt) {
  return after.status === 'confirmed' && !after.deletedAt && after.recordVersion !== before.recordVersion &&
    (attempt.proposalVersion !== undefined
      ? after.proposal?.version === attempt.proposalVersion && after.proposal.applied === true
      : before.status !== 'confirmed' && (!attempt.terms ||
        (after.selectedDate === attempt.terms.date && after.selectedTime === attempt.terms.time)));
}

export function confirmationStatuses(before: Booking, saved: Booking, attempt: ConfirmationAttempt, recovered: boolean) {
  const type = before.status === 'confirmed' ? 'reschedule' : 'confirmation';
  const entry = saved.communications?.find(item => item.id === `${saved.bookingId}/${type}/${saved.revision ?? 0}`);
  const email = entry?.reason === EMAIL_SKIPPED || (!attempt.sendEmail && (!recovered || entry?.status === 'not-sent')) ? 'Not requested.'
    : type === 'reschedule' && saved.revision === before.revision ? 'No email was needed; appointment terms did not change.'
    : entry?.status === 'accepted' ? 'Accepted by the email provider.'
    : entry && ['failed', 'fallback', 'not-sent'].includes(entry.status) ? 'Not sent to the applicant. Review Applicant Communications.'
    : 'Not verified yet. Check Applicant Communications before resending.';
  const unchangedCalendar = recovered && before.status === 'confirmed' &&
    saved.calendarSync?.at === before.calendarSync?.at && saved.calendarSync?.status === before.calendarSync?.status;
  const calendar = unchangedCalendar || !saved.calendarSync || saved.calendarSync.reason?.startsWith('Calendar change has not been verified')
    ? 'Synchronization not verified yet. Check Calendar Sync.'
    : saved.calendarSync.status === 'synced' ? 'Synchronized.'
    : 'Synchronization failed. Review Calendar Sync.';
  return { email, calendar };
}
