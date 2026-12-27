import { useEffect, useRef, useState } from 'react';
import { easternDateTimeInput, GON_NAME, parseEasternDeadline, type GonMeeting } from '../appointment-policy';
import { Field, fieldClass, Modal, panelClass } from './admin-controls';
import { primaryLink, secondaryLink } from './site-ui';
import { at, dayLabel, type Booking } from '../admin-data';
import { DateAndTimeInput } from './time-input';

type Settings = { bookingWindowDays: number; noticeEnabled: boolean; noticeText: string; startsAt: string; endsAt: string; version: string; gonMeeting?: GonMeeting };
type Request = (path: string, method?: string, body?: object) => Promise<any>;
function CalendarTitleUpdates({ request, bookings, ready }: { request: Request; bookings: Booking[]; ready: boolean }) {
  const [selection, setSelection] = useState<Booking[]>();
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState<{ updated: number; unchanged: number; failures: { booking: Booking; reason: string }[] }>();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const candidates = () => bookings.filter(b => b.status === 'confirmed' && !b.deletedAt && b.calendarEventId && Number.isFinite(at(b)) && at(b) > Date.now());
  async function apply() {
    if (lock.current || !selection) return;
    lock.current = true; setBusy(true); setProgress(0); setReport(undefined);
    const result: NonNullable<typeof report> = { updated: 0, unchanged: 0, failures: [] };
    try {
      for (const [index, booking] of selection.entries()) {
        try {
          const reply = await request(`/bookings/${booking.bookingId}/calendar-title`, 'POST', { expectedVersion: booking.recordVersion });
          if (reply.updated) result.updated++; else result.unchanged++;
        } catch (error) { result.failures.push({ booking, reason: (error as Error).message }); }
        setProgress(index + 1);
      }
      setReport(result); setSelection(undefined);
    } finally { setBusy(false); lock.current = false; }
  }
  return <section className={`${panelClass} space-y-3 p-4`}>
    <h3 className="text-lg font-semibold">Google Calendar Event Titles</h3>
    <p className="text-sm text-slate-700">Rename linked events for upcoming confirmed appointments. Dates, times, locations, booking records and historical events stay unchanged. No applicant notifications are sent.</p>
    <button type="button" className={secondaryLink} disabled={!ready || busy} onClick={() => setSelection(candidates())}>Update Existing Calendar Titles</button>
    {!ready && <p className="text-sm">Load the appointment list before updating Calendar titles.</p>}
    {report && <div className="space-y-2">
      <p role="status">{report.updated} updated · {report.unchanged} already current · {report.failures.length} unsuccessful</p>
      {!!report.failures.length && <ul className="space-y-2 text-sm">{report.failures.map(({ booking, reason }) => <li key={booking.bookingId} className="rounded-lg bg-amber-50 p-3 text-amber-950 [overflow-wrap:anywhere]"><strong>{booking.name} · {dayLabel(booking.selectedDate)}:</strong> {reason}</li>)}</ul>}
    </div>}
    {selection && <Modal title="Update Existing Calendar Titles" busy={busy} onClose={() => setSelection(undefined)} footer={selection.length > 0 && <button type="button" className={primaryLink} disabled={busy} onClick={() => void apply()}>Update {selection.length} {selection.length === 1 ? 'Title' : 'Titles'}</button>}>
      <p>{selection.length ? `${selection.length} upcoming confirmed ${selection.length === 1 ? 'appointment has' : 'appointments have'} a linked event. Only the event titles will change.` : 'There are no upcoming confirmed appointments with linked events.'}</p>
      {busy && <p role="status">Checked {progress} of {selection.length} events. Keep this screen open until the report is ready.</p>}
    </Modal>}
  </section>;
}

