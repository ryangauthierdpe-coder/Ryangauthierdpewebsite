import { useEffect, useRef, useState } from 'react';
import { ClipboardList, Mail, Plus } from 'lucide-react';
import { defaultDeparture, initialScenarios, scenarioGuide, scenarioKind, scenarioMessages, scenarioRating, scenarioTask, type ScenarioDraft, type ScenarioPresets } from '../../../supabase/functions/server/scenario-policy';
import { dayLabel, serviceName, type Booking } from '../admin-data';
import { locationReady, money, PRACTICAL_TEST_PAYMENT, serviceFeeCents } from '../appointment-policy';
import { easternDate } from '../supabase/functions/server/scheduling';
import { Field, fieldClass, Modal, panelClass, Select } from './admin-controls';
import { primaryLink, secondaryLink, textLink } from './site-ui';

type Call = (path: string, body: object) => Promise<any>;
type Request = (path: string, method?: string, body?: object) => Promise<any>;
export type RecentDestination = Pick<ScenarioDraft, 'destination' | 'chooseAirport'>;
const presetPath = '/bookings/scenario-presets';
const kinds = ['private-pilot', 'instrument', 'commercial'] as const;
const labels = { 'private-pilot': 'Private Pilot', instrument: 'Instrument Rating', commercial: 'Commercial Pilot' };
const disabledStyle = ' disabled:cursor-not-allowed disabled:opacity-60';

