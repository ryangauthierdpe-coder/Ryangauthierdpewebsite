import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { projectId, publicAnonKey } from '../utils/supabase/config';
import { appointmentDate, easternTimestamp, money, serviceFeeCents, type ProposalView } from '../appointment-policy';
import { examinerEmail } from '../site-metadata';
import { PageHeading, primaryLink, secondaryLink, siteWidth, textLink } from './site-ui';

type Offer = Omit<ProposalView, 'respondedAt'> & { service: string };
const proposalEndpoint = `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7/appointment-proposal`;

export function AppointmentProposalPage() {
  const { hash } = useLocation();
  // Keep the capability in this private URL's fragment so a reload can
  // verify it again. It is never sent as a URL parameter or stored by the app.
  return <ProposalLookup key={hash} hash={hash} />;
}

function ProposalLookup({ hash }: { hash: string }) {
  const [credentials] = useState(() => {
    const parsed = /^#(booking_[a-zA-Z0-9_-]{4,100})\.([1-9]\d*)\.([a-f0-9]{64})$/.exec(hash);
    if (!parsed || !Number.isSafeInteger(Number(parsed[2]))) return null;
    return { bookingId: parsed[1], version: Number(parsed[2]), token: parsed[3] };
  });
  const [offer, setOffer] = useState<Offer>();
  const [error, setError] = useState('');
  const [working, setWorking] = useState(true);
  const [choice, setChoice] = useState<'accept' | 'decline'>();
  const busy = useRef(false);
  const responseHeading = useRef<HTMLHeadingElement>(null);
  const offerStatus = offer?.status;

  const request = async (action: 'view' | 'accept' | 'decline', signal?: AbortSignal) => {
    if (!credentials) throw new Error('This proposal link is incomplete or invalid. Open the full link from your proposal email.');
    const response = await fetch(proposalEndpoint, {
      method: 'POST', headers: { Authorization: `Bearer ${publicAnonKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...credentials, action }), cache: 'no-store', referrerPolicy: 'no-referrer', signal,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'This proposal could not be verified.');
    return data.proposal as Offer;
  };
  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      request('view', controller.signal).then(data => { if (!controller.signal.aborted) setOffer(data); })
        .catch(err => { if (!controller.signal.aborted) setError(err.message); })
        .finally(() => { if (!controller.signal.aborted) setWorking(false); });
    });
    return () => controller.abort();
  }, [credentials]);
  useEffect(() => {
    if (offerStatus === 'accepted' || offerStatus === 'declined') responseHeading.current?.focus();
  }, [offerStatus]);

  async function respond() {
    if (!choice || busy.current) return;
    busy.current = true; setWorking(true); setError('');
    try { setOffer(await request(choice)); setChoice(undefined); }
    catch (e) {
      try { setOffer(await request('view')); } catch { setOffer(undefined); }
      setChoice(undefined);
      setError(e instanceof Error ? e.message : 'Your response could not be verified.');
    } finally { busy.current = false; setWorking(false); }
  }
  const fee = serviceFeeCents(offer?.examFee) ?? 0;
  return <div className="min-h-screen bg-[#faf9f5]">
    <PageHeading eyebrow="Appointments" title="Review Appointment Proposal" description="Review the proposed appointment and fees. Your response does not confirm or change an appointment. Ryan will confirm separately." editorial={false} />
    <div className={`${siteWidth} py-8`}>
      <section className="max-w-3xl space-y-5 rounded-xl border border-stone-200 bg-white p-5 sm:p-8" aria-busy={working}>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-900">{error}</p>}
        {!offer && working && <p role="status">Checking your proposal link…</p>}
        {offer && <>
          <h2 className="font-display text-2xl text-slate-950">{offer.service}</h2>
          <dl className="grid gap-4 text-slate-800 sm:grid-cols-2">
            {[
              ['Date and Time', `${appointmentDate(offer.selectedDate)} · ${offer.selectedTime} Eastern Time`],
              ['Proposal Expires', easternTimestamp(offer.expiresAt)],
              ['Testing Location', offer.approvedLocation.airport],
              ['Meeting Address', offer.approvedLocation.address],
              ['Meeting Instructions', offer.approvedLocation.instructions],
              ['Practical Test Fee', money(fee)],
              ['Travel Fee', money(offer.travelFeeCents)],
              ['Total Appointment Fee', money(fee + offer.travelFeeCents)],
              ['Remarks', offer.remarks],
            ].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-line break-words">{value}</dd></div>)}
          </dl>
          {offer.status === 'awaiting' ? <>
            <p className="border-t border-stone-200 pt-4">No payment is collected through the proposal page. This proposal link is intended for you. Please do not forward it.</p>
            <div className="flex flex-wrap gap-3">
              <button className={primaryLink} type="button" disabled={working} aria-pressed={choice === 'accept'} onClick={() => setChoice('accept')}>Accept Proposal</button>
              <button className={secondaryLink} type="button" disabled={working} aria-pressed={choice === 'decline'} onClick={() => setChoice('decline')}>Decline Proposal</button>
            </div>
            {choice && <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <p role="status">{choice === 'accept' ? 'Send your acceptance of these terms to Ryan?' : 'Tell Ryan that you decline these terms?'}</p>
              <button className={primaryLink} type="button" disabled={working} onClick={respond}>{working ? 'Recording…' : 'Submit Response'}</button>
            </div>}
          </> : <div className="rounded-lg bg-emerald-50 p-4 text-emerald-950">
            <h3 tabIndex={-1} ref={responseHeading} className="font-semibold focus-visible:outline-2">Proposal {offer.status === 'accepted' ? 'Accepted' : 'Declined'}</h3>
            <p>{offer.status === 'accepted' ? 'Your acceptance was recorded. Ryan will recheck availability and send written confirmation or an update if he can proceed.' : 'Your decline was recorded. You can contact Ryan if you’d like to discuss other options.'} Any existing confirmed appointment remains unchanged.</p>
          </div>}
        </>}
        <p><a className={textLink} href={examinerEmail()}>Contact Ryan About This Appointment</a></p>
      </section>
    </div>
  </div>;
}
