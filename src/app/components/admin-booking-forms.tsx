import { useEffect, useRef, useState } from 'react';
import { ADMIN_OFFICE, AWAITING_RESCHEDULE, money, serviceFeeCents, usesAdministrativeLocation, ZOOM_LOCATION, WST_NAME, WST_TERMINAL } from '../appointment-policy';
import { category, confirmationIssues, confirmationTerms, dayLabel, formatLabel, rangeOf, recordedLocationOnly, serviceName, statusLabel, type Booking } from '../admin-data';
import { confirmationApplied, readConfirmationBooking, type ConfirmationAttempt, type ConfirmationResult } from '../admin-confirmation';
import type { CalendarSeed } from '../admin-calendar-data';
import { bookingRange, easternDate, getService, isAdministrative, SERVICE_GROUPS } from '../supabase/functions/server/scheduling';
import { getBaeService } from '../supabase/functions/server/bae-services';
import { BaeServiceDetails } from './bae-service-details';
import { Field, fieldClass, labelClass, Modal, Select } from './admin-controls';
import { primaryLink, secondaryLink } from './site-ui';
import { AUDIENCE_LABELS, type examinerDay } from '../../../supabase/functions/server/availability-policy';
import { availabilityLegend } from './availability-states';
import { applicantResource, resolvePracticalRating } from '../../../supabase/functions/server/applicant-resources';
import { scenarioKind, scenarioMessages } from '../../../supabase/functions/server/scenario-policy';
import { AppointmentTimeRange } from './time-input';
import { parseTimeEntry, suggestedRange, timeRangeLabel } from '../time-entry';

