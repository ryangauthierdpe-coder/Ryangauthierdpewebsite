import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Check, CheckCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { projectId, publicAnonKey } from '../utils/supabase/config';
import { APPOINTMENT_FORMAT, appointmentOptions, availableSlots, bookingDays, DEFAULT_BOOKING_WINDOW, easternDate, FOLLOW_UP_TIME, getService, hasOpenTime, isAdministrative, MAX_BOOKING_WINDOW, RT_DESCRIPTION, RT_REQUIREMENTS, SERVICE_GROUPS, type BusyRange } from '../supabase/functions/server/scheduling';
import { RETEST_POLICY } from '../retest-policy';
import { APPOINTMENT_LABELS, BOOKING_POLICIES, CONFIRMATION_FOLLOW_UP_HOURS, RETEST_FEES_HEADING, WAIT_FOR_CONFIRMATION } from '../booking-copy';
import { examinerEmail, EXAMINER_LOCATION } from '../site-metadata';
import { PageHeading, primaryLink, secondaryLink, siteWidth, textLink } from './site-ui';
import { applicantResource } from '../applicant-links';
import { ADMIN_LOCATION_POLICY, ADMIN_OFFICE, ALTERNATE_NOTICE, requestedWithoutTravelFee, TRAVEL_POLICY, WST_NAME, ZOOM_LOCATION } from '../appointment-policy';

const api = `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7`;
const field = 'w-full min-h-11 rounded-lg border border-gray-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-emerald-700';
const button = 'min-h-11 rounded-lg px-4 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700';
const selected = 'border-emerald-700 bg-emerald-50 text-emerald-900';
const panel = 'rounded-lg border border-gray-200 bg-white p-4 sm:p-6';
const stepHeading = 'text-2xl font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700';
const labelDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'America/New_York' });
type StepDestination = 'dates' | 'times' | 'details' | 'review' | 'submitted';