export function ScenarioPanel({ booking, now, reveal, request, call, recent }: {
  booking: Booking; now: number; reveal: number; request: Request; call: Call; recent: RecentDestination[];
}) {
  const task = scenarioTask(booking, now);
  const kind = scenarioKind(booking);
  const departure = defaultDeparture(booking);
  const issued = [...scenarioMessages(booking)].reverse().find(entry => ['accepted', 'external'].includes(entry.status));
  const existingDraft = booking.scenario?.draft ?? issued?.scenario?.draft;
  const [draft, setFields] = useState<ScenarioDraft>(() => existingDraft ?? (issued ? {
    departure, destination: '', chooseAirport: false, purpose: '', arrival: '', rules: kind === 'instrument' ? 'IFR' : 'VFR',
    passengers: [], baggageMode: 'combined', baggage: '', pilotBaggage: '', instructions: '',
  } : { ...initialScenarios[kind ?? 'private-pilot'], departure }));
  const touched = useRef(false);
  const seeded = useRef(false);
  const setDraft: typeof setFields = value => { touched.current = true; setFields(value); };
  const [opened, setOpened] = useState(Boolean(reveal));
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [preview, setPreview] = useState<{ preview: string; mail: { to: string[]; subject: string; html: string } }>();
  const [external, setExternal] = useState(false);
  const [externalDate, setExternalDate] = useState(() => easternDate());
  const [externalRecipient, setExternalRecipient] = useState(booking.email);
  const [externalText, setExternalText] = useState('');
  const [presets, setPresets] = useState<ScenarioPresets>();
  const [presetError, setPresetError] = useState('');
  const [presetChoice, setPresetChoice] = useState('');
  const [presetName, setPresetName] = useState('');
  const actionKey = useRef<{ input: string; id: string } | undefined>(undefined);
  const getActionId = (input: string) => {
    if (actionKey.current?.input !== input) actionKey.current = { input, id: crypto.randomUUID() };
    return actionKey.current.id;
  };
  useEffect(() => { if (reveal) setOpened(true); }, [reveal]);
  useEffect(() => {
    if (!opened) return;
    let active = true;
    request(presetPath).then((value: ScenarioPresets) => {
      if (!active) return;
      setPresets(value);
      setPresetError('');
      if (!seeded.current && !touched.current && !existingDraft && !issued) {
        const preferred = value.items.find(item => item.id === `default:${kind}`);
        if (preferred) setFields({ ...preferred.draft, departure });
        setPresetChoice(`default:${kind}`);
        seeded.current = true;
      }
    }).catch((error: Error) => { if (active) setPresetError(error.message); });
    return () => { active = false; };
  }, [opened, booking.bookingId]);
  if (!task || !kind) return null;
  const skip = Boolean(booking.scenario?.notRequired);
  const guide = scenarioGuide(booking);
  const fee = serviceFeeCents(booking.examFee);
  const last = task.last;
  const set = <K extends keyof ScenarioDraft>(key: K, value: ScenarioDraft[K]) => setDraft(d => ({ ...d, [key]: value }));
  const run = async (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setNotice(undefined);
    try { await work(); }
    catch (error) { setNotice({ text: (error as Error).message, error: true }); }
    finally { lock.current = false; setBusy(false); }
  };
  const action = (action: string, extra: object = {}) => {
    if (['draft', 'preview', 'send', 'external'].includes(action)) touched.current = true;
    return call('/scenario', { action, ...extra });
  };
  const choosePreset = (id: string) => {
    setPresetChoice(id);
    const custom = presets?.items.find(item => item.id === id);
    const builtIn = kinds.find(key => id === `default:${key}`);
    const seed = custom?.draft ?? (builtIn ? initialScenarios[builtIn] : undefined);
    if (seed) setDraft({ ...seed, departure: builtIn ? departure : seed.departure || departure });
    setPresetName(custom?.label ?? '');
  };
  const savePreset = (id = '', remove = false) => void run(async () => {
    if (!presets) return;
    const builtIn = kinds.find(key => id === `default:${key}`);
    const label = builtIn ? labels[builtIn] : presetName.trim() || presets.items.find(item => item.id === id)?.label;
    if (!label) throw new Error('Enter a preset name.');
    const next = await request(presetPath, 'PUT', { id, label, version: presets.version, remove,
      draft: { ...draft, ...(builtIn && { departure: '' }) } }) as ScenarioPresets;
    setPresets(next);
    setPresetChoice(remove ? '' : id || next.items.at(-1)?.id || '');
    setNotice({ text: remove ? 'Preset removed.' : 'Preset saved for reuse. No applicant email was sent.' });
  });
  const updatePassenger = (i: number, key: 'weight' | 'baggage', value: string) =>
    setDraft(prev => ({ ...prev, passengers: prev.passengers.map((p, index) => index === i ? { ...p, [key]: value } : p) }));
  const message = notice && <p role={notice.error ? 'alert' : 'status'} className={`rounded-lg p-3 text-sm ${notice.error ? 'bg-red-50 text-red-900' : 'bg-emerald-50 text-emerald-950'}`}>{notice.text}</p>;
  const status = skip ? 'Not Required' : task.needsReview ? 'Review Needed' : task.outstanding && task.visible ? task.timing :
    task.issued ? task.issued.status === 'external' ? 'Sent Externally' : 'Provider Accepted' : booking.scenario?.draft ? 'Draft Saved' : 'Not Sent';
  const unverified = last?.status === 'unverified' && !booking.reviewedCommunications?.includes(last.id);
  return <section data-operation="scenario" className={`${panelClass} space-y-4 p-4`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 tabIndex={-1} data-operation-focus className="flex items-center gap-2 font-bold focus-visible:outline-2"><ClipboardList aria-hidden="true" className="size-4 text-emerald-800" /> Practical Test Scenario</h3>
        <p className="mt-1 text-sm text-slate-700">{status} · Due {dayLabel(task.due)}</p></div>
      {!opened && <button className={secondaryLink} type="button" onClick={() => setOpened(true)}>{task.issued ? 'View or Edit Scenario' : 'Prepare Scenario'}</button>}
    </div>
    {opened && <>
      {(task.needsReview || task.draftNeedsReview) && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Appointment details changed. Review the date, aircraft, location, and scenario assumptions before sending. Prior versions remain in Applicant Communications.</p>}
      {last?.status === 'unverified' && <p className="text-sm text-amber-950">The last send is unverified. Check provider activity and mark it reviewed in Applicant Communications before resending.</p>}
      {last?.status === 'failed' && <p className="text-sm text-red-900">The last attempt failed. {last.reason}</p>}
      <div className="flex flex-wrap gap-2">
        <button className={secondaryLink + disabledStyle} type="button" disabled={busy} onClick={() => { setExternalRecipient(booking.email); setExternal(true); }}>Mark Sent Externally</button>
        <button className={secondaryLink + disabledStyle} type="button" disabled={busy} onClick={() => void run(async () => {
          await action(skip ? 'required' : 'not-required');
          setNotice({ text: skip ? 'Scenario requirement restored.' : 'Scenario marked not required. No email was sent.' });
        })}>{skip ? 'Restore Scenario Requirement' : 'Mark Scenario Not Required'}</button>
      </div>
      {!skip && <fieldset disabled={busy} className="min-w-0 space-y-4">
        <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-800 [overflow-wrap:anywhere]">
          <p className="font-semibold">{booking.name} · {booking.email}</p>
          <p>{serviceName(scenarioRating(booking) ?? booking.serviceType)} · {booking.aircraftMakeModel || 'Aircraft Not Recorded'}</p>
          <p>{dayLabel(booking.selectedDate)} · {booking.selectedTime} ET</p>
          <p>{locationReady(booking) ? booking.location : 'Meeting Location Not Verified'}{booking.approvedLocation?.instructions ? ` · ${booking.approvedLocation.instructions}` : ''}</p>
          <p>{fee === undefined ? 'Resolve the recorded fee before sending.' : `Recorded fee: ${money(fee + (booking.travelFeeCents ?? 0))}. ${fee || booking.travelFeeCents ? PRACTICAL_TEST_PAYMENT : ''}`}</p>
          <a className={textLink} href={guide.href} target="_blank" rel="noreferrer">{guide.label}</a>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Load a Template or Preset" value={presetChoice} onChange={choosePreset} placeholder="Choose a Template"
            options={[...kinds.map(key => [`default:${key}`, `${labels[key]} Default`] as const), ...(presets?.items ?? []).filter(p => !p.id.startsWith('default:')).map(p => [p.id, p.label] as const)]} />
          {!!recent.length && <Select label="Reuse a Recent Destination"
            value={recent.some(r => r.destination === draft.destination && r.chooseAirport === draft.chooseAirport) ? JSON.stringify({ destination: draft.destination, chooseAirport: draft.chooseAirport }) : ''}
            onChange={v => { const r = recent.find(item => JSON.stringify(item) === v); if (r) setDraft(d => ({ ...d, ...r })); }}
            placeholder="Choose a Destination" options={recent.map(r => [JSON.stringify(r), r.destination + (r.chooseAirport ? ' (Venue or Area)' : '')] as const)} />}
        </div>
        {presetError && <p role="alert" className="text-sm text-amber-950">Saved presets unavailable: {presetError}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Departure Airport"><input className={fieldClass} maxLength={180} value={draft.departure} onChange={e => set('departure', e.target.value)} /></Field>
          <Field label={draft.chooseAirport ? 'Destination Venue or Area' : 'Assigned Destination Airport'}><input className={fieldClass} maxLength={220} value={draft.destination} onChange={e => set('destination', e.target.value)} /></Field>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 focus-visible:outline-2" checked={draft.chooseAirport} onChange={e => set('chooseAirport', e.target.checked)} /> Applicant Chooses the Destination Airport</label>
          <Select label="Planning Rules" value={draft.rules} onChange={v => set('rules', v === 'IFR' ? 'IFR' : 'VFR')} placeholder={null} options={['VFR', 'IFR']} />
          <Field label="Purpose of Flight"><textarea className={fieldClass} rows={2} maxLength={1000} value={draft.purpose} onChange={e => set('purpose', e.target.value)} /></Field>
          <Field label="Arrival Time or Event Details (Optional)"><textarea className={fieldClass} rows={2} maxLength={300} value={draft.arrival} onChange={e => set('arrival', e.target.value)} /></Field>
        </div>
        <div className="space-y-3 rounded-lg border border-slate-200 p-3">
          <h4 className="font-semibold">Hypothetical Loading · {draft.passengers.length} {draft.passengers.length === 1 ? 'Passenger' : 'Passengers'}</h4>
          <p className="text-sm text-slate-700">Enter weights in pounds. For the actual practical test flight, Ryan weighs 225 lb and brings only a headset. Do not assume the hypothetical passengers will be on board.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Passenger Baggage" value={draft.baggageMode} onChange={v => set('baggageMode', v === 'individual' ? 'individual' : 'combined')} placeholder={null} options={[['combined', 'Combined Weight'], ['individual', 'Individual Weights']]} />
            <Field label="Pilot Baggage (lb)"><input className={fieldClass} inputMode="decimal" maxLength={12} value={draft.pilotBaggage} onChange={e => set('pilotBaggage', e.target.value)} /></Field>
            {draft.baggageMode === 'combined' && Boolean(draft.passengers.length) && <Field label="Combined Passenger Baggage (lb)"><input className={fieldClass} inputMode="decimal" maxLength={12} value={draft.baggage} onChange={e => set('baggage', e.target.value)} /></Field>}
          </div>
          {draft.passengers.map((p, i) => <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Field label={`Passenger ${i + 1} Weight (lb)`}><input className={fieldClass} inputMode="decimal" maxLength={12} value={p.weight} onChange={e => updatePassenger(i, 'weight', e.target.value)} /></Field>
            {draft.baggageMode === 'individual' && <Field label={`Passenger ${i + 1} Baggage (lb)`}><input className={fieldClass} inputMode="decimal" maxLength={12} value={p.baggage} onChange={e => updatePassenger(i, 'baggage', e.target.value)} /></Field>}
            <button type="button" className={secondaryLink} onClick={() => set('passengers', draft.passengers.filter((_, index) => index !== i))} aria-label={`Remove Passenger ${i + 1}`}>Remove</button>
          </div>)}
          <button type="button" className={secondaryLink} disabled={draft.passengers.length >= 30} onClick={() => set('passengers', [...draft.passengers, { weight: '', baggage: '' }])}><Plus className="size-4" aria-hidden="true" /> Add Passenger</button>
        </div>
        <Field label="Additional Scenario Instructions (Optional)"><textarea className={fieldClass} rows={3} maxLength={2500} value={draft.instructions} onChange={e => set('instructions', e.target.value)} /></Field>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondaryLink} onClick={() => void run(async () => { await action('draft', { draft }); setNotice({ text: 'Draft saved. No email was sent.' }); })}>Save Draft</button>
          <button type="button" className={primaryLink} onClick={() => void run(async () => setPreview(await action('preview', { draft })))}><Mail className="size-4" aria-hidden="true" /> Preview Email</button>
        </div>
        {presets && <details className="rounded-lg border border-slate-200 px-3 pb-2">
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold focus-visible:outline-2">Save or Manage Presets</summary>
          <div className="space-y-2">
            <Field label="Custom Preset Name"><input className={fieldClass} maxLength={100} value={presetName} onChange={e => setPresetName(e.target.value)} /></Field>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={secondaryLink} onClick={() => savePreset()}>Save New Preset</button>
              {presetChoice && !presetChoice.startsWith('default:') && <button type="button" className={secondaryLink} onClick={() => savePreset(presetChoice)}>Update Selected Preset</button>}
              <button type="button" className={secondaryLink} onClick={() => { if (window.confirm(`Replace the ${labels[kind]} default with the current wording and loading?`)) savePreset(`default:${kind}`); }}>Save as {labels[kind]} Default</button>
              {presets.items.some(item => item.id === presetChoice) && <button type="button" className={secondaryLink} onClick={() => { if (window.confirm('Remove this saved preset or restore the built-in default?')) savePreset(presetChoice, true); }}>Remove Saved Preset</button>}
            </div>
          </div>
        </details>}
      </fieldset>}
      {!preview && !external && message}
      <button type="button" className={secondaryLink + disabledStyle} disabled={busy} onClick={() => setOpened(false)}>Close Composer</button>
    </>}
    {preview && <Modal title="Preview Scenario Email" busy={busy} onClose={() => { setPreview(undefined); setNotice(undefined); }} footer={
      <button type="button" className={primaryLink + disabledStyle} disabled={busy || !!unverified} onClick={() => void run(async () => {
        const reply = await action('send', { draft, preview: preview.preview, actionId: getActionId(preview.preview) });
        actionKey.current = undefined;
        setPreview(undefined);
        setNotice(reply.notification?.status === 'accepted'
          ? { text: 'The email provider accepted the scenario. Inbox delivery is not verified.' }
          : { text: reply.warning ?? 'The send was recorded. Check Applicant Communications for the outcome.', error: true });
      })}>{task.issued ? 'Resend Scenario' : 'Send Scenario'}</button>
    }>
      <p><strong>To:</strong> {preview.mail.to.join(', ')}</p><p><strong>Subject:</strong> {preview.mail.subject}</p>
      <iframe className="h-80 w-full rounded-lg border border-slate-300 bg-white" title="Scenario Email Body" sandbox="" srcDoc={preview.mail.html} />
      {unverified && <p>Review the previous unverified send before sending another copy.</p>}
      {message}
    </Modal>}
    {external && <Modal title="Mark Scenario Sent Externally" busy={busy} onClose={() => { setExternal(false); setNotice(undefined); }} footer={
      <button type="button" className={primaryLink + disabledStyle} disabled={busy} onClick={() => void run(async () => {
        await action('external', { actionId: getActionId(JSON.stringify([externalDate, externalText, externalRecipient])), externalDate, externalText, recipient: externalRecipient });
        actionKey.current = undefined;
        setExternal(false); setExternalText(''); setNotice({ text: 'External send recorded. No email was sent.' });
      })}>Record External Send</button>
    }>
      <p>Use this to record an assignment you already sent, including before this feature was added. It does not send an email. Confirm that the assignment still applies to this appointment.</p>
      <Field label="Date Sent"><input className={fieldClass} type="date" max={easternDate()} value={externalDate} onChange={e => setExternalDate(e.target.value)} /></Field>
      <Field label="Recipient"><input className={fieldClass} type="email" value={externalRecipient} onChange={e => setExternalRecipient(e.target.value)} /></Field>
      <Field label="Original Subject and Message (Optional)"><textarea className={fieldClass} rows={5} maxLength={10000} value={externalText} onChange={e => setExternalText(e.target.value)} /></Field>
      {message}
    </Modal>}
  </section>;
}