export function AdminSettings({ request, bookings, bookingsReady }: { request: Request; bookings: Booking[]; bookingsReady: boolean }) {
  const [saved, setSaved] = useState<Settings>();
  const [draft, setDraft] = useState<Settings>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const install = (s: Settings) => {
    setSaved(s);
    const local = (t: string) => Number.isFinite(Date.parse(t)) ? easternDateTimeInput(Date.parse(t)) : '';
    setDraft({ ...s, startsAt: local(s.startsAt), endsAt: local(s.endsAt) });
  };
  const load = async () => {
    setError('');
    try { install((await request('/operations-settings')).settings); }
    catch (err) { setError((err as Error).message); }
  };
  useEffect(() => { void load(); }, []);
  const start = draft?.startsAt ? parseEasternDeadline(draft.startsAt) : undefined;
  const end = draft?.endsAt ? parseEasternDeadline(draft.endsAt) : undefined;
  const preview = draft?.noticeEnabled && draft.noticeText.trim();
  const activeNow = preview && (!draft.startsAt || (start !== undefined && start <= Date.now())) && (!draft.endsAt || (end !== undefined && end > Date.now()));
  return <section className="max-w-3xl space-y-5">
    <div><h2 className="text-2xl font-bold">Operational Settings</h2><p className="mt-1 text-sm text-slate-700">Manage the applicant response notice and public booking window here. Use the Availability Manager for recurring availability, examiner-only hours, vacations, and individual scheduling exceptions.</p></div>
    {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-900" role="alert">{error}</p>}
    {message && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-950" role="status">{message}</p>}
    {!draft ? error ? <button className={secondaryLink} onClick={() => void load()}>Retry Loading Settings</button> : <p role="status">Loading settings…</p> :
      <form className="space-y-4" onSubmit={async e => {
        e.preventDefault(); if (lock.current) return;
        if ((draft.startsAt && !start) || (draft.endsAt && !end)) { setError('Enter valid, unambiguous Eastern times.'); return; }
        lock.current = true; setBusy(true); setError(''); setMessage('');
        try {
          install((await request('/operations-settings', 'PUT', { ...draft, startsAt: start ? new Date(start).toISOString() : '', endsAt: end ? new Date(end).toISOString() : '' })).settings);
          setMessage('Settings saved. Existing bookings and Calendar events were not changed.');
        } catch (err) { setError((err as Error).message); }
        finally { lock.current = false; setBusy(false); }
      }}>
        <fieldset disabled={busy} className={`${panelClass} space-y-4 p-4`}>
          <h3 className="text-lg font-semibold">Response Notice</h3>
          <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" className="size-5 accent-emerald-800" checked={draft.noticeEnabled} onChange={e => setDraft({ ...draft, noticeEnabled: e.target.checked })} /> Enable Temporary Notice</label>
          <Field label="Notice Text"><textarea className={fieldClass} rows={4} maxLength={1200} required={draft.noticeEnabled} value={draft.noticeText} onChange={e => setDraft({ ...draft, noticeText: e.target.value })} /></Field>
          <DateAndTimeInput label="Notice Start" value={draft.startsAt} onChange={value => setDraft(current => current && { ...current, startsAt: value })} help="Optional. Leave blank to start immediately." />
          <DateAndTimeInput label="Notice Expiration" value={draft.endsAt} onChange={value => setDraft(current => current && { ...current, endsAt: value })} help="Optional. Leave blank to keep the notice active until you turn it off." />
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
            <p className="font-semibold">Applicant Preview {preview && (activeNow ? '· Active Now if Saved' : '· Not Active Now')}</p>
            <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{preview || 'No temporary notice. Applicants see the standard scheduling and response messaging.'}</p>
          </div>
        </fieldset>
        <fieldset disabled={busy} className={`${panelClass} space-y-3 p-4`}>
          <h3 className="text-lg font-semibold">Public Booking Window</h3>
          <Field label="Days in Advance"><input className={`${fieldClass} max-w-40`} type="number" required min={7} max={120} value={draft.bookingWindowDays || ''} onChange={e => setDraft({ ...draft, bookingWindowDays: Number(e.target.value) })} /></Field>
          <p className="text-sm text-slate-700">Currently saved: {saved?.bookingWindowDays} days. The five-day minimum lead time still applies. Applicants only see public availability set in the Availability Manager. Confirmed appointments and other Google Calendar conflicts still limit available times.</p>
          <a className={secondaryLink} href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer">Open Google Calendar</a>
        </fieldset>
        <fieldset disabled={busy} className={`${panelClass} space-y-3 p-4`}>
          <legend className="px-1 text-lg font-semibold">GON Meeting Location</legend>
          <p className="text-sm text-slate-700">{GON_NAME} is an occasional exception to testing at Westerly. The preset includes the verified meeting address and directions. Change them here only if the meeting point changes. These details apply when GON is saved on an appointment and do not change existing bookings.</p>
          <Field label="Verified Meeting Address"><input className={fieldClass} maxLength={280} value={draft.gonMeeting?.address ?? ''} onChange={e => setDraft({ ...draft, gonMeeting: { address: e.target.value, instructions: draft.gonMeeting?.instructions ?? '' } })} /></Field>
          <Field label="Standard Meeting Instructions"><textarea className={fieldClass} maxLength={600} rows={3} value={draft.gonMeeting?.instructions ?? ''} onChange={e => setDraft({ ...draft, gonMeeting: { address: draft.gonMeeting?.address ?? '', instructions: e.target.value } })} /></Field>
        </fieldset>
        <div className="flex flex-wrap gap-2"><button className={primaryLink} type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save Settings'}</button>
          <button className={secondaryLink} type="button" disabled={busy} onClick={() => { if (window.confirm('Discard unsaved settings and reload?')) void load(); }}>Reload Saved Settings</button></div>
      </form>}
    <CalendarTitleUpdates request={request} bookings={bookings} ready={bookingsReady} />
  </section>;
}