function revealStep(heading: HTMLHeadingElement, visibleControl?: HTMLElement | null) {
  const navigation = document.querySelector('[aria-label="Main navigation"]');
  const headerHeight = navigation?.getBoundingClientRect().height ?? 64;
  const { top, bottom } = heading.getBoundingClientRect();
  const controlBottom = visibleControl?.getBoundingClientRect().bottom ?? bottom;
  heading.focus({ preventScroll: true });
  if (visibleControl && top >= headerHeight && controlBottom <= window.innerHeight) return;
  window.scrollTo({
    top: window.scrollY + top - headerHeight - 16,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}

function BookingField({ name, label, type = 'text', required = true }: { name: string; label: string; type?: string; required?: boolean }) {
  return <label className="block space-y-2 font-semibold">{label}{required ? ' *' : ' (optional)'}
    <input className={field} name={name} type={type} required={required} maxLength={180} />
  </label>;
}

function BookingFlow({ serviceId }: { serviceId: string }) {
  const service = getService(serviceId);
  const admin = isAdministrative(serviceId);
  const followUp = Boolean(service && service.hours === undefined);
  const [busy, setBusy] = useState<BusyRange[]>([]);
  const [windowDays, setWindowDays] = useState(DEFAULT_BOOKING_WINDOW);
  const [availability, setAvailability] = useState<'loading' | 'ready' | 'error'>('loading');
  const [notice, setNotice] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [remote, setRemote] = useState(false);
  const requestedFormat = remote ? `${ZOOM_LOCATION} · eligibility pending` : APPOINTMENT_FORMAT.inPerson;
  const [alternate, setAlternate] = useState(false);
  const [airport, setAirport] = useState('');
  const requestId = useRef('');
  const requestedLocation = admin ? (remote ? ZOOM_LOCATION : ADMIN_OFFICE) : alternate ? airport.trim() || 'Alternate airport to be entered' : WST_NAME;
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [review, setReview] = useState(false);
  const [originalRating, setOriginalRating] = useState('');
  const [applicantSummary, setApplicantSummary] = useState({ name: '', email: '' });
  const [stepRequest, setStepRequest] = useState<{ destination: StepDestination } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const datesRef = useRef<HTMLHeadingElement>(null);
  const timesRef = useRef<HTMLHeadingElement>(null);
  const firstTimeRef = useRef<HTMLButtonElement>(null);
  const detailsRef = useRef<HTMLHeadingElement>(null);
  const reviewRef = useRef<HTMLHeadingElement>(null);
  const submittedRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const abort = new AbortController();
    let noticeTimer: ReturnType<typeof setTimeout> | undefined;
    setAvailability('loading');
    fetch(`${api}/calendar/busy-times`, { headers: { Authorization: `Bearer ${publicAnonKey}` }, cache: 'no-store', signal: abort.signal })
      .then(async response => {
        const data = await response.json();
        if (abort.signal.aborted) return;
        setNotice(typeof data.responseNotice === 'string' ? data.responseNotice : '');
        if (Number.isFinite(data.nextNoticeUpdate)) {
          noticeTimer = setTimeout(() => setRefresh(value => value + 1), Math.max(25, Math.min(2147483647, data.nextNoticeUpdate - Date.now() + 50)));
        }
        if (Number.isInteger(data.bookingWindowDays) && data.bookingWindowDays >= 7 && data.bookingWindowDays <= MAX_BOOKING_WINDOW) setWindowDays(data.bookingWindowDays);
        if (!response.ok || !Array.isArray(data.busyTimes)) throw new Error('Availability unavailable');
        setBusy(data.busyTimes);
        setAvailability('ready');
      }).catch(() => { if (!abort.signal.aborted) setAvailability('error'); });
    return () => { abort.abort(); clearTimeout(noticeTimer); };
  }, [refresh]);

  const days = useMemo(() => service && availability === 'ready' ? bookingDays(new Date(), windowDays).map(day => {
    const slots = service.hours === undefined ? [] : availableSlots(day, service.hours, busy);
    return { day, slots, hasAvailability: service.hours === undefined ? hasOpenTime(day, busy) : slots.length > 0 };
  }) : [], [service, availability, busy, windowDays]);
  const first = days.find(item => item.hasAvailability);
  const current = days.find(item => item.day === date);
  const validSelection = availability === 'ready' && Boolean(current?.hasAvailability && (followUp || current.slots.some(slot => slot.label === time)));
  const requestStep = (destination: StepDestination) => setStepRequest({ destination });
  const selectDate = (day: string, earliestTime = '') => {
    if (availability !== 'ready' || !days.some(item => item.day === day && item.hasAvailability &&
      (!earliestTime || item.slots.some(slot => slot.label === earliestTime)))) return;
    setDate(day);
    setTime(earliestTime);
    setError('');
    setReview(false);
    requestStep(followUp || earliestTime ? 'details' : 'times');
  };
  const selectTime = (label: string) => {
    if (availability !== 'ready' || !current?.slots.some(slot => slot.label === label)) return;
    setTime(label);
    setError('');
    setReview(false);
    requestStep('details');
  };
  const reload = () => { setAvailability('loading'); setRefresh(value => value + 1); };

  // Consume an explicit action only after React has committed the destination.
  useLayoutEffect(() => {
    if (!stepRequest) return;
    setStepRequest(null);
    if (stepRequest.destination === 'submitted') {
      if (submitted && submittedRef.current) revealStep(submittedRef.current);
      return;
    }
    if (submitted || availability !== 'ready') return;
    switch (stepRequest.destination) {
      case 'dates':
        if (datesRef.current) revealStep(datesRef.current);
        break;
      case 'times':
        if (current?.hasAvailability && timesRef.current) revealStep(timesRef.current, firstTimeRef.current);
        break;
      case 'details':
        if (validSelection && !review && detailsRef.current) revealStep(detailsRef.current);
        break;
      case 'review':
        if (validSelection && review && reviewRef.current) revealStep(reviewRef.current);
        break;
    }
  }, [stepRequest, availability, current, validSelection, review, submitted]);

  function showReview() {
    const form = formRef.current;
    if (!form?.reportValidity() || !validSelection) return;
    const fields = new FormData(form);
    setApplicantSummary({ name: String(fields.get('name')), email: String(fields.get('email')) });
    setReview(true);
    requestStep('review');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validSelection || submitting) return;
    if (!review) { showReview(); return; }
    const intake = new FormData(event.currentTarget);
    setSubmitting(true);
    setError('');
    try {
      requestId.current ||= crypto.randomUUID();
      const response = await fetch(`${api}/bookings`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` },
        body: JSON.stringify({ ...Object.fromEntries(intake), serviceType: serviceId, selectedDate: date,
          selectedTime: followUp ? FOLLOW_UP_TIME : time, appointmentMode: remote ? 'remote' : 'in-person',
          remoteIacraAcknowledged: intake.has('remoteIacraAcknowledged'), requestId: requestId.current,
          ...(!admin && { requestedLocationChoice: alternate ? 'alternate' : 'wst', requestedAirport: airport }) }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409 || response.status === 503) { setReview(false); reload(); }
        throw new Error(result.error || 'The request could not be submitted. Please try again.');
      }
      setSubmitted(true);
      requestStep('submitted');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The request could not be submitted.');
    } finally { setSubmitting(false); }
  }

  const resource = applicantResource(serviceId, originalRating);
  const preparationLink = <a className={textLink} href={resource.href} target="_blank" rel="noopener noreferrer">
    {resource.label} <span className="text-sm font-normal">(opens in a new tab)</span>
  </a>;
  const delay = notice && <aside role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950"><strong className="block">Current Response Notice</strong>{notice}</aside>;
  if (submitted) return <div className="space-y-4">{delay}<section className={`${panel} text-emerald-950`} role="status">
    <CheckCircle aria-hidden="true" className="mb-3 h-8 w-8 text-emerald-700" /><h2 className={`mb-3 ${stepHeading}`} ref={submittedRef} tabIndex={-1}>{APPOINTMENT_LABELS.requestTitle} Submitted</h2>
    {admin && service?.fee !== undefined && <p className="mb-3"><strong>{service.name} Processing Fee:</strong> ${service.fee.toLocaleString('en-US')}</p>}
    {admin && <p className="mb-3"><strong>Requested Format:</strong> {requestedFormat}</p>}
    <p className="mb-3"><strong>{admin ? 'Location or Format' : 'Requested Testing Location'}:</strong> {requestedLocation}</p>
    <p className="mb-2 font-semibold">{APPOINTMENT_LABELS.pending}</p>
    <p>{WAIT_FOR_CONFIRMATION}</p>
    {!admin && alternate && <p className="mt-3">{ALTERNATE_NOTICE}</p>}
    <p className="mt-3">While you wait, review your preparation resources.</p>
    <Link className={textLink} to={resource.href}>{resource.label}</Link>
    {!notice && <p className="mt-3">If you don’t receive confirmation within {CONFIRMATION_FOLLOW_UP_HOURS} hours, email <a className="underline" href={examinerEmail()}>Ryan</a> to follow up.</p>}
  </section></div>;
  if (!service) return delay || null;

  const activeStep = !validSelection ? 2 : review ? 4 : 3;
  const appointmentDescription = validSelection
    ? `${labelDate(date)}${followUp ? ' · Time to be arranged' : ` at ${time.split(' - ')[0]} Eastern Time`}`
    : '';
  const dateAndTimeSummary = !date ? 'Not selected'
    : availability !== 'ready' ? 'Availability not verified'
    : !current?.hasAvailability ? 'Date no longer available'
    : `${labelDate(date)}${validSelection && time ? ` · ${time}` : followUp ? ' · preferred date only' : ' · select a time'}`;
  const summary = <aside className="self-start rounded-lg border border-stone-200 bg-[#f3f1e9] p-5 lg:sticky lg:top-20" aria-label={`${APPOINTMENT_LABELS.requestTitle} Summary`}>
    <h2 className="font-display text-xl">{APPOINTMENT_LABELS.requestTitle} Summary</h2>
    <dl className="mt-3 space-y-3 text-sm">
      <div><dt className="font-semibold">Service</dt><dd className="break-words text-slate-700">{service.name}</dd></div>
      <div><dt className="font-semibold">{admin ? 'Processing Fee' : 'Practical Test Fee'}</dt><dd>{service.fee === undefined ? 'Confirmed after review' : `$${service.fee.toLocaleString('en-US')}`}</dd></div>
      <div><dt className="font-semibold">Duration</dt><dd>{service.hours === undefined ? 'Confirmed after review' : `${service.hours} ${service.hours === 1 ? 'hour' : 'hours'}`}</dd></div>
      <div><dt className="font-semibold">Date & Time (Eastern Time)</dt><dd>{dateAndTimeSummary}</dd></div>
      {admin && <div><dt className="font-semibold">Appointment Options</dt><dd>{appointmentOptions(serviceId)}</dd></div>}
      <div><dt className="font-semibold">Requested Format</dt><dd>{requestedFormat}</dd></div>
      <div><dt className="font-semibold">{admin ? 'Location or Format' : 'Practical Test Location'}</dt><dd className="break-words">{requestedLocation}{!admin && alternate && ' (exception requested)'}</dd></div>
      {!admin && alternate && !requestedWithoutTravelFee(airport) && <div><dt className="font-semibold">Travel Fee</dt><dd>Determined during appointment review.</dd></div>}
    </dl>
    <div className="mt-3 flex flex-wrap gap-x-3 border-t border-stone-300 pt-2"><a className={textLink} href={BOOKING_POLICIES} target="_blank" rel="noopener noreferrer">Fee & Cancellation Policies <span className="text-sm font-normal">(opens in a new tab)</span></a>{preparationLink}</div>
  </aside>;

  return <div className="space-y-5">
    {delay}
    <BookingSteps active={activeStep} />
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
    <div className="min-w-0 space-y-5">
    <div className="lg:hidden">{summary}</div>
    {followUp && <details className={panel}>
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">{RETEST_FEES_HEADING}</summary>
      <ul className="list-disc space-y-2 pl-5 text-sm">{RETEST_POLICY.map(rule => <li key={rule}>{rule}</li>)}</ul>
      <p className="mt-3 text-sm">Ryan will confirm the applicable fee and duration for your request.</p>
    </details>}
    <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 sm:p-6 text-emerald-950" aria-live="polite">
      <h2 className="text-xl font-bold">{followUp ? 'Earliest Preferred Date for Review' : 'Earliest Time Available to Request'}</h2>
      {!admin && <p className="mt-2 text-sm">Published practical test availability is based on testing at Westerly State Airport (WST).</p>}
      {availability === 'loading' ? <p className="mt-2">Checking live availability…</p> : availability === 'error' ? <p className="mt-2">Live availability is temporarily unavailable. No dates or times can be selected until it is verified.</p> : first ? <>
        <p className="mt-2 text-lg font-semibold">{labelDate(first.day)}{!followUp && ` · ${first.slots[0].label} Eastern Time`}</p>
        <button type="button" className={`${button} mt-3 border border-emerald-700 bg-white text-emerald-900`} onClick={() => selectDate(first.day, followUp ? '' : first.slots[0].label)}>
          {followUp ? 'Use This Preferred Date' : 'Select Earliest Time'}
        </button>
        {admin && <div className="mt-4 border-t border-emerald-200 pt-3 text-sm">
          <p className="font-semibold">Need an Earlier Appointment?</p>
          <p className="mt-1">If your administrative service is time-sensitive, an earlier appointment may be available. Message Ryan directly to request expedited processing, and he’ll do his best to accommodate you.</p>
          <a className={textLink} href={examinerEmail(`Expedited processing request — ${service.name}`)}>Email Ryan About Expedited Processing</a>
        </div>}
      </> : <p className="mt-2">No dates are available in the current booking window. Check again later or <a className="underline" href={examinerEmail()}>contact Ryan</a>.</p>}
      <button type="button" className={`${button} block pl-0 underline disabled:opacity-60`} disabled={availability === 'loading'} onClick={reload}>Refresh Availability</button>
    </section>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">{error}</p>}
    {availability === 'ready' && <div className="grid gap-4 md:grid-cols-2">
      <section className={panel}>
        <h2 className={stepHeading} tabIndex={-1} ref={datesRef}>{followUp ? 'Select a Preferred Date' : 'Select a Date'}</h2>
        <label className="flex min-h-11 items-center gap-2 text-sm text-gray-800"><input type="checkbox" checked={showUnavailable} onChange={event => setShowUnavailable(event.target.checked)} /> Show Unavailable Dates</label>
        <div className="grid grid-cols-2 gap-2 max-h-96 overflow-y-auto p-1">
          {days.filter(item => showUnavailable || item.hasAvailability).map(({ day, hasAvailability }) => <button key={day} type="button" disabled={!hasAvailability} aria-pressed={hasAvailability && date === day} className={`${button} border text-sm ${hasAvailability && date === day ? selected : 'border-gray-300 hover:bg-emerald-50'} disabled:bg-gray-100 disabled:text-gray-600`} onClick={() => selectDate(day)}>
            {labelDate(day)}{!hasAvailability && <span className="block font-normal">Unavailable</span>}
          </button>)}
        </div>
      </section>
      <section className={panel}>
        <h2 className={`mb-3 ${stepHeading}`} tabIndex={-1} ref={timesRef}>{followUp ? 'Time and Fee Review' : 'Select a Time'}</h2>
        {followUp ? <p>Ryan will review the remaining portions and confirm the time, duration, and applicable fee. A preferred date does not reserve a time.</p> : !current?.slots.length ? <p>{date ? 'That date is no longer available. Choose another date.' : 'Choose an available date first.'}</p> : <div className="grid gap-2">
          <p className="text-sm text-gray-700">{labelDate(date)} · Eastern Time</p>
          {time && !validSelection && <p role="status" className="text-sm text-amber-900">That time is no longer available. Select another time.</p>}
          {current.slots.map((slot, index) => <button key={slot.label} ref={index === 0 ? firstTimeRef : undefined} type="button" aria-pressed={time === slot.label} className={`${button} border text-left ${time === slot.label ? selected : 'border-gray-300 hover:bg-emerald-50'}`} onClick={() => selectTime(slot.label)}>{slot.label}</button>)}
          {validSelection && !review && <button type="button" className={`${textLink} w-fit text-left`} onClick={() => requestStep('details')}>Continue to Applicant Details <ArrowRight size={16} aria-hidden="true" /></button>}
        </div>}
      </section>
    </div>}
    <section className={panel} hidden={!validSelection}>
      <form ref={formRef} onSubmit={submit} className="space-y-4">
        <div hidden={review} className="space-y-4">
        <h2 className={stepHeading} ref={detailsRef} tabIndex={-1} aria-describedby="selected-appointment">Applicant Details</h2>
        <div className="rounded-lg border border-stone-200 bg-[#f3f1e9] px-4 pb-1 pt-3 text-slate-950">
          <p id="selected-appointment" className="text-sm">
            <strong className="block">{followUp ? 'Selected Preferred Date' : 'Selected Appointment'}</strong>
            <span className="mt-1 block">{appointmentDescription}</span>
          </p>
          <p className="mt-2 text-sm text-slate-700">Complete your details below to continue your appointment request.</p>
          <button type="button" className={textLink} onClick={() => requestStep('dates')}>{followUp ? 'Change Preferred Date' : 'Change Date & Time'}</button>
        </div>
        {!admin && <fieldset className="space-y-3 rounded-lg border border-stone-300 bg-[#faf9f5] p-4">
          <legend className="px-1 font-semibold">Practical Test Location</legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 font-semibold text-emerald-950 focus-within:outline-2 focus-within:outline-emerald-800"><input className="shrink-0 accent-emerald-800" type="radio" name="preferredLocation" checked={!alternate} onChange={() => setAlternate(false)} /> {WST_NAME} — Standard Testing Location</label>
          <p className="text-sm text-slate-800">{TRAVEL_POLICY}</p>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded px-3 py-2 text-sm text-slate-800 focus-within:outline-2 focus-within:outline-emerald-800"><input className="shrink-0 accent-emerald-800" type="radio" name="preferredLocation" checked={alternate} onChange={() => setAlternate(true)} /> Request an Exception to Standard Testing Location</label>
          {alternate && <>
            <p>{ALTERNATE_NOTICE}</p>
            <label className="block space-y-2 font-semibold">Airport Name or Identifier <input className={field} required maxLength={180} value={airport} onChange={event => setAirport(event.target.value)} /></label>
            <label className="block space-y-2 font-semibold">Additional Information (optional)<textarea className={field} name="requestedLocationNotes" maxLength={1000} rows={2} /></label>
            {!requestedWithoutTravelFee(airport) && <p className="text-sm font-semibold">An additional travel fee will be determined during appointment review.</p>}
          </>}
        </fieldset>}
        {admin && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
          {service.remote ? <label className="block max-w-lg space-y-2 font-semibold">Requested Appointment Format
            <select className={field} value={remote ? 'remote' : 'in-person'} onChange={event => setRemote(event.target.value === 'remote')}><option value="in-person">{APPOINTMENT_FORMAT.inPerson}</option><option value="remote">{ZOOM_LOCATION}</option></select>
          </label> : <strong>Appointment Format: {APPOINTMENT_FORMAT.inPerson}</strong>}
          {service.remote && <p className="mt-2 text-sm">{RT_REQUIREMENTS} Ryan will confirm eligibility.</p>}
          <p className="mt-2 text-sm">{remote ? 'Zoom joining details will be provided separately after confirmation.' : ADMIN_OFFICE}</p>
          {remote && <label className="mt-2 flex min-h-11 items-center gap-2 text-sm"><input name="remoteIacraAcknowledged" type="checkbox" required /> I understand the IACRA and FAA requirements for an RT appointment.</label>}
        </div>}
        <div className="grid gap-4 md:grid-cols-2">
          <BookingField name="name" label="Full Name" />
          <BookingField name="email" label="Email Address" type="email" />
          <BookingField name="phone" label="Phone Number" type="tel" />
          <BookingField name="iacraFtn" label="IACRA FTN" required={!admin || remote} />
          {!admin && <BookingField name="aircraftMakeModel" label="Aircraft Make & Model" />}
          {followUp && <>
            <label className="block space-y-2 font-semibold">Original Practical Test Date *<input name="originalTestDate" className={field} type="date" max={easternDate()} required /></label>
            <label className="block space-y-2 font-semibold">Certificate or Rating Sought *<select name="retestCertificationType" className={field} required defaultValue="" onChange={event => setOriginalRating(event.target.value)}><option value="">Select a Certificate or Rating</option>{SERVICE_GROUPS.slice(0, 3).map(group => <optgroup label={group.label} key={group.label}>{group.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></label>
            <label className="block space-y-2 font-semibold md:col-span-2">Portions Remaining *<textarea className={field} name="portionsRemaining" rows={3} maxLength={600} required /></label>
          </>}
          <label className="block space-y-2 font-semibold md:col-span-2">Notes for Ryan (optional)<textarea className={field} name="notes" rows={3} maxLength={2000} /></label>
        </div>
        <button className={primaryLink} type="button" onClick={showReview}>Review {APPOINTMENT_LABELS.requestTitle}</button>
        </div>
        {review && <div className="space-y-4">
          <h2 className={stepHeading} ref={reviewRef} tabIndex={-1}>Review {APPOINTMENT_LABELS.requestTitle}</h2>
          <p className="font-semibold text-slate-950">{appointmentDescription}</p>
          <p><strong>{admin ? 'Location or Format' : 'Practical Test Location'}:</strong> {requestedLocation}{!admin && alternate && ' (exception requested)'}</p>
          {!admin && alternate && <p>{ALTERNATE_NOTICE}</p>}
          <p className="break-words text-slate-700">{applicantSummary.name} · {applicantSummary.email}</p>
          <p>{WAIT_FOR_CONFIRMATION}</p>
          <div className="flex flex-wrap gap-3"><button type="button" className={secondaryLink} onClick={() => { setReview(false); requestStep('details'); }}>Edit Applicant Details</button><button className={`${primaryLink} disabled:opacity-60`} type="submit" disabled={submitting}>{submitting ? 'Submitting…' : APPOINTMENT_LABELS.request}</button></div>
        </div>}
      </form>
    </section>
    </div>
    <div className="hidden lg:sticky lg:top-20 lg:block lg:self-start">{summary}</div>
    </div>
  </div>;
}

function BookingSteps({ active }: { active: number }) {
  return <ol aria-label="Booking progress" className="grid grid-cols-2 gap-2 sm:grid-cols-4">{['Service', 'Date & Time', 'Applicant Details', 'Review & Request'].map((label, index) => {
    const step = index + 1;
    const complete = step < active;
    const current = step === active;
    return <li key={label} aria-current={current ? 'step' : undefined} className={`flex min-h-11 items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold ${current ? 'border-emerald-900 bg-emerald-900 text-white' : complete ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-stone-200 text-slate-700'}`}>
      <span className="shrink-0">{step}.</span>{label}
      {complete && <><span className="sr-only"> (completed)</span><Check size={16} className="ml-auto shrink-0" aria-hidden="true" /></>}
    </li>;
  })}</ol>;
}

