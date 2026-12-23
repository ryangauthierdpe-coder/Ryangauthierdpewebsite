import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { getBaeService } from '../supabase/functions/server/bae-services';
import { availableSlots, bookingDays, easternDate, FOLLOW_UP_TIME, getService, hasOpenTime, isAdministrative, SERVICE_GROUPS, type BusyRange } from '../supabase/functions/server/scheduling';
import { PrivacyNotice } from './privacy-notice';

const api = `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7`;
const field = 'w-full min-h-11 rounded-lg border border-gray-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-emerald-700';
const button = 'min-h-11 rounded-lg px-4 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700';
const selected = 'border-emerald-700 bg-emerald-50 text-emerald-900';
const panel = 'rounded-lg border border-gray-200 bg-white p-4 sm:p-6';
const labelDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'America/New_York' });

function BookingField({ name, label, type = 'text', required = true }: { name: string; label: string; type?: string; required?: boolean }) {
  return <label className="block space-y-2 font-semibold">{label}{required ? ' *' : ' (optional)'}
    <input className={field} name={name} type={type} required={required} maxLength={180} />
  </label>;
}

function BookingFlow({ serviceId }: { serviceId: string }) {
  const service = getService(serviceId);
  const bae = getBaeService(serviceId);
  const admin = isAdministrative(serviceId);
  const followUp = Boolean(service && service.hours === undefined);
  const [busy, setBusy] = useState<BusyRange[]>([]);
  const [availability, setAvailability] = useState<'loading' | 'ready' | 'error'>('loading');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [remote, setRemote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    setAvailability('loading');
    fetch(`${api}/calendar/busy-times`, { headers: { Authorization: `Bearer ${publicAnonKey}` }, cache: 'no-store', signal: abort.signal })
      .then(async response => {
        const data = await response.json();
        if (abort.signal.aborted) return;
        setNotice(typeof data.responseNotice === 'string' ? data.responseNotice : '');
        if (!response.ok || !Array.isArray(data.busyTimes)) throw new Error('Availability unavailable');
        setBusy(data.busyTimes);
        setAvailability('ready');
      }).catch(() => { if (!abort.signal.aborted) setAvailability('error'); });
    return () => abort.abort();
  }, [refresh]);

  const days = useMemo(() => service && availability === 'ready' ? bookingDays().map(day => {
    const slots = service.hours === undefined ? [] : availableSlots(day, service.hours, busy);
    return { day, slots, hasAvailability: service.hours === undefined ? hasOpenTime(day, busy) : slots.length > 0 };
  }) : [], [service, availability, busy]);
  const first = days.find(item => item.hasAvailability);
  const current = days.find(item => item.day === date);
  const validSelection = availability === 'ready' && Boolean(current?.hasAvailability && (followUp || current.slots.some(slot => slot.label === time)));
  const selectDate = (day: string) => { setDate(day); setTime(''); setError(''); };
  const reload = () => { setAvailability('loading'); setRefresh(value => value + 1); };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validSelection || submitting) return;
    const intake = new FormData(event.currentTarget);
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(`${api}/bookings`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` },
        body: JSON.stringify({ ...Object.fromEntries(intake), serviceType: serviceId, selectedDate: date,
          selectedTime: followUp ? FOLLOW_UP_TIME : time, appointmentMode: remote ? 'remote' : 'in-person',
          remoteIacraAcknowledged: intake.has('remoteIacraAcknowledged') }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409 || response.status === 503) reload();
        throw new Error(result.error || 'The request could not be submitted. Please try again.');
      }
      setSubmitted(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The request could not be submitted.');
    } finally { setSubmitting(false); }
  }

  const delay = notice && <aside role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950"><strong className="block">Current response notice</strong>{notice}</aside>;
  if (submitted) return <div className="space-y-4">{delay}<section className={`${panel} text-emerald-950`} role="status">
    <CheckCircle aria-hidden="true" className="mb-3 h-8 w-8 text-emerald-700" /><h2 className="mb-3 text-2xl font-bold">Request Submitted</h2>
    <p>Your appointment is not confirmed. Please wait for written confirmation from Ryan before making travel or logistical arrangements.</p>
    {!notice && <p className="mt-3">If you don’t receive confirmation within 24 hours, email <a className="underline" href="mailto:RyanGauthierDPE@gmail.com">Ryan</a> to follow up.</p>}
  </section></div>;
  if (!service) return delay || null;

  return <div className="space-y-6">
    {delay}
    <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 sm:p-6 text-emerald-950" aria-live="polite">
      <h2 className="text-xl font-bold">{followUp ? 'Earliest preferred date for review' : 'Earliest available appointment'}</h2>
      {availability === 'loading' ? <p className="mt-2">Checking live availability…</p> : availability === 'error' ? <p className="mt-2">Live availability is temporarily unavailable. No dates or times can be selected until it is verified.</p> : first ? <>
        <p className="mt-2 text-lg font-semibold">{labelDate(first.day)}{!followUp && ` · ${first.slots[0].label} Eastern Time`}</p>
        <button type="button" className={`${button} mt-3 border border-emerald-700 bg-white text-emerald-900`} onClick={() => { selectDate(first.day); if (!followUp) setTime(first.slots[0].label); }}>
          {followUp ? 'Use this preferred date' : 'Select earliest appointment'}
        </button>
      </> : <p className="mt-2">No dates are available in the current booking window. Check again later or <a className="underline" href="mailto:RyanGauthierDPE@gmail.com">contact Ryan</a>.</p>}
      <button type="button" className={`${button} block pl-0 underline disabled:opacity-60`} disabled={availability === 'loading'} onClick={reload}>Refresh availability</button>
    </section>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">{error}</p>}
    {availability === 'ready' && <div className="grid gap-6 lg:grid-cols-2">
      <section className={panel}>
        <h2 className="text-2xl font-semibold">{followUp ? 'Select a Preferred Date' : 'Select a Date'}</h2>
        <label className="flex min-h-11 items-center gap-2 text-sm text-gray-800"><input type="checkbox" checked={showUnavailable} onChange={event => setShowUnavailable(event.target.checked)} /> Show unavailable dates</label>
        <div className="grid grid-cols-2 gap-2 max-h-96 overflow-y-auto p-1">
          {days.filter(item => showUnavailable || item.hasAvailability).map(({ day, hasAvailability }) => <button key={day} type="button" disabled={!hasAvailability} aria-pressed={date === day} className={`${button} border text-sm ${date === day ? selected : 'border-gray-300 hover:bg-emerald-50'} disabled:bg-gray-100 disabled:text-gray-600`} onClick={() => selectDate(day)}>
            {labelDate(day)}{!hasAvailability && <span className="block font-normal">Unavailable</span>}
          </button>)}
        </div>
      </section>
      <section className={panel}>
        <h2 className="mb-3 text-2xl font-semibold">{followUp ? 'Time and Fee Review' : 'Select a Time'}</h2>
        {followUp ? <p>Ryan will review the remaining portions and confirm the time, duration, and applicable fee. A preferred date does not reserve a time.</p> : !current?.slots.length ? <p>Choose an available date first.</p> : <div className="grid gap-2">
          <p className="text-sm text-gray-700">All times are Eastern Time.</p>
          {current.slots.map(slot => <button key={slot.label} type="button" aria-pressed={time === slot.label} className={`${button} border text-left ${time === slot.label ? selected : 'border-gray-300 hover:bg-emerald-50'}`} onClick={() => setTime(slot.label)}>{slot.label}</button>)}
        </div>}
      </section>
    </div>}
    {validSelection && <section className={panel}>
      <h2 className="text-2xl font-semibold">Request Your Appointment</h2>
      <p className="mt-2 font-semibold">Submitting a request does not confirm your appointment.</p>
      <div className="my-4 rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-950">
        <p className="font-bold">{service.name}</p>
        <p>{labelDate(date)} · {followUp ? 'Time and duration to be arranged (Eastern Time)' : `${time} Eastern Time · ${service.hours} ${service.hours === 1 ? 'hour' : 'hours'}`}</p>
        <p>{service.fee === undefined ? 'Fee to be confirmed after review' : `${admin ? 'Processing fee' : 'Practical test fee'}: $${service.fee.toLocaleString('en-US')}`}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm"><Link className="underline" to="/faq#booking-policies">Fee and cancellation policies</Link><Link className="underline" to="/preparation">Preparation and appointment policies</Link></div>
      </div>
      <form onSubmit={submit} className="space-y-4">
        {admin && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
          {service.remote ? <label className="block max-w-lg space-y-2 font-semibold">Requested appointment format
            <select className={field} value={remote ? 'remote' : 'in-person'} onChange={event => setRemote(event.target.value === 'remote')}><option value="in-person">In Person</option><option value="remote">Remote Technology (RT)</option></select>
          </label> : <strong>Appointment format: In Person</strong>}
          {service.remote && <p className="mt-2 text-sm">{bae?.note ?? 'Remote Technology may be used only when the application is submitted through IACRA and applicable FAA requirements are satisfied.'} Ryan will confirm eligibility.</p>}
          {remote && <label className="mt-2 flex min-h-11 items-center gap-2 text-sm"><input name="remoteIacraAcknowledged" type="checkbox" required /> I understand the IACRA and FAA requirements for a remote appointment.</label>}
        </div>}
        <div className="grid gap-4 md:grid-cols-2">
          <BookingField name="name" label="Full Name" />
          <BookingField name="email" label="Email Address" type="email" />
          <BookingField name="phone" label="Phone Number" type="tel" />
          <BookingField name="iacraFtn" label="IACRA FTN" required={!admin || remote} />
          {!admin && <BookingField name="aircraftMakeModel" label="Aircraft Make & Model" />}
          {followUp && <>
            <label className="block space-y-2 font-semibold">Original Practical Test Date *<input name="originalTestDate" className={field} type="date" max={easternDate()} required /></label>
            <label className="block space-y-2 font-semibold">Certificate or Rating Sought *<select name="retestCertificationType" className={field} required defaultValue=""><option value="">Select a certificate or rating</option>{SERVICE_GROUPS.slice(0, 3).map(group => <optgroup label={group.label} key={group.label}>{group.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></label>
            <label className="block space-y-2 font-semibold md:col-span-2">Portions Remaining *<textarea className={field} name="portionsRemaining" rows={3} maxLength={600} required /></label>
          </>}
          <label className="block space-y-2 font-semibold md:col-span-2">Notes for Ryan (optional)<textarea className={field} name="notes" rows={3} maxLength={2000} /></label>
        </div>
        <PrivacyNotice context="booking" />
        <button className={`${button} w-full bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60`} type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit Appointment Request'}</button>
      </form>
    </section>}
  </div>;
}

export function SchedulePage() {
  const [params, setParams] = useSearchParams();
  const serviceId = getService(params.get('service'))?.id ?? '';
  return <div className="bg-slate-100">
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <header className="mb-8 text-center">
        <Calendar aria-hidden="true" className="mx-auto mb-4 h-12 w-12 text-emerald-700" />
        <h1 className="mb-4 text-4xl font-bold">Schedule Your Appointment</h1>
        <p className="text-gray-700">Select a service, review live availability, and submit a request for Ryan to review.</p>
      </header>
      <section className={panel}>
        <label className="block max-w-2xl space-y-2 font-semibold"><span className="block text-2xl">Select Service Type</span>
          <select id="serviceType-main" className={field} value={serviceId} onChange={event => {
            const next = new URLSearchParams(params);
            if (event.target.value) next.set('service', event.target.value); else next.delete('service');
            setParams(next);
          }}><option value="">Select a service…</option>{SERVICE_GROUPS.map(group => <optgroup key={group.label} label={group.label}>{group.items.map(service => <option key={service.id} value={service.id}>{service.name}</option>)}</optgroup>)}</select>
        </label>
      </section>
      <BookingFlow key={serviceId} serviceId={serviceId} />
    </div>
  </div>;
}
