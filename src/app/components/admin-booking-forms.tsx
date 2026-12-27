import { useEffect, useRef, useState } from 'react';
import { ADMIN_OFFICE, ZOOM_LOCATION, WST_NAME } from '../appointment-policy';
import { rangeOf, type Booking } from '../admin-data';
import type { CalendarSeed } from '../admin-calendar-data';
import { bookingRange, easternDate, getService, isAdministrative, SERVICE_GROUPS } from '../supabase/functions/server/scheduling';
import { getBaeService } from '../supabase/functions/server/bae-services';
import { BaeServiceDetails } from './bae-service-details';
import { Field, fieldClass, labelClass, Modal, Select } from './admin-controls';
import { primaryLink, secondaryLink } from './site-ui';

export type Api = (path: string, method?: string, body?: object) => Promise<any>;
const initial = { name: '', email: '', phone: '', iacraFtn: '', aircraftMakeModel: '', selectedDate: '', selectedTime: '', notes: '', examFee: '' };
const contacts = [['name', 'Applicant Name', 'text'], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['iacraFtn', 'IACRA FTN', 'text'], ['aircraftMakeModel', 'Aircraft Make and Model', 'text']] as const;
const nameOf = (key: string) => contacts.find(([id]) => id === key)?.[1] ?? ({ selectedDate: 'Date', selectedTime: 'Time', examFee: 'Service Fee', notes: 'Notes', appointmentMode: 'Format', rtEligibilityVerified: 'RT Eligibility' }[key] || key);
const timeLabel = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};
function TimeFields({ day, time, onChange, required }: { day: string; time: string; onChange: (v: string) => void; required?: boolean }) {
  const [a, b] = time.split(' - ');
  const native = (value = '') => {
    const m = /^(\d+):(\d+) (AM|PM)$/.exec(value);
    return m ? `${String(Number(m[1]) % 12 + (m[3] === 'PM' ? 12 : 0)).padStart(2, '0')}:${m[2]}` : '';
  };
  const set = (start: string, end: string) => onChange(start || end ? `${start ? timeLabel(start) : ''} - ${end ? timeLabel(end) : ''}` : '');
  return <div className="grid min-w-0 gap-3 sm:grid-cols-2">
    <Field label="Starts (Eastern)"><input className={fieldClass} type="time" value={native(a)} required={required || Boolean(native(b))} onChange={e => set(e.target.value, native(b))} /></Field>
    <Field label="Ends (Eastern)"><input className={fieldClass} type="time" value={native(b)} required={required || Boolean(native(a))} onChange={e => set(native(a), e.target.value)} /></Field>
    {time.includes(' - ') && native(a) && native(b) && !bookingRange(day, time) && day && <p className="text-sm text-amber-900 sm:col-span-2">Enter a valid time range on the same Eastern Time date.</p>}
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
          setDraft({ ...draft, serviceType: e.target.value, examFee: '', appointmentMode: 'in-person', rtEligibilityVerified: false });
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
          <TimeFields day={draft.selectedDate} time={draft.selectedTime} onChange={v => change('selectedTime', v)} required={!follow} />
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
    appointmentMode: b.appointmentMode ?? '', rtEligibilityVerified: Boolean(b.rtEligibilityVerified) };
}
type Draft = ReturnType<typeof values>;
export function EditBooking({ booking, mode = 'edit', request, onClose, onSave, onLatest }: { booking: Booking; mode?: 'edit' | 'reschedule' | 'confirm'; request: Api; onClose: () => void; onSave: (reply: any) => void; onLatest: (b: Booking) => void }) {
  const [base, setBase] = useState(booking);
  const [draft, setDraft] = useState<Draft>(() => values(booking));
  const [latest, setLatest] = useState<Booking>();
  const [stage, setStage] = useState(false);
  const [notifyApplicant, setNotifyApplicant] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const before = values(base);
  const changed = (Object.keys(before) as (keyof Draft)[]).filter(k => draft[k] !== before[k]);
  const scheduling = mode !== 'edit';
  const sameStatus = !scheduling || base.status === booking.status;
  const canReview = changed.length > 0 && sameStatus && (!scheduling || changed.some(k => k === 'selectedDate' || k === 'selectedTime'));
  useLeaveWarning(changed.length > 0);
  const set = (key: keyof Draft, v: string | boolean) => { setDraft(prev => ({ ...prev, [key]: v })); };
  const save = async (sendEmail: boolean) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      onSave(await request(`/bookings/${booking.bookingId}`, 'PUT', {
        ...Object.fromEntries(changed.map(k => [k, draft[k]])), ...(scheduling && { status: 'confirmed' }), expectedVersion: base.recordVersion, sendEmail,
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
  const administrative = isAdministrative(booking.serviceType);
  const canNotify = scheduling || changed.some(k => ['selectedDate', 'selectedTime', 'examFee', 'appointmentMode'].includes(k));
  const title = mode === 'confirm' ? 'Confirm Appointment' : mode === 'reschedule' ? 'Reschedule Appointment' : `Edit ${booking.name}`;
  return <Modal title={stage && !scheduling ? 'Save Appointment Changes' : title} busy={busy}
    onClose={() => { if (stage) setStage(false); else if (!changed.length || window.confirm('Discard these unsaved changes?')) onClose(); }}
    footer={stage && mode === 'confirm' ? <button className={primaryLink} disabled={busy} onClick={() => void save(notifyApplicant)}>Confirm Appointment</button> : stage ? <>
      <button className={secondaryLink} disabled={busy} onClick={() => void save(false)}>{scheduling ? 'Confirm Without Email' : 'Save Without Sending'}</button>
      {canNotify && <button className={primaryLink} disabled={busy} onClick={() => void save(true)}>{scheduling ? 'Confirm and Send Email' : 'Save and Send Notification'}</button>}
    </> : <button className={primaryLink} disabled={busy || !canReview || !!latest} form="admin-edit" type="submit">{scheduling ? 'Review New Date and Time' : 'Review Changes'}</button>}>
    {stage ? <>
      <p>Save the changes to {changed.map(nameOf).join(', ')}. {scheduling ? 'The new time must pass availability and conflict checks before it can be confirmed.' : 'Calendar synchronization still applies. Notification is available only when the booking change calls for one.'}</p>
      {mode === 'confirm' && <label className={`${labelClass} flex min-h-11 items-center gap-2`}><input type="checkbox" checked={notifyApplicant} disabled={busy} onChange={e => setNotifyApplicant(e.target.checked)} /> Notify Applicant</label>}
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
        if ((mode === 'confirm' || changed.includes('selectedTime') || (changed.includes('selectedDate') && rangeOf(base))) && !bookingRange(draft.selectedDate, draft.selectedTime)) {
          setError('Enter a valid Eastern Time range.'); return;
        }
        setStage(true);
      }}>
        {scheduling && <p>Choose a date and time for {booking.name}. The saved location and fees carry over unless you change them. For an alternate airport, use an accepted proposal that matches the new appointment terms.</p>}
        {!scheduling && <div className="grid gap-3 sm:grid-cols-2">{contacts.filter(([k]) => k !== 'aircraftMakeModel' || !administrative || booking.aircraftMakeModel).map(([k, label, type]) =>
          <Field key={k} label={label}><input className={fieldClass} type={type} maxLength={180} required={k === 'name' || k === 'email'} value={draft[k]} onChange={e => set(k, e.target.value)} /></Field>)}</div>}
        <Field label="Appointment Date (Eastern)"><input className={fieldClass} type="date" required value={draft.selectedDate} onChange={e => set('selectedDate', e.target.value)} /></Field>
        <TimeFields day={draft.selectedDate} time={draft.selectedTime} onChange={v => set('selectedTime', v)} required={mode === 'confirm'} />
        {getService(base.serviceType)?.remote && <>
          <Select label="Appointment Format" value={draft.appointmentMode} placeholder="Not Recorded" onChange={v => v && set('appointmentMode', v)} options={[['in-person', 'In Person'], ['remote', ZOOM_LOCATION]]} />
          {draft.appointmentMode === 'remote' && <label className={`${labelClass} flex min-h-11 items-center gap-2`}><input type="checkbox" checked={draft.rtEligibilityVerified} onChange={e => set('rtEligibilityVerified', e.target.checked)} /> I verified IACRA and Remote Technology eligibility.</label>}
        </>}
        <Field label="Recorded Service Fee ($)"><input className={fieldClass} inputMode="decimal" value={draft.examFee} onChange={e => set('examFee', e.target.value)} /></Field>
        {!scheduling && <Field label="Notes"><textarea className={fieldClass} value={draft.notes} maxLength={2000} onChange={e => set('notes', e.target.value)} /></Field>}
      </form>
    </>}
  </Modal>;
}