export function SchedulePage() {
  const [params, setParams] = useSearchParams();
  const serviceId = getService(params.get('service'))?.id ?? '';
  return <div className="min-h-screen bg-[#faf9f5]">
    <PageHeading eyebrow="Appointments" title={APPOINTMENT_LABELS.availability} description={`Select a service to see live availability. ${WAIT_FOR_CONFIRMATION} ${EXAMINER_LOCATION}`} editorial={false} />
    <div className={`${siteWidth} space-y-5 py-8 sm:py-10`}>
      {!serviceId && <BookingSteps active={1} />}
      <section className={panel}>
        <label className="block max-w-2xl space-y-2 font-semibold"><span className="block text-2xl">Select Service Type</span>
          <select id="serviceType-main" className={field} value={serviceId} onChange={event => {
            const next = new URLSearchParams(params);
            if (event.target.value) next.set('service', event.target.value); else next.delete('service');
            setParams(next);
          }}><option value="">Select a Service…</option>{SERVICE_GROUPS.map(group => <optgroup key={group.label} label={group.label}>{group.items.map(service => <option key={service.id} value={service.id}>{service.name}</option>)}</optgroup>)}</select>
        </label>
        {isAdministrative(serviceId) && <p className="mt-3 text-sm text-slate-700">{ADMIN_LOCATION_POLICY} {RT_DESCRIPTION}</p>}
      </section>
      <BookingFlow key={serviceId} serviceId={serviceId} />
    </div>
  </div>;
}
