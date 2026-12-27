import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AWAITING_RESCHEDULE, appointmentDate, easternDateTimeInput, easternTimestamp, EMAIL_SKIPPED, GON_NAME, latestNotificationRevision, locationReady, messageLabels, money, postponedCalendarRemoval, PROPOSAL_VALIDITY_MS, serviceFeeCents, usesAdministrativeLocation, WST_NAME, WST_TERMINAL, ZOOM_LOCATION, type ApprovedLocation, type Communication, type GonMeeting, type MessageType, type Postponement, type ProposalView } from '../appointment-policy';
import { bookingRange, getService } from '../supabase/functions/server/scheduling';
import { primaryLink, secondaryLink } from './site-ui';
import { calendarIssue, slotStillRelevant } from '../../../supabase/functions/server/calendar-review';
import { needsConfirmedLocationReview, needsZoomReview, recordedLocationOnly, savedMeetingLocation } from '../admin-data';

export interface AppointmentOperationsData {
  bookingId: string; email: string; status: string; serviceType: string; selectedDate: string; selectedTime: string;
  examFee?: string; appointmentMode?: 'in-person' | 'remote'; location?: string; requestedAirport?: string;
  requestedLocationChoice?: 'wst' | 'alternate'; requestedLocationNotes?: string; approvedLocation?: ApprovedLocation;
  travelFeeCents?: number; proposal?: ProposalView & { applied?: boolean }; proposalHistory?: ProposalView[];
  requestedAppointmentMode?: string; verifiedLegacyLocation?: boolean;
  communications?: Communication[]; latestNotificationType?: MessageType; revision?: number; closeType?: 'decline' | 'cancellation';
  latestNotificationRevision?: number;
  calendarEventId?: string; calendarSync?: { status: 'synced' | 'failed'; at?: string; reason?: string }; calendarReview?: { signature: string; at: string; confirmedPast?: boolean }; zoomLink?: string; zoomInstructions?: string; reviewedCommunications?: string[];
  zoomSentRevision?: number; deletedAt?: string; rtEligibilityVerified?: boolean; remoteIacraAcknowledged?: boolean;
  postponement?: Postponement;
}
type Inspection = 'current' | 'past' | 'not-found' | 'unresolved';
const inspectionLabel: Record<Inspection, string> = {
  current: 'Google Calendar has a linked event that has not ended.',
  past: 'The linked event has ended. No changes were made.',
  'not-found': 'No matching active event was found in the linked Google Calendar.',
  unresolved: 'The event needs manual review in Google Calendar. No changes were made.',
};
type Call = (suffix: string, data: object, method?: 'POST' | 'PUT') => Promise<{ warning?: string; calendarWarning?: string; calendarInspection?: Inspection }>;
const inputStyle = 'min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-slate-950 focus-visible:outline-2 focus-visible:outline-emerald-800';
const textAction = 'min-h-11 rounded px-1 text-sm font-semibold text-emerald-900 underline underline-offset-4 focus-visible:outline-2';
const statusLabels: Record<Communication['status'], string> = {
  'not-sent': 'Not Sent', unverified: 'Outcome Unverified', accepted: 'Provider Accepted',
  failed: 'Failed', fallback: 'Ryan-Only Fallback Notification', external: 'Sent Externally',
};
const proposalLabels = {
  awaiting: 'Awaiting Applicant Acceptance', accepted: 'Proposal Accepted', declined: 'Proposal Declined',
  withdrawn: 'Proposal Withdrawn', superseded: 'Proposal Superseded',
};

