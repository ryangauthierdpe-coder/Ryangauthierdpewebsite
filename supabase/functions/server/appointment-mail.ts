import { applicantPreparationEmail } from './applicant-resources.ts';
import { ALTERNATE_NOTICE, applicantCalendarUrl, appointmentDate, easternTimestamp, locationReady, money, POLICY_PATH, serviceFeeCents, serviceLabel, TRAVEL_POLICY, WST_NAME, ZOOM_CONFIRMATION, ZOOM_LOCATION, type MessageType, type ProposalView } from './appointment-policy.ts';
import { isAdministrative } from './scheduling.ts';

export const RYAN = 'RyanGauthierDPE@gmail.com';
export const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
export const plainLines = (value: unknown) => escapeHtml(value).replace(/\r?\n/g, '<br>');
export function mailbox(value: unknown) {
  if (typeof value !== 'string' || value.length > 254 || /[\r\n]/.test(value)) return undefined;
  const email = value.trim();
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email) ? email : undefined;
}
const cleanSubject = (value: string) => value.replace(/[\u0000-\u001f\u007f]+/g, ' ').slice(0, 220);
const row = (label: string, value: unknown) => value === undefined || value === '' ? '' : `<strong>${label}:</strong> ${plainLines(value)}<br>`;
export const link = (label: string, href: string) => `<a style="color:#065f46;font-weight:600" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
const contact = `<p>Questions? Contact Ryan at ${link(RYAN, `mailto:${RYAN}`)} or 860-912-3283.</p>`;
const policies = `<p>${link('Payment and Cancellation Policies', `https://dperyan.com${POLICY_PATH}`)}</p>`;
const wrap = (heading: string, body: string) => `<div style="max-width:640px;margin:auto;padding:20px;font:16px/1.55 Arial,sans-serif;color:#172d30"><p style="color:#065f46;font-weight:700">RYAN GAUTHIER · DESIGNATED PILOT EXAMINER</p><h1 style="font-size:24px;line-height:1.25">${escapeHtml(heading)}</h1>${body}</div>`;
export type Envelope = { from: string; to: string[]; cc?: string[]; reply_to?: string; subject: string; html: string };
type BookingMailOptions = { proposal?: ProposalView; reviewUrl?: string; notice?: string };

export function renderAppointmentMail(type: MessageType, b: any, options: BookingMailOptions = {}): Envelope {
  const internal = ['request-alert', 'proposal-accepted', 'proposal-declined'].includes(type);
  const admin = isAdministrative(b.serviceType) || b.serviceType === 'atp';
  const pending = ['receipt', 'request-alert', 'pending-update', 'decline'].includes(type);
  const currentProposal = options.proposal;
  const data = currentProposal ?? b;
  const approved = data.approvedLocation;
  const date = appointmentDate(data.selectedDate);
  const time = data.selectedTime === 'Time to be arranged' ? data.selectedTime : `${data.selectedTime} Eastern Time`;
  const requestedMode = ['receipt', 'request-alert'].includes(type) ? b.requestedAppointmentMode ?? b.appointmentMode : b.appointmentMode;
  const requested = requestedMode === 'remote' ? `${ZOOM_LOCATION} (pending eligibility review)` :
    admin ? (locationReady(b) ? b.location : '') : b.requestedAirport || (b.requestedLocationChoice === 'wst' ? WST_NAME : '');
  const location = currentProposal ? [approved.airport, approved.address].filter(Boolean).join(', ') : locationReady(b) ? b.location : '';
  const originalRating = b.retestCertificationType || b.retestCertType;
  const preparation = applicantPreparationEmail({ serviceType: b.serviceType, retestCertificationType: originalRating });
  const showLocation = pending ? requested : location;
  const details = `<p>${row('Service', serviceLabel(b.serviceType))}${row(pending ? 'Requested date' : 'Date', date)}${row(pending ? 'Requested time' : 'Time', time)}${row(pending ? 'Requested location or format' : 'Location or format', showLocation)}${!pending && showLocation && type !== 'cancellation' ? row('Meeting instructions', approved?.instructions) : ''}${row('Original certificate or rating', originalRating && serviceLabel(originalRating))}${row('Original test date', b.originalTestDate)}${row('Portions remaining', b.portionsRemaining)}</p>`;
  const fee = serviceFeeCents(data.examFee);
  const travel = data.travelFeeCents ?? 0;
  const fees = fee === undefined ? '' : `<p>${row(admin ? 'Processing fee' : 'Practical test fee', money(fee))}${travel ? row('Travel fee', money(travel)) + row('Total appointment fee', money(fee + travel)) : ''}</p>`;
  const calendar = applicantCalendarUrl(b);
  const calendarLink = calendar ? `<p>${link('Add to Google Calendar', calendar)}</p>` : '';
  const greeting = `<p>Dear ${escapeHtml(b.name)},</p>`;
  const wait = '<p>This is not a confirmed appointment. Please wait for Ryan’s written confirmation before making travel or other arrangements.</p>';
  const exceptionNotice = !admin && b.requestedLocationChoice === 'alternate' ? `<p>${ALTERNATE_NOTICE}</p>` : '';
  let heading: string;
  let body: string;
  switch (type) {
    case 'request-alert':
      heading = 'New Appointment Request';
      body = `<p>A new request is pending review.</p>${details}<p>${row('Name', b.name)}${row('Email', b.email)}${row('Phone', b.phone)}${row('Aircraft', b.aircraftMakeModel)}${row('Notes', b.notes)}${row('Alternate location information', b.requestedLocationNotes)}</p><p>${link('Go to Admin Dashboard', 'https://dperyan.com/admin')}</p>`;
      break;
    case 'receipt':
      heading = 'Appointment Request Received';
      body = `${greeting}<p>Thank you. Ryan received your request and will review the requested date, time, location, and format.</p>${wait}${details}${fees}${!admin ? `<p>${TRAVEL_POLICY}</p>` : ''}${exceptionNotice}${preparation}<p>${options.notice ? plainLines(options.notice) : 'If you do not receive confirmation within 24 hours, contact Ryan to follow up.'}</p>${contact}`;
      break;
    case 'proposal':
    case 'revised-proposal':
      heading = type === 'proposal' ? 'Appointment Proposal' : 'Revised Appointment Proposal';
      body = `${greeting}<p>Ryan has proposed the following appointment terms. ${b.status === 'confirmed' ? 'This proposal does not change your existing confirmed appointment.' : 'The appointment remains pending.'} Your acceptance and Ryan’s final confirmation are both required.</p>${details}${fees}${currentProposal?.remarks ? `<p>${row('Remarks', currentProposal.remarks)}</p>` : ''}${currentProposal && `<p>${row('Proposal expires', easternTimestamp(currentProposal.expiresAt))}</p>`}<p>${link('Review Appointment Proposal', options.reviewUrl ?? '')}</p><p>Opening the link does not accept the proposal. Choose Accept or Decline on the review page. No payment is collected.</p>${contact}`;
      break;
    case 'proposal-accepted':
    case 'proposal-declined':
      heading = type === 'proposal-accepted' ? 'Appointment Proposal Accepted' : 'Appointment Proposal Declined';
      body = `<p>${escapeHtml(b.name)} responded to proposal version ${currentProposal?.version}. No appointment status changed.</p>${details}${fees}<p>${link('Review Appointment in Admin Dashboard', 'https://dperyan.com/admin')}</p>`;
      break;
    case 'confirmation':
    case 'reschedule':
      heading = type === 'confirmation' ? 'Appointment Confirmed' : 'Appointment Updated';
      body = `${greeting}<p>${type === 'confirmation' ? 'Ryan has confirmed your appointment.' : 'Ryan has updated your confirmed appointment. Use the details below and replace or update any personal calendar entry for the previous appointment.'}</p>${details}${fees}${b.appointmentMode === 'remote' ? `<p>${type === 'confirmation' ? ZOOM_CONFIRMATION : 'Ryan will verify the Zoom joining details for the updated appointment and send any changes separately.'}</p>` : ''}${preparation}${calendarLink}${policies}${contact}`;
      break;
    case 'pending-update':
      heading = 'Pending Appointment Request Updated';
      body = `${greeting}<p>Ryan updated the details under review.</p>${wait}${details}${exceptionNotice}${contact}`;
      break;
    case 'decline':
      heading = 'Appointment Request Declined';
      body = `${greeting}<p>Ryan is unable to accommodate this request. The appointment was not confirmed.</p>${details}<p>${admin ? 'Please reach out if you would like to discuss another date.' : 'Please reach out if you would like to discuss another date at Westerly.'}</p>${contact}`;
      break;
    case 'cancellation':
      heading = 'Appointment Cancelled';
      body = `${greeting}<p>Ryan has cancelled the confirmed appointment below. Please remove any personal calendar entry you created. Contact Ryan if you would like to reschedule.</p>${details}${policies}${contact}`;
      break;
    case 'reminder':
      heading = 'Appointment Reminder';
      body = `${greeting}<p>This is a reminder of your upcoming confirmed appointment.</p>${details}${b.appointmentMode === 'remote' ? '<p>Use the Zoom details sent separately. Contact Ryan if you have not received them.</p>' : ''}${!admin ? '<p>Review weather and aircraft suitability before departure, and contact Ryan if conditions may prevent a safe practical test.</p>' : ''}${preparation}${contact}`;
      break;
    case 'zoom':
      heading = 'Zoom Meeting Details';
      body = `${greeting}<p>Use the link below to join your confirmed administrative appointment.</p>${details}<p>${link('Join Zoom Meeting', b.zoomLink)}</p>${b.zoomInstructions ? `<p>${row('Zoom instructions', b.zoomInstructions)}</p>` : ''}${preparation}${contact}`;
      break;
  }
  return {
    from: `${type === 'request-alert' ? 'DPE Booking System' : 'Ryan Gauthier DPE'} <noreply@dperyan.com>`,
    to: [internal ? RYAN : b.email],
    ...(!internal && !['reminder', 'proposal', 'revised-proposal', 'zoom'].includes(type) ? { cc: [RYAN] } : {}),
    reply_to: internal ? mailbox(b.email) : RYAN,
    subject: cleanSubject(`${heading}${internal ? ` — ${b.name}` : ['confirmation', 'reschedule', 'reminder', 'cancellation'].includes(type) ? ` - ${date}` : ''}`),
    html: wrap(heading, body),
  };
}

export function renderWebsiteMessage(kind: 'feedback' | 'chat' | 'contact', input: { name: string; email?: string; phone?: string; message: string; subject?: string }): Envelope {
  const heading = kind === 'feedback' ? 'Preparation Guide Feedback' : kind === 'contact' ? 'Website Contact Form' : 'New Message from Website';
  return {
    from: 'DPE Website Contact <noreply@dperyan.com>', to: [RYAN], reply_to: input.email,
    subject: cleanSubject(kind === 'feedback' ? heading : `${input.subject || heading} - ${input.name}`),
    html: wrap(heading, `<p>${row('Name', input.name || 'Anonymous')}${row('Email', input.email)}${row('Phone', input.phone)}${row('Subject', input.subject)}</p><div style="background:#f3f1e9;padding:16px">${plainLines(input.message)}</div>`),
  };
}

export async function sendEnvelope(mail: Envelope, idempotencyKey?: string) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return { ok: false as const, reason: 'Email provider is not configured.' };
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(9000),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }) },
      body: JSON.stringify(mail),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return {
      ok: false as const, reason: `Email provider rejected the request (HTTP ${response.status}).`,
      domainRejected: response.status === 403 && /domain|verif/i.test(String(result.message ?? '')),
      uncertain: response.status >= 500,
    };
    return { ok: true as const, id: typeof result.id === 'string' ? result.id : undefined };
  } catch {
    return { ok: false as const, reason: 'No response from the email provider. Check the provider activity before resending.', uncertain: true };
  }
}

export function fallbackEnvelope(mail: Envelope, type: MessageType): Envelope | undefined {
  if (type === 'request-alert') return { ...mail, from: 'DPE Booking System <noreply@resend.dev>' };
  if (['proposal', 'revised-proposal', 'zoom', 'proposal-accepted', 'proposal-declined'].includes(type)) return undefined;
  return {
    from: 'Ryan Gauthier DPE <noreply@resend.dev>', to: [RYAN], reply_to: mailbox(mail.to[0]),
    subject: `[COPY FOR YOUR RECORDS] ${mail.subject}`,
    html: `<p>The applicant notification was not accepted by the email provider. Intended recipient: ${escapeHtml(mail.to[0])}. Contact the applicant directly if needed.</p>${mail.html}`,
  };
}
