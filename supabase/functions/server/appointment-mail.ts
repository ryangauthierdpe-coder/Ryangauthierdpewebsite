import { applicantPreparationEmail, MEETING_LOCATION, resolvePracticalRating } from './applicant-resources.ts';
import { initialScenarios, scenarioGuide, scenarioKind, scenarioMessages, scenarioWording, type ScenarioDraft } from './scenario-policy.ts';
import { addCivilDays } from './availability-policy.ts';
import { ADMIN_OFFICE, applicantCalendarUrl, appointmentDate, easternTimestamp, FOLLOW_UP_EMAIL, locationReady, money, POLICY_PATH, PRACTICAL_TEST_PAYMENT, serviceFeeCents, serviceLabel, usesAdministrativeLocation, WST_NAME, ZOOM_LOCATION, type MessageType, type Postponement, type ProposalView } from './appointment-policy.ts';
import { bookingRange, easternDate, FOLLOW_UP_TIME, getService, isDate } from './scheduling.ts';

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
function applicantGreeting(name: unknown) {
  if (typeof name !== 'string' || name.includes(',')) return 'Hello,';
  const [first, last] = name.trim().split(/\s+/);
  // The booking form stores a full name. Avoid guessing from initials, titles,
  // surname-first entries, or a single name with no given-name field.
  return last && /^\p{L}[\p{L}\p{M}'’-]*$/u.test(first) && [...first].length > 1 &&
    !/^(?:mr|mrs|ms|miss|mx|dr|capt|captain|prof)$/i.test(first)
    ? `Hi ${escapeHtml(first)},` : 'Hello,';
}
const row = (label: string, value: unknown) => value === undefined || value === '' ? '' : `<strong>${label}:</strong> ${plainLines(value)}<br>`;
export const link = (label: string, href: string) => `<a style="color:#065f46;font-weight:600" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
const signature = `<p>Best,<br>Ryan Gauthier<br>Designated Pilot Examiner<br>${link(RYAN, `mailto:${RYAN}`)}<br>860-912-3283</p>`;
const policies = `<p>${link('Payment and Cancellation Policies', `https://dperyan.com${POLICY_PATH}`)}</p>`;
const wrap = (heading: string, body: string) => `<div style="max-width:640px;margin:auto;padding:20px;font:16px/1.55 Arial,sans-serif;color:#172d30"><p style="color:#065f46;font-weight:700">Ryan Gauthier · Designated Pilot Examiner</p><h1 style="font-size:24px;line-height:1.25">${escapeHtml(heading)}</h1>${body}</div>`;
export type Envelope = { from: string; to: string[]; cc?: string[]; reply_to?: string; subject: string; html: string };
type BookingMailOptions = { proposal?: ProposalView; reviewUrl?: string; notice?: string; previous?: MailTerms; scenario?: ScenarioDraft; reconfirmed?: boolean; now?: number };
const adminUrl = (id: string) => `https://dperyan.com/admin#appointment=${encodeURIComponent(id)}`;
const dateLabel = (value: unknown) => isDate(value) ? appointmentDate(value) : '';
const timeLabel = (day: string, time: string) => time === FOLLOW_UP_TIME ? time : bookingRange(day, time) ? `${time} Eastern Time` : '';
const timeAndDate = (day: string, time: string) => [dateLabel(day), timeLabel(day, time)].filter(Boolean).join(' · ');
const requestLocation = (b: any) => (b.requestedAppointmentMode ?? b.appointmentMode) === 'remote' ? `${ZOOM_LOCATION} (pending eligibility review)` :
  usesAdministrativeLocation(b.serviceType) ? ADMIN_OFFICE : b.requestedAirport || (b.requestedLocationChoice === 'wst' ? WST_NAME : '');
export const requestPreference = (b: any) => ({ selectedDate: b.selectedDate, selectedTime: b.selectedTime, location: requestLocation(b) });
type MailTerms = {
  selectedDate: string; selectedTime: string; location: string; instructions?: string; format?: string;
  service?: string; serviceFee?: number; travelFee?: number;
};
export function mailTerms(b: any, proposed = false): MailTerms {
  return {
    selectedDate: b.selectedDate, selectedTime: b.selectedTime,
    location: proposed ? [b.approvedLocation?.airport, b.approvedLocation?.address].filter(Boolean).join(', ') : locationReady(b) ? b.location : '',
    instructions: b.approvedLocation?.instructions,
    format: b.appointmentMode === 'remote' ? 'Remote Technology' : b.appointmentMode === 'in-person' ? 'In Person' : undefined,
    service: b.serviceType ? serviceLabel(b.serviceType) : undefined,
    serviceFee: serviceFeeCents(b.examFee), travelFee: b.travelFeeCents ?? (locationReady(b) ? 0 : undefined),
  };
}
function changes(previous: MailTerms | undefined, next: MailTerms, feeLabel: string) {
  if (!previous) return '';
  const whenChanged = previous.selectedDate !== next.selectedDate || previous.selectedTime !== next.selectedTime;
  const before = timeAndDate(previous.selectedDate, previous.selectedTime), after = timeAndDate(next.selectedDate, next.selectedTime);
  const fee = (amount?: number) => amount === undefined ? '' : money(amount);
  const rows = [
    ...(whenChanged ? [row('Previous Appointment Date and Time', before), row('Updated Appointment Date and Time', after)] : []),
    ...([
      ['Service', previous.service, next.service], ['Location', previous.location, next.location], ['Format', previous.format, next.format],
      [feeLabel, fee(previous.serviceFee), fee(next.serviceFee)], ['Travel Fee', fee(previous.travelFee), fee(next.travelFee)],
    ] as const).filter(([, old, value]) => old !== value && value).map(([label, old, value]) => row(label, old ? `${old} → ${value}` : value)),
    ...(previous.instructions !== next.instructions ? [row('Meeting Instructions', 'Updated; see the revised details below.')] : []),
  ].join('');
  return rows ? `<h2 style="font-size:18px">What Changed</h2><p>${rows}</p>` : '';
}
const practicalLocationNotice = 'Published practical test availability is based on appointments at Westerly State Airport (WST). Applicants should plan to test at Westerly. Alternate testing locations are accommodated only in exceptional circumstances, significantly limit scheduling availability, and may require a different appointment date and additional travel fees.';

function confirmationPreparation(b: any, preparation: string, now: number) {
  if (!scenarioKind(b) || b.scenario?.notRequired || !isDate(b.selectedDate)) return preparation;
  const issued = scenarioMessages(b).some(entry => entry.status === 'accepted' || entry.status === 'external');
  const timing = issued
    ? 'Please keep the practical test scenario I’ve already provided. It may still apply to your appointment. I’ll contact you directly if any planning requirements or instructions change.'
    : easternDate(new Date(now)) > addCivilDays(b.selectedDate, -10)
      ? 'I’ll provide your personalized practical test scenario as soon as practicable. It will outline any assigned planning requirements and additional preparation instructions specific to your appointment. If you have questions in the meantime, please contact me directly.'
      : 'You can expect to receive your personalized practical test scenario approximately 10 days before your scheduled practical test. This scenario will outline any assigned planning requirements and additional preparation instructions specific to your appointment. If you have not received your scenario by that time, please contact me directly.';
  return `<h2 style="font-size:18px">Practical Test Scenario</h2><p>${timing}</p>${preparation}`;
}

const scenarioCertificates = {
  'private-pilot': ['Private Pilot', 'Be prepared to explain your route selection, airspace considerations, diversion options, and associated risk management decisions.'],
  instrument: ['Instrument Rating', 'Be prepared to explain your departure and arrival procedures, approach options, alternate requirements, and associated risk management decisions.'],
  commercial: ['Commercial Pilot', 'Be prepared to explain your operational decisions, aircraft limitations, contingency planning, and associated risk management considerations.'],
} as const;

// FAA NASR display names for the standard departure fields and built-in
// destinations. Other airport selections retain the examiner's saved text.
const standardAirportLabels = [
  [/^(?:K?WST|Westerly State Airport(?: Terminal)?\s*(?:\(K?WST\))?)$/i, 'WST – Westerly State Airport, Westerly, RI'],
  [/^(?:K?GON|Groton[–-]New London Airport\s*(?:\(K?GON\))?)$/i, 'GON – Groton–New London Airport, Groton (New London), CT'],
  [/^(?:K?MVY|Martha['’]s Vineyard Airport\s*\(K?MVY\))$/i, "MVY – Martha's Vineyard Airport, Vineyard Haven, MA"],
  [/^(?:K?BDL|Bradley International Airport\s*\(K?BDL\))$/i, 'BDL – Bradley International Airport, Windsor Locks, CT'],
  [/^(?:K?LEB|LEB\s*[–-]\s*Lebanon Muni,\s*Lebanon,\s*NH)$/i, 'LEB – Lebanon Municipal Airport, Lebanon, NH'],
] as const;
function scenarioAirportLabel(value: string, meeting?: { kind: string; airport: string; address: string }) {
  // A legacy departure can contain the meeting address. Remove only the
  // recorded address or a recognizable street-address line, not custom names.
  const address = meeting?.address;
  const airportText = meeting && address && value.trim() === address.trim()
    ? (meeting.kind === 'WST' || meeting.kind === 'GON' ? meeting.kind : meeting.airport || '')
    : address ? value.replace(address, '') : value;
  const withoutAddress = airportText
    .replace(/(?:^|[,;\n]|[–—]|\s+-)\s*\d+[A-Z]?\s+[^,;\n]*?\b(?:road|rd|street|st|avenue|ave|boulevard|blvd|drive|dr|lane|ln|highway|hwy|way|parkway|pkwy|court|ct|place|pl|terrace|ter)\b\.?(?=\s*[,;\n]|\s*$)/gi, '')
    .replace(/^[\s,;–—]+|[\s,;–—]+$/g, '');
  const directlyMatched = standardAirportLabels.find(([pattern]) => pattern.test(withoutAddress));
  if (directlyMatched) return directlyMatched[1];
  if (/^Westerly State Airport Terminal,\s*Westerly,\s*RI(?:\s+\d{5})?$/i.test(withoutAddress)) return standardAirportLabels[0][1];
  return withoutAddress.replace(/^(.*?\s[–—]\s[^,]+?) (Muni|Intl)(?=,|$)/, (_, name, suffix) =>
    `${name} ${suffix === 'Muni' ? 'Municipal' : 'International'} Airport`);
}

const scenarioSection = (title: string, content: string) =>
  `<h2 style="margin:22px 0 6px;font-size:18px;line-height:1.3;color:#0e2035">${escapeHtml(title)}</h2>${content}`;
const scenarioPounds = (weight: string) => Number(weight) === 1 ? `${weight} lb` : `${weight} lbs`;
function scenarioLoading(s: ScenarioDraft, pilotWeight?: string) {
  const cell = 'padding:7px 6px;text-align:left;vertical-align:top;border-bottom:1px solid #dce5e2;overflow-wrap:anywhere';
  const combined = s.baggageMode === 'combined' && s.passengers.length > 0;
  const rows = [
    ['Pilot', pilotWeight ? scenarioPounds(pilotWeight) : 'Your actual weight', scenarioPounds(s.pilotBaggage)],
    ...s.passengers.map(({ weight, baggage }, i) =>
      [`Passenger ${i + 1}`, scenarioPounds(weight), combined ? 'Combined' : scenarioPounds(baggage)]),
  ].map(([occupant, weight, baggage]) =>
    `<tr><th scope="row" style="${cell};font-weight:600">${escapeHtml(occupant)}</th><td style="${cell}">${escapeHtml(weight)}</td><td style="${cell}">${escapeHtml(baggage)}</td></tr>`).join('');
  return `<table width="100%" cellpadding="0" cellspacing="0" aria-label="Scenario Aircraft Loading" style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:14px;line-height:1.45"><thead><tr>${['Occupant', 'Weight', 'Baggage'].map(label => `<th scope="col" style="${cell};background-color:#eaf2ef;color:#0e2035">${label}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>${combined ? `<p style="margin:8px 0 0;font-size:14px">${row('Combined Passenger Baggage', scenarioPounds(s.baggage))}</p>` : ''}`;
}

function renderPracticalTestScenario(b: any, s: ScenarioDraft, terms: MailTerms, fees: string): Envelope {
  const kind = scenarioKind(b);
  const certificate = kind ? scenarioCertificates[kind] : undefined;
  const heading = certificate ? `${certificate[0]} Practical Test Scenario` : 'Practical Test Scenario';
  const guide = scenarioGuide(b);
  const wording = scenarioWording(s);
  const meetingLink = b.approvedLocation?.kind === 'WST' ? `<p>${link('Westerly Meeting Instructions', `https://dperyan.com${MEETING_LOCATION}`)}</p>` : '';
  const travel = terms.travelFee ?? 0;
  const scenarioFee = terms.serviceFee === 0 && !travel ? '<p>No fee due.</p>' : `${fees}<p>${PRACTICAL_TEST_PAYMENT}</p>`;
  const departure = scenarioAirportLabel(wording.departure, b.approvedLocation);
  const destination = s.chooseAirport ? wording.destination : scenarioAirportLabel(wording.destination, b.approvedLocation);
  // The unchanged built-in instructions are covered by the shared planning
  // section. Preserve examiner-entered wording, including edited defaults.
  const instructionLines = wording.instructions.split(/\r?\n/);
  // Respect an explicitly assigned load in existing free text without guessing
  // from surrounding prose or adding a new field to the composer.
  const assigned = instructionLines.flatMap((line, index) => {
    const match = /^\s*(?:(?:hypothetical|scenario) )?pilot(?:'s)? weight:\s*(\d{1,5}(?:\.\d{1,2})?)\s+lbs?\.?\s*$/i.exec(line);
    return match && Number(match[1]) > 0 ? [{ index, weight: match[1] }] : [];
  });
  const pilotAssignment = assigned.length === 1 ? assigned[0] : undefined;
  const extraInstructions = instructionLines.filter((_, index) => index !== pilotAssignment?.index).join('\n').trim();
  const additional = extraInstructions && (!kind || extraInstructions !== initialScenarios[kind].instructions)
    ? `<p>${plainLines(extraInstructions)}</p>` : '';
  const airportChoice = s.chooseAirport
    ? '<p>Choose an appropriate destination airport for the assigned area. Be prepared to justify your choice based on runway suitability, services, and ground transportation.</p>' : '';
  const planning = `<p>Prepare ${s.rules === 'IFR' ? 'an IFR' : 'a VFR'} cross-country flight plan, including navigation, weather, fuel requirements, weight and balance, and takeoff and landing performance.${certificate ? ` ${certificate[1]}` : ''}</p>${airportChoice}${additional}`;
  const body = [
    `<p>${applicantGreeting(b.name)}</p><p>Here is your assigned cross-country scenario and what to prepare for your practical test.</p>`,
    scenarioSection('Appointment Details', `<p>${row('Appointment Date', dateLabel(terms.selectedDate))}${row('Appointment Time', timeLabel(terms.selectedDate, terms.selectedTime))}${row('Practical Test Meeting Location', terms.location)}${row('Meeting Instructions', terms.instructions)}${row('Aircraft', b.aircraftMakeModel)}</p>${meetingLink}`),
    scenarioSection(`Assigned ${s.rules} Cross-Country Scenario`, `<p>${plainLines(wording.purpose)}</p>${wording.event || wording.arrival ? `<p>${row('Event Start Time', wording.event)}${row('Arrival or Event Details', wording.arrival)}</p>` : ''}`),
    scenarioSection('Departure and Destination Airports', `<p>${row('Departure Airport', departure || 'Not specified')}${row(s.chooseAirport ? 'Destination Venue or Area' : 'Destination Airport', destination || 'Not specified')}</p>`),
    scenarioSection('Scenario Aircraft Loading', scenarioLoading(s, pilotAssignment?.weight)),
    scenarioSection('Flight Planning', planning),
    `<div style="padding:1px 12px 3px;background-color:#f0f5f3;border-left:3px solid #4c7a69">${scenarioSection('Actual Test Flight Planning', '<p>Prepare separate weight and balance and performance calculations using the actual aircraft loading and conditions. I weigh 225 lbs and will bring only a headset. The assigned scenario passengers and baggage may differ from the actual test flight loading.</p>')}</div>`,
    scenarioSection('Practical Test Fee and Payment Information', scenarioFee),
    scenarioSection('Preparation Guide and Payment Policies', `<p>${link(guide.label, `https://dperyan.com${guide.href}`)}<br>${link('Payment and Cancellation Policies', `https://dperyan.com${POLICY_PATH}`)}</p>`),
    `<p>You do not need to submit your flight planning in advance. Please reply to confirm receipt of this scenario.</p><p>All the best,</p><p>Ryan Gauthier<br>Designated Pilot Examiner<br>${link(RYAN, `mailto:${RYAN}`)}<br>860-912-3283</p>`,
  ].join('');
  return { from: 'Ryan Gauthier DPE <noreply@dperyan.com>', to: [b.email], reply_to: RYAN,
    subject: cleanSubject([heading, dateLabel(terms.selectedDate)].filter(Boolean).join(' — ')), html: wrap(heading, body) };
}

export function renderAppointmentMail(type: MessageType, b: any, options: BookingMailOptions = {}): Envelope {
  // Older records keep their communication type and retry identity, but a
  // retry of their postponed-appointment confirmation uses the current copy.
  if (type === 'reschedule' && options.reconfirmed === true) type = 'confirmation';
  const internal = ['request-alert', 'proposal-accepted', 'proposal-declined'].includes(type);
  const admin = usesAdministrativeLocation(b.serviceType);
  const feeLabel = admin ? 'Administrative Service Fee' : 'Practical Test Fee';
  const pending = ['receipt', 'request-alert', 'pending-update', 'decline'].includes(type);
  const currentProposal = options.proposal;
  const data = currentProposal ?? b;
  const terms = mailTerms(data, Boolean(currentProposal));
  const preference = b.originalRequest ?? requestPreference(b);
  const detailsData = ['receipt', 'request-alert', 'decline'].includes(type) ? preference : terms;
  const date = dateLabel(detailsData.selectedDate);
  const originalRating = currentProposal?.correction ? resolvePracticalRating(currentProposal.correction.retestCertificationType) :
    resolvePracticalRating(b.retestCertificationType, b.retestCertType, b.linkedOriginalService);
  const serviceId = currentProposal?.correction ? currentProposal.serviceType : b.serviceType;
  const service = serviceLabel(resolvePracticalRating(serviceId) ?? serviceId);
  const preparation = applicantPreparationEmail({ serviceType: b.serviceType, retestCertificationType: originalRating }, type === 'reminder' || type === 'receipt');
  const location = type === 'pending-update' ? terms.location || requestLocation({ ...b, requestedAppointmentMode: b.appointmentMode }) :
    pending ? (internal && !admin && b.requestedLocationChoice === 'alternate' ? 'Alternate airport requested; see appointment record.' : preference.location) : terms.location;
  const details = `<p>${row('Service', service)}${row(type === 'pending-update' ? 'Date Under Consideration' : pending ? 'Requested Date' : 'Appointment Date', date)}${row(type === 'pending-update' ? 'Time Under Consideration' : pending ? 'Requested Time' : 'Appointment Time', timeLabel(detailsData.selectedDate, detailsData.selectedTime))}${row(type === 'pending-update' ? 'Location or Format Under Consideration' : pending ? 'Requested Location or Format' : currentProposal ? 'Proposed Location' : 'Confirmed Location or Format', location)}${!pending && !internal && location && type !== 'cancellation' ? row('Meeting Instructions', terms.instructions) : ''}${!internal && !['reminder', 'cancellation'].includes(type) ? row('Original Certificate or Rating', originalRating && serviceLabel(originalRating)) + row('Original Practical Test Date', dateLabel(b.originalTestDate)) : ''}</p>`;
  const confirmed = type === 'confirmation' || type === 'reschedule';
  const travel = terms.travelFee ?? 0;
  const gon = data.approvedLocation?.kind === 'GON' && !travel;
  const noFeeDue = confirmed && terms.serviceFee === 0 && terms.travelFee === 0;
  const feeRows = noFeeDue ? '<strong>No fee due</strong>' : terms.serviceFee === undefined ? '' :
    row(feeLabel, money(terms.serviceFee)) + (currentProposal || travel ?
      row('Travel Fee', money(travel)) + row('Total Appointment Fee', money(terms.serviceFee + travel)) : '');
  const fees = (feeRows ? `<p>${feeRows}</p>` : '') + (confirmed && gon ? '<p>No additional travel fee applies.</p>' : '');
  const showPayment = !admin && terms.serviceFee !== undefined && terms.serviceFee + travel > 0;
  const listedFee = getService(b.serviceType)?.fee;
  const requestedAlternate = b.requestedLocationChoice === 'alternate' && typeof preference.location === 'string' &&
    Boolean(preference.location.trim()) && !/^(?:k?wst|westerly state airport(?:\s*\((?:k?wst)\))?)$/i.test(preference.location.trim());
  const followUp = /^(?:retest-|continuation$)/.test(b.serviceType);
  const calendar = applicantCalendarUrl(b);
  const calendarLink = calendar ? `<p>${link('Add to Google Calendar', calendar)}</p>` : '';
  const greeting = `<p>${applicantGreeting(b.name)}</p>`;
  const wait = '<p><strong>Your appointment is not confirmed until you receive written confirmation.</strong></p>';
  const explanation = b.applicantCloseExplanation ? `<p>${plainLines(b.applicantCloseExplanation)}</p>` : '';
  const recordLink = `<p>${link('Open Appointment Record', adminUrl(b.bookingId))}</p>`;
  const priorRequest = b.originalRequest ?? options.previous;
  let heading: string;
  let body: string;
  switch (type) {
    case 'scenario': {
      if (!options.scenario) throw new Error('A scenario is required.');
      return renderPracticalTestScenario(b, options.scenario, terms, fees);
    }
    case 'request-alert':
      heading = 'New Appointment Request';
      body = `<p>Review this pending request and confirm or propose changes as appropriate. Any applicant notes or alternate location details are in the authenticated record.</p>${details}<p>${row('Name', b.name)}${row('Email', b.email)}${row('Phone', b.phone)}</p>${recordLink}`;
      break;
    case 'receipt':
      heading = 'Appointment Request Received';
      body = `${greeting}<p>Thank you for submitting your appointment request. I will review your requested appointment details and follow up with confirmation or any necessary changes.</p>${wait}${details}${listedFee === undefined ? '' : `<p>${row(`Listed ${feeLabel}`, money(listedFee * 100))}</p>`}${followUp ? '<p>I’ll confirm the applicable time and fee after reviewing your retest or continuation.</p>' : ''}${!admin ? `<p>${requestedAlternate ? practicalLocationNotice : `Practical tests are conducted at ${WST_NAME}.`}</p>` : ''}${preparation}<p>${options.notice ? plainLines(options.notice) : FOLLOW_UP_EMAIL}</p>`;
      break;
    case 'proposal':
    case 'revised-proposal':
      heading = type === 'proposal' ? 'Appointment Proposal' : 'Revised Appointment Proposal';
      body = `${greeting}<p>I’m proposing the appointment terms below. Accepting the proposal does not confirm an appointment. ${b.status === 'confirmed' ? 'Your existing confirmed appointment stays in place unless I confirm a change in writing.' : 'I’ll review your response and confirm separately in writing if we can proceed.'}</p>${type === 'revised-proposal' ? `<p>The previous proposal link is no longer valid. Please use the new link below.</p>${changes(options.previous, terms, feeLabel)}` : ''}${details}${fees}${currentProposal?.remarks ? `<p>${row('Remarks', currentProposal.remarks)}</p>` : ''}${currentProposal ? `<p>${row('Proposal Deadline', easternTimestamp(currentProposal.expiresAt))}</p>` : ''}<p>${link('Review Appointment Proposal', options.reviewUrl ?? '')}</p><p>Choose Accept or Decline on the review page. No payment is collected through the proposal page. This proposal link is intended for you. Please do not forward it.</p>`;
      break;
    case 'proposal-accepted':
    case 'proposal-declined':
      heading = type === 'proposal-accepted' ? 'Appointment Proposal Accepted' : 'Appointment Proposal Declined';
      body = `<p>${escapeHtml(b.name)} ${type === 'proposal-accepted' ? 'accepted' : 'declined'} the proposal. No appointment status changed.</p><p>${type === 'proposal-accepted' ? 'Review current availability and apply the accepted terms in the appointment record if you can proceed. Send written confirmation or an update as appropriate.' : 'Review the response and decide whether to offer different terms or close the pending request. Any existing confirmed appointment stays in place.'}</p>${details}${fees}${recordLink}`;
      break;
    case 'confirmation':
    case 'reschedule':
      heading = type === 'confirmation' ? 'Appointment Confirmed' : 'Appointment Updated';
      body = `${greeting}<p>${type === 'confirmation' ? 'I’ve confirmed your appointment. I look forward to meeting with you.' : 'I’ve updated your confirmed appointment. Please replace or update your previous personal calendar entry.'}</p>${type === 'reschedule' ? changes(options.previous, terms, feeLabel) : ''}${details}${fees}${showPayment ? `<p>${PRACTICAL_TEST_PAYMENT}</p>` : ''}${b.appointmentMode === 'remote' ? `<p>${type === 'confirmation' ? 'We’ll meet remotely via Zoom. I’ll send the meeting link and any joining instructions separately before your appointment.' : 'I’ll verify the Zoom joining details and send any changes separately before your appointment.'} The calendar link does not include Zoom joining credentials.</p>` : ''}${confirmationPreparation({ ...b, retestCertificationType: originalRating }, preparation, options.now ?? Date.now())}${calendarLink}${policies}`;
      break;
    case 'pending-update':
      heading = 'Pending Appointment Request Updated';
      body = `${greeting}<p>I’m reviewing revised details for your request.</p>${wait}${priorRequest ? `<h2 style="font-size:18px">${b.originalRequest ? 'Original Applicant Preferences' : 'Previously Under Consideration'}</h2><p>${row('Date and Time', timeAndDate(priorRequest.selectedDate, priorRequest.selectedTime))}${row('Location or Format', priorRequest.location)}</p>` : ''}<h2 style="font-size:18px">Revised Details Under Consideration</h2>${details}${options.previous && options.previous.service !== terms.service ? fees + preparation : ''}`;
      break;
    case 'decline':
      heading = 'Appointment Request Declined';
      body = `${greeting}<p>Thank you for your request. I’m unable to accommodate it, and the appointment was not confirmed.</p>${explanation}${details}<p>Please ${link('check published availability at DPERyan.com', 'https://dperyan.com/schedule')} if you’d like to request another date. ${admin ? 'Feel free to contact me with questions about your service or application.' : 'If you have questions about planning your practical test at Westerly, feel free to contact me.'}</p>`;
      break;
    case 'cancellation':
      heading = 'Appointment Cancelled';
      body = !b.selectedDate && b.postponement
        ? `${greeting}<p>I’ve closed the postponed ${escapeHtml(service)} appointment. No replacement date is scheduled.</p>${explanation}${policies}`
        : `${greeting}<p>I’ve cancelled the confirmed appointment below. Please remove any personal calendar entry you created. If you’d like to reschedule, please get in touch.</p>${explanation}${details}${policies}`;
      break;
    case 'postponement': {
      const prior: Postponement = b.postponement;
      heading = 'Appointment Postponed';
      const reason = { weather: 'weather', aircraft: 'an aircraft or maintenance issue', applicant: 'an applicant request', examiner: 'examiner availability', other: 'a scheduling change' }[prior.reason];
      body = `${greeting}<p>Your appointment originally scheduled for ${escapeHtml(timeAndDate(prior.selectedDate, prior.selectedTime))} has been postponed due to ${reason}.</p><p>No replacement date has been set. Your appointment information remains on file; you do not need to submit a new booking request. Please remove any personal calendar entry you created for the old date.</p><p>Please ${link('check my availability at DPERyan.com', 'https://dperyan.com/schedule')} and reply to coordinate a new date. I’ll send an updated confirmation once we’ve agreed on the new appointment.</p>${prior.notes ? `<p>${plainLines(prior.notes)}</p>` : ''}`;
      break;
    }
    case 'reminder':
      heading = 'Appointment Reminder';
      body = `${greeting}<p>A quick reminder about your upcoming appointment.</p>${details}${b.appointmentMode === 'remote' ? '<p>Use the joining link and instructions in your separate Zoom email. Please contact me if you haven’t received them.</p>' : ''}${!admin ? '<p>Please review the weather and aircraft suitability before departure. Let me know if conditions may prevent a safe practical test.</p>' : ''}${preparation}`;
      break;
    case 'zoom':
      heading = 'Zoom Meeting Details';
      body = `${greeting}<p>Please use the link below to join your confirmed administrative appointment.</p>${details}<p>${link('Join Zoom Meeting', b.zoomLink)}</p>${b.zoomInstructions ? `<p>${row('Zoom Instructions', b.zoomInstructions)}</p>` : ''}${preparation}`;
      break;
  }
  return {
    from: `${type === 'request-alert' ? 'DPE Booking System' : 'Ryan Gauthier DPE'} <noreply@dperyan.com>`,
    to: [internal ? RYAN : b.email],
    ...(!internal && !['reminder', 'proposal', 'revised-proposal', 'zoom'].includes(type) ? { cc: [RYAN] } : {}),
    reply_to: internal ? mailbox(b.email) : RYAN,
    subject: cleanSubject([heading, internal && typeof b.name === 'string' ? b.name.trim() : '', service, date].filter(Boolean).join(' — ')),
    html: wrap(heading, body + (internal ? '' : signature)),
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
    if (!response.ok) {
      const uncertain = response.status >= 500 || response.status === 408 || response.status === 409;
      return {
        ok: false as const,
        reason: uncertain ? `Email outcome could not be verified (HTTP ${response.status}). Check provider activity before resending.` :
          `Email provider rejected the request (HTTP ${response.status}).`,
        domainRejected: response.status === 403 && /domain|verif/i.test(String(result?.message ?? '')),
        uncertain,
      };
    }
    if (typeof result?.id !== 'string' || !result.id.trim()) {
      return { ok: false as const, reason: 'The provider did not return a message ID. Check provider activity before resending.', uncertain: true };
    }
    return { ok: true as const, id: result.id };
  } catch {
    return { ok: false as const, reason: 'No response from the email provider. Check the provider activity before resending.', uncertain: true };
  }
}

export function fallbackEnvelope(mail: Envelope, type: MessageType, bookingId: string): Envelope | undefined {
  if (type === 'request-alert') return { ...mail, from: 'DPE Booking System <noreply@resend.dev>' };
  if (['proposal', 'revised-proposal', 'zoom', 'proposal-accepted', 'proposal-declined', 'scenario'].includes(type)) return undefined;
  return {
    from: 'Ryan Gauthier DPE <noreply@resend.dev>', to: [RYAN], reply_to: mailbox(mail.to[0]),
    subject: `Applicant Notification Failed — ${mail.subject}`.slice(0, 220),
    html: wrap('Applicant Notification Failed', `<p>The provider rejected the applicant email. This notice went only to Ryan; it does not include the original message.</p><p>${row('Intended Recipient', mail.to[0])}</p><p>${link('Review Communication in the Appointment Record', `${adminUrl(bookingId)}&section=communications`)}</p>`),
  };
}

export function renderScenarioDigest(day: string, items: { id: string; date: string; deadline: string; reason: string }[]): Envelope {
  const heading = 'Practical Test Scenarios — Daily Review';
  const list = items.map(({ id, date, deadline, reason }) =>
    `<li><strong>${escapeHtml(reason)}</strong> · Test ${escapeHtml(dateLabel(date))} · Deadline ${escapeHtml(dateLabel(deadline))}<br>${link('Open Scenario Controls', `${adminUrl(id)}&section=scenario`)}</li>`).join('');
  return { from: 'DPE Booking System <noreply@dperyan.com>', to: [RYAN], subject: `${heading} — ${day}`,
    html: wrap(heading, `<p>${items.length} ${items.length === 1 ? 'scenario needs' : 'scenarios need'} attention.</p><ul>${list}</ul><p>${link('Review Practical Test Scenarios in Needs Attention', 'https://dperyan.com/admin')}</p><p>No applicant scenarios were sent by this reminder.</p>`) };
}