export function AppointmentOperationsPanel({ booking: b, call, request, reveal, revealKey }: { booking: AppointmentOperationsData; call: Call; request: (path: string) => Promise<any>; reveal?: string; revealKey?: number }) {
  const p = b.proposal;
  const proposed = p && !p.applied ? p : undefined;
  const admin = usesAdministrativeLocation(b.serviceType);
  const recordedOnly = recordedLocationOnly(b);
  const awaiting = b.status === AWAITING_RESCHEDULE;
  const removalPending = !b.deletedAt && postponedCalendarRemoval(b);
  const canReview = !b.deletedAt && (b.status === 'pending' || awaiting ||
    (b.status === 'confirmed' && (slotStillRelevant(b, Date.now()) || !b.selectedDate)));
  const canVerifyRecordedLocation = canReview && (b.status !== 'confirmed' || needsConfirmedLocationReview(b));
  const upcoming = b.status === 'confirmed' && Date.parse(bookingRange(b.selectedDate, b.selectedTime)?.start ?? '') > Date.now() && !b.deletedAt;
  const canZoom = upcoming && b.appointmentMode === 'remote' && getService(b.serviceType)?.remote;
  const [kind, setKind] = useState<ApprovedLocation['kind'] | ''>(proposed?.approvedLocation.kind ?? b.approvedLocation?.kind ?? (b.requestedLocationChoice === 'wst' && !b.location ? 'WST' : ''));
  const savedLocation = proposed?.approvedLocation ?? b.approvedLocation;
  const [airport, setAirport] = useState(savedLocation?.airport ?? (b.requestedLocationChoice === 'alternate' ? b.requestedAirport : '') ?? '');
  const [address, setAddress] = useState(savedLocation?.address ?? '');
  const [instructions, setInstructions] = useState(savedLocation?.instructions ?? '');
  const [day, setDay] = useState(proposed?.selectedDate ?? b.selectedDate);
  const [time, setTime] = useState(proposed?.selectedTime ?? (bookingRange(b.selectedDate, b.selectedTime) ? b.selectedTime : ''));
  const [fee, setFee] = useState(proposed?.examFee ?? b.examFee ?? '');
  const [travel, setTravel] = useState(proposed?.travelFeeCents ? String(proposed.travelFeeCents / 100) : b.travelFeeCents ? String(b.travelFeeCents / 100) : '');
  const [remarks, setRemarks] = useState(proposed?.remarks ?? '');
  const [expirationEastern, setExpirationEastern] = useState('');
  const [legacyMeetingLocation, setLegacyMeetingLocation] = useState(b.appointmentMode === 'remote' ? ZOOM_LOCATION : b.location ?? '');
  const [zoomLink, setZoomLink] = useState(b.zoomLink ?? '');
  const [zoomInstructions, setZoomInstructions] = useState(b.zoomInstructions ?? '');
  const [sendProposalConfirmation, setSendProposalConfirmation] = useState(true);
  const [gonExtra, setGonExtra] = useState(b.approvedLocation?.additionalInstructions ?? '');
  const [gon, setGon] = useState<{ meeting?: GonMeeting; version?: string; error?: string }>();
  const [gonReload, setGonReload] = useState(0);
  useEffect(() => {
    if (!canReview || admin || kind !== 'GON') return;
    let active = true;
    setGon(undefined);
    void request('/operations-settings').then(({ settings }) => {
      if (active) setGon({ meeting: settings.gonMeeting, version: settings.version });
    }).catch(() => { if (active) setGon({ error: 'Could not load the GON meeting setting.' }); });
    return () => { active = false; };
  }, [canReview, admin, kind, gonReload]);
  const gonReady = Boolean(gon?.meeting?.address || gon?.meeting?.instructions);
  const [pending, setPending] = useState('');
  const [status, setStatus] = useState<{ text: string; warning: boolean }>();
  const [inspection, setInspection] = useState<{ id?: string; state: Inspection }>();
  const lock = useRef(false);
  const actionToken = useRef<{ signature: string; id: string } | undefined>(undefined);
  const base = serviceFeeCents(fee);
  const travelCents = serviceFeeCents(travel);
  const entries = [...(b.communications || [])].reverse();
  const notificationRevision = latestNotificationRevision(b);
  const latest = entries.find(entry => entry.type === b.latestNotificationType &&
    (entry.id.endsWith(`/${notificationRevision}`) || entry.id.includes(`/${notificationRevision}/resend-`)));
  const notificationAlert = b.latestNotificationType && latest?.reason !== EMAIL_SKIPPED && latest?.status !== 'accepted' && (!latest || !b.reviewedCommunications?.includes(latest.id));
  const zoomDirty = zoomLink !== (b.zoomLink ?? '') || zoomInstructions !== (b.zoomInstructions ?? '');
  const proposedStart = Date.parse(bookingRange(day, time)?.start ?? '');
  const defaultDeadline = Math.min(Date.now() + PROPOSAL_VALIDITY_MS, proposedStart);
  const calendar = calendarIssue(b, Date.now());
  const closed = Boolean(b.deletedAt) || b.status === 'cancelled';
  const checked = inspection?.id === b.calendarEventId ? inspection?.state : undefined;

  const run = async (label: string, suffix: string, data: object, method: 'POST' | 'PUT' = 'POST', track = false) => {
    if (lock.current) return;
    lock.current = true;
    setPending(label);
    setStatus(undefined);
    const signature = JSON.stringify([suffix, data]);
    if (track && actionToken.current?.signature !== signature) actionToken.current = { signature, id: crypto.randomUUID() };
    try {
      const reply = await call(suffix, { ...data, ...(track && { actionId: actionToken.current?.id }) }, method);
      actionToken.current = undefined;
      if (reply.calendarInspection) setInspection({ id: b.calendarEventId, state: reply.calendarInspection });
      const warnings = [reply.warning, reply.calendarWarning].filter(Boolean).join(' ');
      setStatus({ text: warnings || label, warning: Boolean(warnings) });
    } catch (error) {
      setStatus({ text: error instanceof Error ? error.message : 'The action could not be verified.', warning: true });
    } finally { lock.current = false; setPending(''); }
  };
  function saveLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!kind) return;
    const sendEmail = new FormData(event.currentTarget).has('notifyApplicant');
    const approvedLocation = { kind, airport, address, instructions };
    if (kind === 'other') {
      if (base === undefined || !travelCents) {
        setStatus({ text: 'Enter the service fee and a positive travel fee.', warning: true }); return;
      }
      void run('Proposal saved.', '/proposal', { action: 'send', sendEmail: true, approvedLocation, selectedDate: day, selectedTime: time, examFee: fee, travelFeeCents: travelCents, remarks, expirationEastern }, 'POST', true);
    } else if (kind !== 'GON' || gonReady) {
      void run(sendEmail ? 'Approved location saved.' : 'Approved location saved without applicant email.', '', {
        approvedLocation: kind === 'GON' ? { kind, additionalInstructions: gonExtra } : approvedLocation,
        ...(kind === 'GON' && { gonSettingsVersion: gon?.version }), sendEmail,
      }, 'PUT');
    }
  }
  const canResend = (type: MessageType) => (b.deletedAt || b.status === 'cancelled') ? type === b.closeType && b.latestNotificationType === type &&
    (type === 'decline' || Boolean(b.postponement && !b.selectedDate) || Date.parse(bookingRange(b.selectedDate, b.selectedTime)?.start ?? '') > Date.now()) :
    awaiting ? type === 'postponement' : b.status === 'pending' ? ['receipt', 'pending-update', 'request-alert'].includes(type) :
    upcoming && ['confirmation', 'reschedule', 'reminder', ...(canZoom && b.zoomLink ? ['zoom'] : [])].includes(type);
  const resendTypes = [...new Set([
    ...(b.latestNotificationType ? [b.latestNotificationType] : []),
    ...(upcoming ? ['confirmation' as const] : []),
    ...entries.map(entry => entry.type),
  ])].filter(canResend);

  return <div className="mb-4 space-y-4">
    {status && <p role={status.warning ? 'alert' : 'status'} className={`rounded-lg p-3 ${status.warning ? 'bg-amber-50 text-amber-950' : 'bg-emerald-50 text-emerald-950'}`}>{status.text}</p>}
    <details key={`calendar-${reveal === 'calendar' ? revealKey : ''}`} data-operation="calendar" open={reveal === 'calendar' || undefined} className="rounded-lg border border-stone-200 bg-white px-4">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:outline-2">Calendar Sync · {calendar === 'active' ? 'Needs Attention' : calendar === 'linked' ? 'Check Linked Event' : calendar === 'historical' ? 'Historical Sync Record' : calendar === 'reviewed' ? 'Historical Discrepancy Reviewed' : b.calendarSync?.status === 'synced' ? 'Verified' : b.calendarEventId ? 'Linked Event' : 'Not Recorded'}</summary>
      <div className="space-y-2 pb-4 text-sm">
        <p>The system manages the booking’s linked Google Calendar event. An applicant’s separate Add to Google Calendar link creates an independent copy, which the system cannot update or remove.</p>
        {calendar && <p className={calendar === 'active' || calendar === 'linked' ? 'text-amber-950' : 'text-slate-700'}>{b.calendarSync?.reason || (closed && b.calendarEventId ? 'This closed record still has a linked Calendar event.' : 'A Calendar sync failure was recorded.')}</p>}
        {removalPending && <p className="font-semibold text-amber-950">The previous slot is still held until Calendar removal is verified.</p>}
        {calendar === 'active' && <button type="button" className={textAction} disabled={!!pending} onClick={() => run(removalPending ? 'Calendar removal verified. The previous slot is no longer held by this appointment.' : 'Calendar synchronization verified.', '/calendar-sync', {})}>{removalPending ? 'Retry Calendar Removal' : 'Retry Calendar Sync'}</button>}
        {(calendar === 'linked' || calendar === 'historical' || calendar === 'reviewed') && <>
          {calendar === 'linked' ? <p>The booking is closed, but its linked event could still block availability. Check the event before taking action.</p> :
            <p>{calendar === 'reviewed' ? 'Acknowledged for review. The original sync result was not changed.' : 'Retained for reference. Acknowledgment is optional and does not change the saved result or any Calendar event.'}</p>}
          {b.calendarEventId && <button type="button" className={textAction} disabled={!!pending} onClick={() => { setInspection(undefined); void run('Calendar check complete.', '/calendar-review', { action: 'inspect' }); }}>Check Linked Event</button>}
          {checked && <p role="status">{inspectionLabel[checked]}</p>}
          {closed && (checked === 'current' || (calendar === 'linked' && checked === 'not-found')) &&
            <button type="button" className={secondaryLink} disabled={!!pending} onClick={() => {
              if (window.confirm(checked === 'current' ? 'Remove the linked Google Calendar event for this closed booking? No applicant email will be sent.' : 'Clear this verified missing Calendar link from the closed booking? No applicant email will be sent.')) {
                void run('Calendar link reconciled.', '/calendar-sync', { action: 'remove-linked' });
              }
            }}>{checked === 'current' ? 'Remove Linked Event' : 'Clear Missing Calendar Link'}</button>}
          {((calendar === 'historical' && !(closed && checked === 'current')) || (calendar === 'linked' && checked === 'past')) &&
            <button type="button" className={textAction} disabled={!!pending} onClick={() => run('Historical discrepancy acknowledged. The sync result was not changed.', '/calendar-review', { action: 'acknowledge' })}>Acknowledge Historical Issue</button>}
        </>}
      </div>
    </details>
    {recordedOnly && <details key={`recorded-${reveal === 'location' ? revealKey : ''}`} data-operation="location" open={reveal === 'location' || undefined} className="rounded-lg border border-stone-200 bg-white px-4">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:outline-2">Recorded Meeting Location</summary>
      <p className="whitespace-pre-wrap break-words pb-3"><strong>Saved Location:</strong> {savedMeetingLocation(b) || 'Not recorded'}</p>
      {canVerifyRecordedLocation && <form className="space-y-3 pb-4 pt-2" onSubmit={event => {
        event.preventDefault();
        void run('Meeting location verified. No applicant email was sent.', '', { legacyMeetingLocation, sendEmail: false }, 'PUT');
      }}>
        <p>{locationReady(b) ? 'Confirm or correct the existing meeting information.' : 'Unrelated edits can be saved. Confirmations, update notices, reminders and Zoom emails are withheld until the meeting location or format is verified.'}</p>
        <label className="block space-y-1 font-semibold">Verified Meeting Location
          <textarea className={inputStyle} required maxLength={500} rows={2} value={legacyMeetingLocation} onChange={event => setLegacyMeetingLocation(event.target.value)} />
        </label>
        <button type="submit" className={secondaryLink} disabled={!!pending}>Save Verified Location</button>
      </form>}
    </details>}
    {!admin && <details key={`location-${reveal === 'location' ? revealKey : ''}`} data-operation={recordedOnly ? undefined : 'location'} open={reveal === 'location' || undefined} className="rounded-lg border border-stone-200 bg-white px-4">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:outline-2">Testing Location {p && !p.applied && (kind === 'other' || p.status === 'awaiting') && `· ${proposalLabels[p.status]}`}</summary>
      <div className="space-y-4 pb-4">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div><dt className="font-semibold">Applicant’s Requested Testing Location</dt><dd className="break-words">{b.requestedAirport || 'Not recorded'}</dd>{b.requestedLocationNotes && <dd className="whitespace-pre-wrap break-words text-sm">{b.requestedLocationNotes}</dd>}</div>
          <div><dt className="font-semibold">{locationReady(b) ? 'Examiner-Approved Testing Location' : 'Saved Testing Location'}</dt><dd className="break-words">{b.location || 'Not recorded'}</dd>{b.approvedLocation?.instructions && <dd className="whitespace-pre-wrap break-words">{b.approvedLocation.instructions}</dd>}{(!!b.travelFeeCents || b.approvedLocation?.kind === 'GON') && <dd>Travel fee: {money(b.travelFeeCents ?? 0)}</dd>}</div>
        </dl>
        {p && !p.applied && canReview && <>
          <div className="space-y-1 rounded-lg bg-[#f3f1e9] p-3 text-slate-900">
            <p><strong>{proposalLabels[p.status]}</strong> · Version {p.version}</p>
            <p className="break-words">{p.approvedLocation.airport} · {appointmentDate(p.selectedDate)} · {p.selectedTime} ET · Total {money((serviceFeeCents(p.examFee) ?? 0) + p.travelFeeCents)}</p>
            {p.respondedAt && <p className="text-sm">Response recorded {easternTimestamp(p.respondedAt)}</p>}
            <p className="text-sm">Proposal expiration: {easternTimestamp(p.expiresAt)}</p>
            {p.status === 'awaiting' && Date.parse(p.expiresAt) <= Date.now() && <p>Link expired; send a revised proposal.</p>}
          </div>
          {p.status === 'accepted' && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={sendProposalConfirmation} onChange={event => setSendProposalConfirmation(event.target.checked)} /> Send a confirmation or update when applying accepted terms</label>}
          <div className="flex flex-wrap gap-3">
            {p.status === 'accepted' && <button type="button" className={primaryLink} disabled={!!pending || removalPending}
              onClick={() => run('Accepted proposal applied.', '', { status: 'confirmed', applyProposal: true, proposalVersion: p.version, sendEmail: sendProposalConfirmation }, 'PUT')}>
              {b.status === 'confirmed' ? 'Apply Accepted Reschedule' : 'Confirm Accepted Proposal'}</button>}
            {['awaiting', 'accepted', 'declined'].includes(p.status) && <button type="button" className={secondaryLink} disabled={!!pending} onClick={() => run('Proposal withdrawn.', '/proposal', { action: 'withdraw' })}>Withdraw Proposal</button>}
          </div>
        </>}
        {!!b.proposalHistory?.length && <details>
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">Previous Proposal Versions</summary>
          <ul className="divide-y divide-stone-200">{b.proposalHistory.map(previous => <li key={previous.version} className="py-2 text-sm">
            <strong>Version {previous.version}</strong> · {proposalLabels[previous.status]} · {appointmentDate(previous.selectedDate)} · {previous.selectedTime} ET
            <p className="break-words">{previous.approvedLocation.airport} · Service {money(serviceFeeCents(previous.examFee) ?? 0)} · Travel {money(previous.travelFeeCents)}
            {previous.respondedAt && ` · Responded ${easternTimestamp(previous.respondedAt)}`}</p>
          </li>)}</ul>
        </details>}
        {canReview && <form onSubmit={saveLocation} className="space-y-3">
          <label className="block space-y-1 font-semibold">Examiner Location Selection
            <select className={inputStyle} value={kind} onChange={event => {
              const next = event.target.value as typeof kind;
              setKind(next); setAddress(''); setInstructions('');
              if (next === 'other') setAirport(b.requestedLocationChoice === 'alternate' ? b.requestedAirport ?? '' : '');
            }}>
              <option value="">{b.location ? 'Keep Existing Location' : 'Select Final Location'}</option><option value="WST">{WST_NAME}</option>
              <option value="GON">{GON_NAME}</option><option value="other">Other Airport</option>
            </select>
          </label>
          {kind === 'WST' && <p>{WST_TERMINAL}</p>}
          {kind === 'GON' && <div className="space-y-2">
            <p><strong>{GON_NAME}</strong> · Travel fee: {money(0)}. Westerly remains the standard testing location.</p>
            {!gon ? <p role="status">Loading the saved GON meeting location…</p> : gonReady ? <>
              {gon.meeting?.address && <p className="break-words">{gon.meeting.address}</p>}
              {gon.meeting?.instructions && <p className="whitespace-pre-wrap break-words">{gon.meeting.instructions}</p>}
              <label className="block space-y-1 font-semibold">Additional Meeting Instructions (Optional)<textarea className={inputStyle} maxLength={600} rows={2} value={gonExtra} onChange={event => setGonExtra(event.target.value)} /></label>
            </> : <p role="status">{gon.error || 'Set a verified GON meeting address or directions in Operational Settings before saving.'}</p>}
            {gon && <button type="button" className={textAction} disabled={!!pending} onClick={() => setGonReload(n => n + 1)}>Reload GON Meeting Setting</button>}
          </div>}
          {kind === 'other' && <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 font-semibold">Airport Name and Identifier<input className={inputStyle} required value={airport} onChange={event => setAirport(event.target.value)} /></label>
            <label className="block space-y-1 font-semibold">Meeting Address<input className={inputStyle} required={!instructions.trim()} value={address} onChange={event => setAddress(event.target.value)} /></label>
            <label className="block space-y-1 font-semibold sm:col-span-2">Meeting Instructions<textarea className={inputStyle} required={!address.trim()} rows={2} value={instructions} onChange={event => setInstructions(event.target.value)} /></label>
            <p className="sm:col-span-2">Sending a proposal emails the applicant for acceptance. The current appointment does not change unless you apply the accepted terms.</p>
            <label className="block space-y-1 font-semibold">Proposed Date<input type="date" className={inputStyle} required value={day} onChange={event => setDay(event.target.value)} /></label>
            <label className="block space-y-1 font-semibold">Proposed Time (Eastern)<input className={inputStyle} required placeholder="9:00 AM - 11:00 AM" value={time} onChange={event => setTime(event.target.value)} /></label>
            <label className="block space-y-1 font-semibold sm:col-span-2">Proposal Expiration (Eastern, optional)
              <input type="datetime-local" className={inputStyle} max={Number.isFinite(proposedStart) ? easternDateTimeInput(proposedStart) : undefined} value={expirationEastern} onChange={event => setExpirationEastern(event.target.value)} />
              <span className="block text-sm font-normal">Leave blank for 72 hours from sending, or the proposed start if sooner.{Number.isFinite(defaultDeadline) && ` If sent now: ${easternTimestamp(new Date(defaultDeadline).toISOString())}.`}</span>
            </label>
            <label className="block space-y-1 font-semibold">Practical Test Fee ($)<input className={inputStyle} inputMode="decimal" required value={fee} onChange={event => setFee(event.target.value)} /></label>
            <label className="block space-y-1 font-semibold">Travel Fee ($)<input className={inputStyle} inputMode="decimal" required value={travel} onChange={event => setTravel(event.target.value)} /></label>
            <p className="sm:col-span-2">Total Appointment Fee: <strong>{base !== undefined && travelCents ? money(base + travelCents) : 'Enter both fees'}</strong></p>
            <label className="block space-y-1 font-semibold sm:col-span-2">Remarks (optional)<textarea className={inputStyle} rows={2} value={remarks} onChange={event => setRemarks(event.target.value)} /></label>
          </div>}
          {(kind === 'WST' || kind === 'GON') && !awaiting && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="notifyApplicant" defaultChecked /> Email the applicant about this location change</label>}
          {kind && <button type="submit" className={primaryLink} disabled={!!pending || (kind === 'GON' && !gonReady)}>{kind === 'other' ? (p ? 'Send Revised Appointment Proposal' : 'Send Appointment Proposal') : 'Save Approved Location'}</button>}
        </form>}
      </div>
    </details>}
    {admin && !recordedOnly && <p><strong>Administrative Location:</strong> {b.location || 'Not recorded'}</p>}
    {canZoom && <details key={`zoom-${reveal === 'zoom' ? revealKey : ''}`} data-operation="zoom" open={reveal === 'zoom' || undefined} className="rounded-lg border border-stone-200 bg-white px-4">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:outline-2">{b.zoomSentRevision === (b.revision ?? 0) ? 'Zoom Details Sent to Provider' : needsZoomReview(b) || !b.zoomLink ? 'Zoom Details Not Sent for This Appointment Version' : 'Recorded Zoom Details'}</summary>
      <div className="space-y-3 pb-4">
        <p className="text-sm">After rescheduling, verify the link and send updated details. Saving does not send email.</p>
        <label className="block space-y-1 font-semibold">Zoom Meeting Link<input type="url" className={inputStyle} value={zoomLink} onChange={event => setZoomLink(event.target.value)} /></label>
        <label className="block space-y-1 font-semibold">Meeting Instructions (optional)<textarea className={inputStyle} value={zoomInstructions} onChange={event => setZoomInstructions(event.target.value)} rows={2} /></label>
        <div className="flex flex-wrap gap-3">
          <button className={secondaryLink} type="button" disabled={!!pending || !zoomDirty} onClick={() => run('Zoom details saved. No email was sent.', '/zoom', { action: 'save', zoomLink, zoomInstructions })}>Save Zoom Details</button>
          <button className={primaryLink} type="button" disabled={!!pending || zoomDirty || !b.zoomLink} onClick={() => {
            if (b.zoomSentRevision === (b.revision ?? 0)) {
              if (window.confirm('Intentionally send another copy of these Zoom details to the applicant?')) void run('Resend processed. Check communications for the outcome.', '/resend', { type: 'zoom' }, 'POST', true);
            }
            else void run('Zoom details accepted by email provider.', '/zoom', { action: 'send' });
          }}>{b.zoomSentRevision === (b.revision ?? 0) ? 'Resend Zoom Meeting Details' : 'Send Zoom Meeting Details'}</button>
        </div>
      </div>
    </details>}
    <details key={`communications-${reveal === 'communications' ? revealKey : ''}`} data-operation="communications" open={reveal === 'communications' || undefined} className="rounded-lg border border-stone-200 bg-white px-4">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:outline-2">Applicant Communications {entries.length > 0 && `(${entries.length})`}</summary>
      <div className="space-y-3 pb-4">
        <p className="text-sm text-slate-700">Provider acceptance does not verify inbox delivery. Delivered and bounced events are not tracked.</p>
        {notificationAlert && <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
          <p>{messageLabels[b.latestNotificationType!]}: {latest ? statusLabels[latest.status] : 'No Attempt Recorded for This Version'}.</p>
          {!latest && <button className={textAction} type="button" disabled={!!pending} onClick={() => run('Issue reviewed. No message was sent.', '/review-communication', { missing: true })}>Resolve Outstanding Issue</button>}
        </div>}
        {!entries.length && <p>No tracked attempts for this record.</p>}
        <ul className="divide-y divide-stone-200">{entries.map(entry => <li className="space-y-1 py-3" key={entry.id}>
          <p><strong>{messageLabels[entry.type]}</strong> · <span className={['failed', 'unverified', 'fallback'].includes(entry.status) ? 'font-semibold text-amber-900' : ''}>{entry.status === 'not-sent' ? entry.reason === EMAIL_SKIPPED ? 'Deliberately Skipped' : 'Not Sent' : statusLabels[entry.status]}</span></p>
          <p className="break-words text-sm">{entry.recipient} · {easternTimestamp(entry.at)}</p>
          {entry.reason && <p className="text-sm">{entry.reason}</p>}
          {entry.scenario && <details className="text-sm">
            <summary className="min-h-11 cursor-pointer py-2.5 font-semibold focus-visible:outline-2">View Recorded Scenario</summary>
            {entry.scenario.externalDate && <p>Examiner reported sending on {entry.scenario.externalDate}. No provider outcome is recorded.</p>}
            {entry.scenario.externalDate && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{entry.scenario.externalText || 'No original message was provided.'}</p>}
            {entry.scenario.subject && <p><strong>Subject:</strong> {entry.scenario.subject}</p>}
            {entry.scenario.html && <iframe className="mt-2 h-72 w-full rounded border border-slate-300 bg-white" title="Recorded Scenario Email Body" sandbox="" srcDoc={entry.scenario.html} />}
          </details>}
          {entry.fallbackToRyan && <p className="text-sm">The provider accepted a Ryan-only fallback notification.</p>}
          {b.reviewedCommunications?.includes(entry.id) ? <p className="text-sm font-semibold text-slate-700">Reviewed by Examiner</p> : entry.status !== 'accepted' && entry.status !== 'external' && <>
            {entry.status === 'unverified' && <p className="text-sm">Check the provider activity first. This may already have been sent.</p>}
            <button type="button" className={textAction} disabled={!!pending} onClick={() => {
              if (entry.status !== 'unverified' || window.confirm('Have you reviewed the provider activity? Marking this reviewed does not send an email.')) void run('Issue reviewed. No message was sent.', '/review-communication', { messageId: entry.id });
            }}>{entry.status === 'unverified' ? 'Mark Unverified Send Reviewed' : 'Resolve Outstanding Issue'}</button>
          </>}
        </li>)}</ul>
        {resendTypes.length > 0 && <details><summary className="min-h-11 cursor-pointer py-2 font-semibold">Intentionally Resend a Message</summary>
          <div className="flex flex-wrap gap-3">{resendTypes.map(type => <button key={type} className={secondaryLink} type="button" disabled={!!pending}
            onClick={() => {
              const previous = entries.find(entry => entry.type === type);
              if (previous?.status === 'unverified' && !b.reviewedCommunications?.includes(previous.id)) {
                setStatus({ text: 'Review the unverified send before resending. A previous attempt may already have reached the provider.', warning: true }); return;
              }
              if (window.confirm(`Intentionally send ${messageLabels[type]}? A prior copy might already exist.`)) void run('Resend processed. Check communications for the outcome.', '/resend', { type }, 'POST', true);
            }}>Resend {messageLabels[type]}</button>)}</div>
        </details>}
      </div>
    </details>
  </div>;
}
