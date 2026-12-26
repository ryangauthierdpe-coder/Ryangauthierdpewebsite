import { useRef, useState } from 'react';
import { dayLabel, serviceName, type Booking } from '../admin-data';
import { Field, fieldClass, Modal } from './admin-controls';
import { primaryLink, secondaryLink } from './site-ui';

export function LegacyLocationReview({ records, onVerify, onClose }: {
  records: Booking[];
  onVerify: (record: Booking, location: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const [limit, setLimit] = useState(20);
  const [location, setLocation] = useState('');
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const lock = useRef(false);
  const selected = records.filter(b => checked.includes(b.bookingId));
  const submit = async () => {
    if (lock.current || !approved || !location.trim() || !selected.length) return;
    lock.current = true;
    setBusy(true);
    const failed: string[] = [];
    const names: string[] = [];
    for (const b of selected) {
      try { await onVerify(b, location.trim()); }
      catch { failed.push(b.bookingId); names.push(b.name); }
    }
    setChecked(failed);
    setApproved(false);
    setFeedback(`${selected.length - failed.length} verified. ${failed.length ? `Not verified: ${names.join(', ')}. Refresh and review those records individually.` : 'No email or Calendar changes.'}`);
    lock.current = false;
    setBusy(false);
  };
  return <Modal title="Verify Legacy Meeting Locations" onClose={onClose} busy={busy}
    footer={<button type="button" className={primaryLink} disabled={busy || !approved || !location.trim() || !selected.length} onClick={() => void submit()}>Verify {selected.length} Selected</button>}>
    <p>Select only concluded appointments you’ve checked. Enter the same verified location for the selected records. No location is assumed; email and Calendar events are not changed.</p>
    <fieldset disabled={busy} className="space-y-3">
      <legend className="font-semibold">Select Records</legend>
      {!records.length && <p>No unverified legacy records remain in this review.</p>}
      <ul className="max-h-56 divide-y divide-slate-200 overflow-y-auto">
        {records.slice(0, limit).map(b => <li key={b.bookingId}>
          <label className="flex min-h-11 items-center gap-3 py-2">
            <input type="checkbox" className="size-5 shrink-0 focus-visible:outline-2" checked={checked.includes(b.bookingId)}
              onChange={e => { setChecked(e.target.checked ? [...checked, b.bookingId] : checked.filter(id => id !== b.bookingId)); setApproved(false); }} />
            <span><strong>{b.name}</strong> · {dayLabel(b.selectedDate)} · {serviceName(b.serviceType)}<br />Saved: {b.location || 'Not recorded'}</span>
          </label>
        </li>)}
      </ul>
      {records.length > limit && <button type="button" className={secondaryLink} onClick={() => setLimit(n => n + 20)}>Show More Records</button>}
      <Field label="Verified Meeting Location"><input className={fieldClass} maxLength={500} value={location} onChange={e => { setLocation(e.target.value); setApproved(false); }} /></Field>
      <label className="flex min-h-11 items-center gap-3 font-semibold"><input className="size-5 shrink-0 focus-visible:outline-2" type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} />I verified this location for every selected appointment.</label>
    </fieldset>
    {feedback && <p role="status">{feedback}</p>}
  </Modal>;
}