export type Api = (path: string, method?: string, body?: object) => Promise<any>;
const initial = { name: '', email: '', phone: '', iacraFtn: '', aircraftMakeModel: '', selectedDate: '', selectedTime: '', notes: '', examFee: '' };
const contacts = [['name', 'Applicant Name', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['iacraFtn', 'IACRA FTN', 'text'], ['aircraftMakeModel', 'Aircraft Make and Model', 'text']] as const;
const nameOf = (key: string) => contacts.find(([id]) => id === key)?.[1] ?? ({ selectedDate: 'Date', selectedTime: 'Time', examFee: 'Service Fee', notes: 'Notes', appointmentMode: 'Format', rtEligibilityVerified: 'RT Eligibility' }[key] || key);
function SlotChoices({ day, service, bookingId, request, onChoose }: {
  day: string; service: string; bookingId?: string; request: Api; onChoose?: (time: string) => void;
}) {
  const [snapshot, setSnapshot] = useState<{ key: string; data?: ReturnType<typeof examinerDay> }>();
  const requestRef = useRef(request);
  useEffect(() => { requestRef.current = request; }, [request]);
  const valid = day >= easternDate() && Boolean(getService(service));
  const key = valid ? new URLSearchParams({ day, service, ...(bookingId ? { booking: bookingId } : {}) }).toString() : '';
  useEffect(() => {
    if (!key) return;
    let active = true;
    void requestRef.current(`/bookings/examiner-slots?${key}`).then(data => {
      if (active) setSnapshot({ key, data: Array.isArray(data.slots) && Object.prototype.hasOwnProperty.call(AUDIENCE_LABELS, data.audience) ? data : undefined });
    }).catch(() => { if (active) setSnapshot({ key }); });
    return () => { active = false; };
  }, [key]);
  if (!key) return null;
  const result = snapshot?.key === key ? snapshot : undefined;
  const data = result?.data;
  if (!data) return <p role="status" className="text-sm text-slate-700">{result ? 'Live slot suggestions could not be loaded. The server will still verify any time you enter.' : 'Checking live availability…'}</p>;
  const style = availabilityLegend[data.audience === 'examiner' ? 'examiner' : data.audience === 'public' ? 'hours' : 'off'].style;
  return <div className={`space-y-2 rounded-lg border p-3 text-sm ${style}`}>
    <p role="status"><strong>{AUDIENCE_LABELS[data.audience]}</strong>{data.hours && ` · ${data.hours.start}–${data.hours.end} ET`}</p>
    {data.audience === 'examiner' && <p>Applicants cannot see or request this time. Booking here does not open the date to the public.</p>}
    {onChoose && (data.slots.length ? <Select label="Suggested Times (Eastern)" value="" placeholder="Choose a Time" options={data.slots.map(({ label }) => [label, label] as const)} onChange={value => { if (value) onChoose(value); }} /> :
      <p>{data.hasAvailability ? 'Enter an agreed start and end time below.' : 'No suggested times fit this service. Check Availability and calendar conflicts before choosing a time.'}</p>)}
  </div>;
}
function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}
export function ManualBooking({ request, onClose, onSave, seed }: { request: Api; onClose: () => void; onSave: (b: Booking) => void; seed?: CalendarSeed }) {
  const [draft, setDraft] = useState({ ...initial, selectedDate: seed?.date ?? '', selectedTime: seed?.time ?? '', serviceType: '', appointmentMode: 'in-person', requestedLocationChoice: 'wst', requestedAirport: '',
    originalTestDate: '', retestCertificationType: '', portionsRemaining: '', rtEligibilityVerified: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const token = useRef('');
  const service = getService(draft.serviceType);
  const admin = isAdministrative(draft.serviceType);
  const follow = service && service.hours === undefined;
  const remote = draft.appointmentMode === 'remote';
  const bae = getBaeService(draft.serviceType);
  const dirty = Object.keys(initial).some(k => draft[k as keyof typeof initial] !== (k === 'selectedDate' ? seed?.date ?? '' : k === 'selectedTime' ? seed?.time ?? '' : '')) || Boolean(service);
  useLeaveWarning(dirty);
  const change = (key: string, value: string | boolean) => setDraft(prev => ({ ...prev, [key]: value }));
  const cancel = () => { if (!dirty || window.confirm('Discard this unsaved request?')) onClose(); };
  return <Modal title="Create Manual Request" onClose={cancel} busy={busy} footer={<button form="admin-manual" className={primaryLink} type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create Pending Request'}</button>}>
    <p>This creates a pending request only. It does not reserve a slot, send email, or create a Calendar event.</p>
    {error && <p role="alert" className="text-red-900">{error}</p>}
    <form id="admin-manual" className="space-y-3" onSubmit={async e => {
      e.preventDefault(); if (lock.current) return;
      if (draft.selectedTime && !bookingRange(draft.selectedDate, draft.selectedTime)) { setError('Enter a valid Eastern Time range.'); return; }
      lock.current = true; setBusy(true); setError('');
      if (!token.current) token.current = crypto.randomUUID();
      try {
        const reply = await request('/bookings/manual', 'POST', { ...draft, requestId: token.current });
        onSave(reply.booking);
      } catch (err) { setError((err as Error).message); }
      finally { lock.current = false; setBusy(false); }
    }}>
      <fieldset disabled={busy} className="space-y-3">
        <Field label="Service"><select className={fieldClass} value={draft.serviceType} required onChange={e => {
          const serviceType = e.target.value;
          const [start, end] = draft.selectedTime.split(' - ');
          const suggestion = end ? '' : suggestedRange(draft.selectedDate, parseTimeEntry(start) ?? '', getService(serviceType)?.hours);
          setDraft({ ...draft, selectedTime: suggestion || draft.selectedTime, serviceType, examFee: '', appointmentMode: 'in-person', rtEligibilityVerified: false });
        }}><option value="">Select Service</option>{SERVICE_GROUPS.map(group => <optgroup key={group.label} label={group.label}>{group.items.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}</select></Field>
        {service && <>
          {bae && <BaeServiceDetails service={bae} />}
          {service.remote && <Select label="Format" value={draft.appointmentMode} onChange={v => v && change('appointmentMode', v)} options={[['in-person', 'In Person'], ['remote', ZOOM_LOCATION]]} />}
          {remote && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" required checked={draft.rtEligibilityVerified} onChange={e => change('rtEligibilityVerified', e.target.checked)} /> I verified IACRA and Remote Technology eligibility.</label>}
          <div className="grid gap-3 sm:grid-cols-2">{contacts.filter(([key]) => !(admin && (key === 'aircraftMakeModel' || (key === 'iacraFtn' && !remote)))).map(([key, label, type]) =>
            <Field key={key} label={label}><input className={fieldClass} required maxLength={180} type={type} value={draft[key]} onChange={e => change(key, e.target.value)} /></Field>)}</div>
          {admin ? <p><strong>Meeting Location:</strong> {remote ? ZOOM_LOCATION : ADMIN_OFFICE}</p> : <>
            <Select label="Requested Location" value={draft.requestedLocationChoice} onChange={v => v && change('requestedLocationChoice', v)}
              options={[['wst', WST_NAME], ['alternate', 'Alternate Airport (Examiner Review Required)']]} />
            {draft.requestedLocationChoice === 'alternate' && <Field label="Airport Name and Identifier"><input className={fieldClass} required value={draft.requestedAirport} onChange={e => change('requestedAirport', e.target.value)} /></Field>}
            <p>WST is standard. GON may be approved without a travel fee; other alternate locations require an accepted travel proposal before confirmation.</p>
          </>}
          <Field label="Requested Date (Eastern)"><input className={fieldClass} type="date" required value={draft.selectedDate} onChange={e => change('selectedDate', e.target.value)} /></Field>
          <SlotChoices day={draft.selectedDate} service={draft.serviceType} request={request} onChoose={v => change('selectedTime', v)} />
          <AppointmentTimeRange day={draft.selectedDate} time={draft.selectedTime} onChange={v => change('selectedTime', v)} hours={service.hours} required={!follow} />
          {follow && <><p>Leave both times blank if they still need to be arranged.</p>
            <Field label="Original Test Date"><input className={fieldClass} type="date" required max={easternDate()} value={draft.originalTestDate} onChange={e => change('originalTestDate', e.target.value)} /></Field>
            <Select label="Original Certificate or Rating" value={draft.retestCertificationType} onChange={v => change('retestCertificationType', v)} required placeholder="Select Rating" options={SERVICE_GROUPS.slice(0, 3).flatMap(g => g.items.map(s => [s.id, s.name] as const))} />
            <Field label="Portions Remaining"><textarea className={fieldClass} required maxLength={600} value={draft.portionsRemaining} onChange={e => change('portionsRemaining', e.target.value)} /></Field>
          </>}
          {!bae && <Field label="Service Fee ($, Optional)"><input className={fieldClass} inputMode="decimal" placeholder={service.fee?.toString()} value={draft.examFee} onChange={e => change('examFee', e.target.value)} /></Field>}
          <Field label="Notes"><textarea className={fieldClass} maxLength={2000} value={draft.notes} onChange={e => change('notes', e.target.value)} /></Field>
        </>}
      </fieldset>
    </form>
  </Modal>;
}

function values(b: Booking) {
  return { ...initial, ...Object.fromEntries(Object.keys(initial).map(k => [k, String(b[k as keyof Booking] ?? '')])),
    serviceType: b.serviceType, originalTestDate: b.originalTestDate ?? '', retestCertificationType: b.retestCertificationType ?? '', portionsRemaining: b.portionsRemaining ?? '',
    appointmentMode: b.appointmentMode ?? '', rtEligibilityVerified: Boolean(b.rtEligibilityVerified) };
}
type Draft = ReturnType<typeof values>;
const catalog = SERVICE_GROUPS.flatMap(group => group.items.map(item => [item.id, item.name] as const));
const certificates = catalog.filter(([id]) => resolvePracticalRating(id) === id);
const feeText = (value: unknown) => { const cents = serviceFeeCents(value); return cents === undefined ? 'Not Set' : money(cents); };
const standardDuration = (id: string) => { const hours = getService(id)?.hours; return hours ? `${hours} ${hours === 1 ? 'hour' : 'hours'}` : 'Set by Examiner'; };
const appointmentType = (b: Booking) => b.serviceType === 'retest-flight-only' ? 'Flight-Only Retest' :
  b.serviceType === 'retest-ground-flight' ? 'Ground and Flight Retest' : category(b);
export function ConfirmBooking({ booking, now, save, readLatest, request, onClose, onSave, onLatest, onEdit, onReview, onCalendar }: {
  booking: Booking; now: number; save: (body: object) => Promise<unknown>; readLatest: () => Promise<Booking>; request: Api; onClose: () => void;
  onSave: (result: ConfirmationResult) => void; onLatest: (booking: Booking) => void; onEdit: () => void;
  onReview: (section: 'location' | 'calendar') => void; onCalendar: (day: string) => void;
}) {
  const { proposal, location, instructions, travelFee } = confirmationTerms(booking);
  const [day, setDay] = useState(proposal?.selectedDate ?? booking.selectedDate ?? '');
  const [time, setTime] = useState(proposal?.selectedTime ?? booking.selectedTime ?? '');
  const [fee, setFee] = useState(proposal?.examFee ?? booking.examFee ?? '');
  const [notifyApplicant, setNotifyApplicant] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const [unresolved, setUnresolved] = useState<ConfirmationAttempt>();
  const lock = useRef(false);
  const blockers = confirmationIssues(booking, day, time, fee, now);
  const serviceFee = serviceFeeCents(fee);
  const reschedule = booking.status === 'confirmed';
  const actionLabel = reschedule ? proposal?.correctedService ? 'Apply Accepted Service Correction' : 'Apply Accepted Reschedule' : 'Confirm Appointment';
  const change = (setter: (value: string) => void) => (value: string) => { setter(value); setError(''); };
  const checkSaved = async (attempt: ConfirmationAttempt, ambiguous: boolean) => {
    if (ambiguous) setUnresolved(attempt);
    let latest: Booking;
    try { latest = await readLatest(); }
    catch {
      if (ambiguous) setError('The connection was interrupted and the saved status could not be checked. Check the appointment status before trying again. No confirmation was repeated.');
      return;
    }
    if (confirmationApplied(booking, latest, attempt)) {
      onSave({ booking: latest, attempt, recovered: true });
    } else if (latest.recordVersion !== booking.recordVersion) {
      setUnresolved(undefined); setStale(true); onLatest(latest);
      setError('This record changed. Close the dialog and review the latest appointment before taking another action.');
    } else if (ambiguous) {
      setError('The server has not reported a saved confirmation yet. The original request may still be processing. Check again; this will not repeat the confirmation.');
    }
  };
  return <Modal title={actionLabel} busy={busy} onClose={onClose} footer={
    unresolved ? <button type="button" className={primaryLink} disabled={busy} onClick={async () => {
      if (lock.current) return;
      lock.current = true; setBusy(true);
      try { await checkSaved(unresolved, true); } finally { lock.current = false; setBusy(false); }
    }}>{busy ? 'Checking…' : 'Check Saved Status'}</button> :
      <button className={`${primaryLink} disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-700`} type="submit" form="admin-confirm" disabled={busy || stale || !!blockers.length}>{busy ? 'Saving…' : actionLabel}</button>
  }>
    <dl className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
      <div><dt className="font-semibold">Applicant</dt><dd>{booking.name} · {statusLabel(booking)}</dd></div>
      <div><dt className="font-semibold">Certificate, Rating or Service</dt><dd>{proposal?.correctedService ?? <>{serviceName(booking.serviceType)} · {category(booking)}{['Retest', 'Continuation'].includes(category(booking)) && booking.retestCertificationType ? ` · ${serviceName(booking.retestCertificationType)}` : ''}</>}</dd></div>
      <div><dt className="font-semibold">Location and Format</dt><dd>{location || 'Not verified'} · {formatLabel(booking)}{instructions && <span className="block whitespace-pre-wrap">{instructions}</span>}</dd></div>
      <div><dt className="font-semibold">Fees</dt><dd>Service {serviceFee === undefined ? 'not recorded' : money(serviceFee)} · Travel {travelFee === undefined ? 'not recorded' : money(travelFee)}</dd></div>
    </dl>
    {proposal && <p>Using accepted proposal version {proposal.version}: {dayLabel(day)} · {time} ET. To change these terms, review the proposal rather than editing them here.</p>}
    {booking.notes && <p className="whitespace-pre-wrap"><strong>Appointment Notes:</strong> {booking.notes}</p>}
    <form id="admin-confirm" className="space-y-3" onSubmit={async event => {
      event.preventDefault();
      if (lock.current || stale || unresolved) return;
      const fields = new FormData(event.currentTarget);
      // A touch submit can occur without first blurring the time inputs.
      const submittedTime = proposal ? time : timeRangeLabel(
        parseTimeEntry(String(fields.get('confirm-start') ?? '')) ?? '',
        parseTimeEntry(String(fields.get('confirm-end') ?? '')) ?? '');
      const issues = confirmationIssues(booking, day, submittedTime, fee, now);
      if (issues.length) { setError(issues.join(' ')); return; }
      const attempt: ConfirmationAttempt = { sendEmail: notifyApplicant, proposalVersion: proposal?.version,
        terms: proposal ? undefined : { date: day, time: submittedTime } };
      lock.current = true; setBusy(true); setError('');
      try {
        let saved: Booking;
        try {
          const reply = await save({ status: 'confirmed', sendEmail: notifyApplicant, ...(proposal ?
            { applyProposal: true, proposalVersion: proposal.version } : { selectedDate: day, selectedTime: submittedTime, examFee: fee }) });
          saved = readConfirmationBooking(reply, booking.bookingId);
          if (!confirmationApplied(booking, saved, attempt)) throw new Error('The response did not verify the confirmation.');
        } catch (err) {
          const status = (err as { status?: number }).status;
          const rejected = status !== undefined && status >= 400 && status < 500 && status !== 408;
          if (rejected) setError(`Appointment update was not saved. ${(err as Error).message}`);
          if (!rejected || status === 409) await checkSaved(attempt, !rejected);
          return;
        }
        onSave({ booking: saved, attempt });
      } finally { lock.current = false; setBusy(false); }
    }}>
      {!proposal && <fieldset disabled={busy || stale || !!unresolved} className="space-y-3">
        <Field label="Appointment Date (Eastern)"><input className={fieldClass} type="date" required value={day} onChange={e => change(setDay)(e.target.value)} /></Field>
        <SlotChoices day={day} service={booking.serviceType} bookingId={booking.bookingId} request={request} onChoose={change(setTime)} />
        <AppointmentTimeRange day={day} time={time} onChange={change(setTime)} hours={getService(booking.serviceType)?.hours} names={['confirm-start', 'confirm-end']} required />
        <Field label="Recorded Service Fee ($)"><input className={fieldClass} inputMode="decimal" required value={fee} onChange={e => change(setFee)(e.target.value)} /></Field>
      </fieldset>}
      {proposal && <SlotChoices day={day} service={booking.serviceType} bookingId={booking.bookingId} request={request} />}
      {!!blockers.length && <ul className="list-disc space-y-1 rounded-lg bg-amber-50 py-3 pl-8 pr-3 text-amber-950">{blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-950">{error}</p>}
      <div className="flex flex-wrap gap-1">
        <button type="button" className={secondaryLink} disabled={busy || !!unresolved} onClick={onEdit}>Edit Details</button>
        {(!usesAdministrativeLocation(booking.serviceType) || recordedLocationOnly(booking)) && <button type="button" className={secondaryLink} disabled={busy} onClick={() => onReview('location')}>Review Location and Proposal</button>}
        {blockers.some(message => message.includes('previous Calendar event')) && <button type="button" className={secondaryLink} disabled={busy} onClick={() => onReview('calendar')}>Review Calendar Removal</button>}
        {error && day && !stale && !unresolved && <button type="button" className={secondaryLink} disabled={busy} onClick={() => onCalendar(day)}>View Date in Calendar</button>}
      </div>
      <label className="flex min-h-11 items-center gap-2 font-semibold"><input className="size-5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800" type="checkbox" checked={notifyApplicant} disabled={busy || stale || !!unresolved} onChange={e => setNotifyApplicant(e.target.checked)} aria-describedby="confirmation-email-choice" /> Notify Applicant</label>
      <p id="confirmation-email-choice">{notifyApplicant ? `On success, the system will send a ${reschedule ? 'reschedule' : 'confirmation'} email to ${booking.email || 'the applicant on file'}.` : 'No applicant email will be sent.'} Calendar synchronization does not depend on this choice.</p>
    </form>
  </Modal>;
}

export function EditBooking({ booking, mode = 'edit', request, onClose, onSave, onLatest }: { booking: Booking; mode?: 'edit' | 'reschedule'; request: Api; onClose: () => void; onSave: (reply: any) => void; onLatest: (b: Booking) => void }) {
  const [base, setBase] = useState(booking);
  const [draft, setDraft] = useState<Draft>(() => values(booking));
  const [latest, setLatest] = useState<Booking>();
  const [stage, setStage] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const before = values(base);
  const changed = (Object.keys(before) as (keyof Draft)[]).filter(k => draft[k] !== before[k] &&
    (!['originalTestDate', 'retestCertificationType', 'portionsRemaining'].includes(k) ||
      draft.serviceType !== before.serviceType && getService(draft.serviceType)?.hours === undefined));
  const scheduling = mode !== 'edit';
  const postponed = base.status === AWAITING_RESCHEDULE;
  const confirmed = base.status === 'confirmed';
  const serviceChanged = before.serviceType !== draft.serviceType;
  const service = getService(draft.serviceType);
  const administrative = usesAdministrativeLocation(draft.serviceType);
  const wasAdministrative = usesAdministrativeLocation(base.serviceType);
  const followUp = Boolean(service && service.hours === undefined);
  const proposedBooking = { ...base, ...draft } as Booking;
  const resource = applicantResource(draft.serviceType, draft.retestCertificationType);
  const [notifyApplicant, setNotifyApplicant] = useState(false);
  const [verifyWesterly, setVerifyWesterly] = useState(false);
  const proposalActionId = useRef('');
  const acceptedProposal = base.proposal?.status === 'accepted' && !base.proposal.applied;
  const proposalNeeded = serviceChanged && (confirmed && base.approvedLocation?.kind === 'other' || acceptedProposal);
  const newTime = suggestedRange(draft.selectedDate, parseTimeEntry(draft.selectedTime.split(' - ')[0]) ?? '', service?.hours);
  const canChangeService = !scheduling && (base.status === 'pending' || postponed || confirmed && Date.parse(rangeOf(base)?.start ?? '') > Date.now());
  const changeService = (id: string) => {
    const selected = getService(id);
    setVerifyWesterly(false); setNotifyApplicant(false); setError('');
    setDraft(prev => ({ ...prev, serviceType: id,
      examFee: id === base.serviceType || confirmed ? before.examFee : String(selected?.fee ?? ''),
      appointmentMode: id === base.serviceType ? before.appointmentMode : !selected?.remote ? 'in-person' : prev.appointmentMode || 'in-person',
      rtEligibilityVerified: id === base.serviceType ? before.rtEligibilityVerified : false,
      retestCertificationType: selected?.hours === undefined ? prev.retestCertificationType || resolvePracticalRating(base.serviceType) || '' : prev.retestCertificationType,
    }));
  };
  const sameStatus = !scheduling || base.status === booking.status;
  const canReview = changed.length > 0 && sameStatus && (!scheduling || changed.some(k => k === 'selectedDate' || k === 'selectedTime'));
  useLeaveWarning(changed.length > 0);
  const set = (key: keyof Draft, v: string | boolean) => { setDraft(prev => ({ ...prev, [key]: v })); };
  const save = async (sendEmail: boolean) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      const payload = { ...Object.fromEntries(changed.map(k => [k, draft[k]])), ...(scheduling && { status: 'confirmed' }),
        ...(serviceChanged && { approveServiceCorrection: true, examFee: draft.examFee }),
        ...(serviceChanged && draft.appointmentMode === 'remote' && { rtEligibilityVerified: draft.rtEligibilityVerified }),
        ...(serviceChanged && wasAdministrative && !administrative && verifyWesterly && { approvedLocation: { kind: 'WST' } }),
        expectedVersion: base.recordVersion, sendEmail };
      if (proposalNeeded) {
        if (!proposalActionId.current) proposalActionId.current = crypto.randomUUID();
        onSave(await request(`/bookings/${booking.bookingId}/proposal`, 'POST', { ...payload, action: 'send', actionId: proposalActionId.current }));
      } else onSave(await request(`/bookings/${booking.bookingId}`, 'PUT', {
        ...payload,
      }));
    } catch (err) {
      setError((err as Error).message); setStage(false);
      if ((err as { status?: number }).status === 409) {
        try {
          const fresh = (await request(`/bookings/${booking.bookingId}`)).booking as Booking;
          if (fresh.recordVersion !== base.recordVersion) { setLatest(fresh); onLatest(fresh); }
        } catch { /* keep the draft if reloading fails */ }
      }
    } finally { lock.current = false; setBusy(false); }
  };
  const canNotify = scheduling || changed.some(k => ['selectedDate', 'selectedTime', 'examFee', 'appointmentMode'].includes(k));
  const title = mode === 'reschedule' ? 'Reschedule Appointment' : 'Edit Details';
  const reviewRows = [
    ['Certificate, Rating or Service', serviceName(base.serviceType), serviceName(draft.serviceType)],
    ['Appointment Type', appointmentType(base), appointmentType(proposedBooking)],
    ['Service Fee', feeText(before.examFee), feeText(draft.examFee)],
    ['Travel Fee', base.travelFeeCents === undefined ? 'Not Recorded' : money(base.travelFeeCents), administrative && !wasAdministrative ? money(0) : 'Unchanged'],
    ['Standard Duration', standardDuration(base.serviceType), standardDuration(draft.serviceType)],
    ['Reserved Date and Time', before.selectedDate ? `${dayLabel(before.selectedDate)} · ${before.selectedTime}` : 'Not Scheduled',
      draft.selectedDate ? `${dayLabel(draft.selectedDate)} · ${draft.selectedTime}` : 'Not Scheduled'],
    ['Meeting Location', base.location || 'Not Verified', administrative && (!wasAdministrative || draft.appointmentMode !== before.appointmentMode) ?
      draft.appointmentMode === 'remote' ? ZOOM_LOCATION : ADMIN_OFFICE : wasAdministrative && !administrative ? verifyWesterly ? WST_TERMINAL : 'Verify Before Confirming' : base.location || 'Not Verified'],
    ['Scenario Requirement', scenarioKind(base) ? 'Applies' : 'Not Applicable', scenarioKind(proposedBooking) ? 'Applies · Review Any Existing Scenario' : 'Not Applicable'],
  ];
  return <Modal title={stage && !scheduling ? 'Save Appointment Changes' : title} busy={busy}
    onClose={() => { if (stage) setStage(false); else if (!changed.length || window.confirm('Discard these unsaved changes?')) onClose(); }}
    footer={stage && serviceChanged ? <button className={primaryLink} disabled={busy || proposalNeeded && !notifyApplicant} onClick={() => void save(notifyApplicant)}>{proposalNeeded ? 'Send Proposal for Acceptance' : 'Approve and Save Correction'}</button> : stage ? <>
      <button className={secondaryLink} disabled={busy} onClick={() => void save(false)}>{scheduling ? 'Confirm Without Email' : 'Save Without Sending'}</button>
      {canNotify && <button className={primaryLink} disabled={busy} onClick={() => void save(true)}>{scheduling ? 'Confirm and Send Email' : 'Save and Send Notification'}</button>}
    </> : <button className={primaryLink} disabled={busy || !canReview || !!latest} form="admin-edit" type="submit">{scheduling ? 'Review New Date and Time' : 'Review Changes'}</button>}>
    {stage && serviceChanged ? <>
      <div className="rounded-lg border border-slate-200 p-3">
        <dl className="divide-y divide-slate-200">{reviewRows.map(([label, previous, updated]) => <div className="grid gap-x-4 gap-y-1 py-2 sm:grid-cols-2" key={label}>
          <dt className="font-semibold sm:col-span-2">{label}</dt><dd className="break-words">Previous: {previous}</dd><dd className="break-words">Updated: {updated}</dd>
        </div>)}</dl>
      </div>
      {(base.scenario?.draft || scenarioMessages(base).length > 0) && <p>The existing scenario will be kept for review. No scenario will be overwritten or resent.</p>}
      {proposalNeeded && <p className="rounded-lg bg-amber-50 p-3 text-amber-950">The applicant must accept the corrected alternate-airport terms before the change can be applied. Sending a proposal does not change this appointment or its Calendar event.</p>}
      <label className="flex min-h-11 items-center gap-2 font-semibold"><input className="size-5 focus-visible:outline-2" type="checkbox" checked={notifyApplicant} onChange={e => setNotifyApplicant(e.target.checked)} /> Notify Applicant</label>
      {!proposalNeeded && <p>{notifyApplicant ? 'The applicant will receive the corrected appointment details.' : 'No applicant email will be sent. Calendar synchronization still applies.'}</p>}
    </> : stage ? <>
      <p>Save the changes to {changed.map(nameOf).join(', ')}. {scheduling ? 'The new time must pass availability and conflict checks before it can be confirmed.' : 'Calendar synchronization still applies. Notification is available only when the booking change calls for one.'}</p>
    </> : <>
      {error && <p className="text-red-900" role="alert">{error}</p>}
      {latest && <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-amber-950">
        <p role="status"><strong>Newer Booking Found.</strong> Your draft is still here. Review the differences before applying your changes to the latest record.</p>
        <ul className="space-y-1">{(Object.keys(before) as (keyof Draft)[]).filter(k => before[k] !== values(latest)[k]).map(k => <li key={k}><strong>{nameOf(k)}:</strong> Current: {String(values(latest)[k] || '—')}{changed.includes(k) && ` · Your draft: ${String(draft[k] || '—')}`}</li>)}</ul>
        <p>Current status: {latest.status}. Proposal, Calendar, or communications history may also have changed.</p>
        {(!scheduling || latest.status === booking.status) && <button type="button" className={secondaryLink} onClick={() => {
          setDraft({ ...values(latest), ...Object.fromEntries(changed.map(k => [k, draft[k]])) });
          setBase(latest); setLatest(undefined); setError('');
        }}>Keep Draft on Latest Record</button>}
      </div>}
      <form id="admin-edit" className="space-y-3" onSubmit={e => {
        e.preventDefault();
        if (!canReview) return;
        if (serviceChanged && serviceFeeCents(draft.examFee) === undefined) { setError('Enter the agreed service fee, including $0 when applicable.'); return; }
        if (serviceChanged && proposalNeeded && administrative) { setError('The agreed alternate-airport appointment cannot be converted directly to an administrative appointment. Resolve the alternate-airport terms with the applicant first.'); return; }
        if (proposalNeeded && changed.some(k => ['name', 'email', 'phone', 'iacraFtn', 'aircraftMakeModel', 'notes'].includes(k))) {
          setError('Save contact or notes corrections separately before sending a proposal for the corrected service.'); return;
        }
        if ((changed.includes('selectedTime') || (changed.includes('selectedDate') && rangeOf(base))) && !bookingRange(draft.selectedDate, draft.selectedTime)) {
          setError('Enter a valid Eastern Time range.'); return;
        }
        proposalActionId.current = ''; setStage(true);
      }}>
        {scheduling && <p>Choose a date and time for {booking.name}. The saved location and fees carry over unless you change them. For an alternate airport, use an accepted proposal that matches the new appointment terms.</p>}
        {canChangeService && <Field label="Certificate, Rating or Service"><select className={fieldClass} value={draft.serviceType} onChange={e => changeService(e.target.value)}>
          {!getService(base.serviceType) && <option value={base.serviceType}>{serviceName(base.serviceType)} (Recorded)</option>}
          {SERVICE_GROUPS.map(group => <optgroup key={group.label} label={group.label}>{group.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}
        </select></Field>}
        {serviceChanged && <div className="space-y-2 rounded-lg bg-slate-100 p-3">
          <p>Standard fee: {service?.fee === undefined ? 'Set by examiner' : money(service.fee * 100)} · Standard duration: {standardDuration(draft.serviceType)}.</p>
          {confirmed && <p>The reserved slot and agreed fee are unchanged unless you choose new values and approve the correction.</p>}
          <a className={`${secondaryLink} w-fit`} href={resource.href} target="_blank" rel="noreferrer">{resource.label}</a>
        </div>}
        {serviceChanged && followUp && <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
          <legend className="px-1 font-semibold">{draft.serviceType === 'continuation' ? 'Continuation Details' : 'Retest Details'}</legend>
          <Select label="Original Certificate or Rating" options={certificates} value={draft.retestCertificationType} onChange={v => set('retestCertificationType', v)} placeholder="Select Original Certificate or Rating" required />
          <Field label="Original Practical Test Date"><input className={fieldClass} type="date" required max={easternDate()} value={draft.originalTestDate} onChange={e => set('originalTestDate', e.target.value)} /></Field>
          <Field label="Portions Remaining"><textarea className={fieldClass} required maxLength={600} value={draft.portionsRemaining} onChange={e => set('portionsRemaining', e.target.value)} /></Field>
        </fieldset>}
        {serviceChanged && wasAdministrative && !administrative && <label className="flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" checked={verifyWesterly} required={confirmed} onChange={e => setVerifyWesterly(e.target.checked)} /> Verify Westerly State Airport as the Meeting Location</label>}
        {!scheduling && <div className="grid gap-3 sm:grid-cols-2">{contacts.filter(([k]) => k !== 'aircraftMakeModel' || !administrative || booking.aircraftMakeModel).map(([k, label, type]) =>
          <Field key={k} label={label}><input className={fieldClass} type={type} maxLength={180} required={k === 'name' || k === 'email'} value={draft[k]} onChange={e => set(k, e.target.value)} /></Field>)}</div>}
        {!postponed && <><Field label="Appointment Date (Eastern)"><input className={fieldClass} type="date" required={scheduling || Boolean(before.selectedDate)} value={draft.selectedDate} onChange={e => set('selectedDate', e.target.value)} /></Field>
        {(scheduling || serviceChanged || draft.selectedDate !== before.selectedDate || draft.selectedTime !== before.selectedTime) && <SlotChoices day={draft.selectedDate} service={draft.serviceType} bookingId={base.bookingId} request={request} onChoose={v => set('selectedTime', v)} />}
        {serviceChanged && newTime && newTime !== draft.selectedTime && <button type="button" className={secondaryLink} onClick={() => set('selectedTime', newTime)}>Use Standard Duration · {newTime}</button>}
        <AppointmentTimeRange day={draft.selectedDate} time={draft.selectedTime} onChange={v => set('selectedTime', v)} hours={service?.hours} /></>}
        {service?.remote && <>
          <Select label="Appointment Format" value={draft.appointmentMode} placeholder="Not Recorded" onChange={v => v && set('appointmentMode', v)} options={[['in-person', 'In Person'], ['remote', ZOOM_LOCATION]]} />
          {draft.appointmentMode === 'remote' && <label className={`${labelClass} flex min-h-11 items-center gap-2`}><input type="checkbox" checked={draft.rtEligibilityVerified} onChange={e => set('rtEligibilityVerified', e.target.checked)} /> I verified IACRA and Remote Technology eligibility.</label>}
        </>}
        <Field label="Recorded Service Fee ($)"><input className={fieldClass} inputMode="decimal" value={draft.examFee} onChange={e => set('examFee', e.target.value)} /></Field>
        {serviceChanged && service?.fee !== undefined && draft.examFee !== String(service.fee) && <button type="button" className={secondaryLink} onClick={() => set('examFee', String(service.fee))}>Use Standard Fee · {money(service.fee * 100)}</button>}
        {!scheduling && <Field label="Notes"><textarea className={fieldClass} value={draft.notes} maxLength={2000} onChange={e => set('notes', e.target.value)} /></Field>}
      </form>
    </>}
  </Modal>;
}
