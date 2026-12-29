import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { ArrowRight, CalendarDays, CalendarClock, ClipboardList, ExternalLink, ListChecks, Plus, RefreshCw, Search, Settings2, Trash2, ChartNoAxesColumn } from 'lucide-react';
import { projectId } from '../utils/supabase/config';
import { AWAITING_RESCHEDULE, appointmentDate, easternTimestamp, locationReady, money, postponedCalendarRemoval, postponementReasons, usesAdministrativeLocation, WST_TERMINAL } from '../appointment-policy';
import { acceptedConfirmationProposal, at, attention, attentionGroups, blankFilters, calendarIssue, canCloseOut, canRecordOutcome, category, communicationIssues, compareAgenda, confirmationIssues, confirmedConflicts, dayLabel, displayServiceId, formatLabel, isHistorical, issues, locationFilter, locationName, match, outcomeLabel, outcomes, recentCloseOut, recordedAmounts, recordedLocationOnly, requestedLocation, savedMeetingLocation, scenarioQueueStatus, serviceName, statusLabel, waiting, type Booking, type Section } from '../admin-data';
import { confirmationStatuses, readConfirmationBooking, type ConfirmationResult } from '../admin-confirmation';
import { AppointmentOperationsPanel } from './appointment-operations-panel';
import { AdminReports, ExportControl } from './admin-reports';
import { AdminSettings } from './admin-settings';
import { AdminCalendar } from './admin-calendar';
import { AvailabilityManager, useAvailabilityManager } from './availability-manager';
import { calendarViews, civilLabel, type CalendarSeed, type CalendarView } from '../admin-calendar-data';
import { easternDate } from '../supabase/functions/server/scheduling';
import { Disclosure, Field, fieldClass, linkClass, Modal, panelClass, Select } from './admin-controls';
import { ConfirmBooking, EditBooking, ManualBooking } from './admin-booking-forms';
import { ScenarioPanel, type RecentDestination } from './admin-scenario';
import { scenarioMessages, scenarioTask } from '../../../supabase/functions/server/scenario-policy';
import { primaryLink, secondaryLink } from './site-ui';
import { DisplayBoundary } from './route-recovery';

const api = `https://${projectId}.supabase.co/functions/v1/make-server-e4d9f7d7`;
const nav = [['Needs Attention', ListChecks], ['Appointments', ClipboardList], ['Availability', CalendarClock], ['Reports', ChartNoAxesColumn], ['Settings', Settings2]] as const;
type View = typeof nav[number][0];
const agendaViews = ['Upcoming', 'Pending Requests', 'Awaiting Reschedule', 'Historical', 'All Records', 'Trash'] as const;
type Agenda = typeof agendaViews[number] | 'Attention Matches';
type Decision = { title: string; text: string; label: string; email?: boolean; explanation?: boolean; destructive?: boolean; action: (send: boolean, explanation?: string) => Promise<void> };
const statusStyle: Record<string, string> = { confirmed: 'bg-emerald-100 text-emerald-950', pending: 'bg-amber-100 text-amber-950', [AWAITING_RESCHEDULE]: 'bg-violet-100 text-violet-950', completed: 'bg-blue-100 text-blue-950', cancelled: 'bg-slate-200 text-slate-900' };
const tag = 'inline-flex w-fit max-w-full rounded-full px-2.5 py-1 text-xs font-semibold leading-4';
const viewKey = 'dpe.admin.appointment-view';
function readCalendarView(): CalendarView {
  try { const saved = localStorage.getItem(viewKey); if (calendarViews.includes(saved as CalendarView)) return saved as CalendarView; } catch { /* browser storage may be disabled */ }
  return 'List';
}

function CopyValue({ label, value, notify }: { label: string; value?: string; notify: (text: string, error?: boolean) => void }) {
  return <div className="min-w-0"><dt className="text-sm font-semibold text-slate-700">{label}</dt>
    <dd className="flex flex-wrap items-center gap-x-2 [overflow-wrap:anywhere]">
      <span className="min-w-0">{value || 'Not Recorded'}</span>
      {value && <button className={linkClass} type="button" aria-label={`Copy ${label}`} onClick={async () => {
        try { await navigator.clipboard.writeText(value); notify(`${label} copied.`); }
        catch { notify('Clipboard access is unavailable. You can select and copy the value manually.', true); }
      }}>Copy</button>}
    </dd>
  </div>;
}
function Item({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className="text-sm font-semibold text-slate-700">{label}</dt><dd className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{children || 'Not Recorded'}</dd></div>;
}
function QueueRecord({ booking: b, onOpen, children }: { booking: Booking; onOpen: () => void; children?: ReactNode }) {
  return <button type="button" className="flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-800" onClick={onOpen}>
    <span className="min-w-0 [overflow-wrap:anywhere]"><strong>{b.name}</strong> <span className="text-slate-700">· {serviceName(b.serviceType)}{b.deletedAt ? ' · Trash' : ''}</span>{children}</span>
    <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-emerald-800" />
  </button>;
}
const scenarioTag = {
  'Not Started': 'bg-slate-200 text-slate-950',
  'Draft Saved': 'bg-blue-100 text-blue-950',
  Sent: 'bg-emerald-100 text-emerald-950',
  'Review Required': 'bg-amber-100 text-amber-950',
};
const scenarioDate = (day: string) => civilLabel(day, { month: 'long', day: 'numeric' });
function ScenarioQueueDetails({ booking, task, showTiming = false }: {
  booking: Booking; task: NonNullable<ReturnType<typeof scenarioTask>>; showTiming?: boolean;
}) {
  const status = scenarioQueueStatus(booking, task);
  return <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
    <span className="text-slate-700">{scenarioDate(booking.selectedDate)} · Scenario due {scenarioDate(task.due)}
      {showTiming && <span className={task.timing === 'Overdue' ? 'font-semibold text-red-800' : undefined}> · {task.timing}</span>}
    </span>
    <span className={`${tag} ${scenarioTag[status]}`}>{status}</span>
  </span>;
}
export function AdminPage({ accessToken, onSessionExpired, onLogout }: { accessToken: string; onSessionExpired: () => void; onLogout?: () => void }) {
  const { hash } = useLocation();
  const [view, setView] = useState<View>('Needs Attention');
  const [agenda, setAgenda] = useState<Agenda>('Upcoming');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [trash, setTrash] = useState<Booking[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filters, setFilters] = useState(blankFilters);
  const [focusedId, setFocusedId] = useState('');
  const focusReturn = useRef<HTMLElement | null>(null);
  const [showCloseOut, setShowCloseOut] = useState(false);
  const [expandedAttention, setExpandedAttention] = useState<Record<string, boolean>>({});
  const toggleAttention = (key: string) => setExpandedAttention(current => ({ ...current, [key]: !current[key] }));
  const [section, setSection] = useState<Section>('summary');
  const [jump, setJump] = useState(0);
  const [limit, setLimit] = useState(40);
  const [now, setNow] = useState(Date.now);
  const [notice, setNotice] = useState<{ text: string; error: boolean }>();
  const [editor, setEditor] = useState<{ booking: Booking; mode?: 'edit' | 'reschedule' }>();
  const [confirmation, setConfirmation] = useState<Booking>();
  const [confirmationReceipt, setConfirmationReceipt] = useState<(ConfirmationResult & { before: Booking })>();
  const [detailReload, setDetailReload] = useState(0);
  const [recoveringDetail, setRecoveringDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [postpone, setPostpone] = useState<{ booking: Booking; reason: string; notes: string; sendEmail: boolean }>();
  const [manual, setManual] = useState<CalendarSeed>();
  const [appointmentView, setAppointmentView] = useState(readCalendarView);
  const [calendarDate, setCalendarDate] = useState(() => easternDate());
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const effectiveView = narrow && appointmentView !== 'List' ? 'Day' : appointmentView;
  const [decision, setDecision] = useState<Decision>();
  const [outcome, setOutcome] = useState<{ booking: Booking; complete: boolean }>();
  const [original, setOriginal] = useState<Booking>();
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [typed, setTyped] = useState('');
  const [explanation, setExplanation] = useState('');
  const lock = useRef(false);
  const generation = useRef(0);
  const detail = useRef<HTMLDivElement>(null);
  const notify = (text: string, error = false) => setNotice({ text, error });
  const request = async (path: string, method = 'GET', body?: object, timeout?: number) => {
    const controller = timeout ? new AbortController() : undefined;
    const timer = controller ? window.setTimeout(() => controller.abort(), timeout) : undefined;
    try {
      const response = await fetch(`${api}${path}`, { method, cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}`, ...(body && { 'Content-Type': 'application/json' }) },
        ...(body && { body: JSON.stringify(body) }), signal: controller?.signal });
      const data = await response.json().catch(() => null);
      if (response.status === 401) onSessionExpired();
      if (response.status === 403) { setLoaded(false); setBookings([]); setTrash([]); setLoadError('This account is not authorized to manage bookings.'); }
      if (!response.ok || !data) throw Object.assign(new Error(data?.error || `The booking service returned HTTP ${response.status}.`), { status: response.status });
      return data;
    } finally { window.clearTimeout(timer); }
  };
  const availability = useAvailabilityManager(request);
  const readAll = async (path: string) => {
    const records = new Map<string, Booking>();
    const cursors = new Set<string>();
    let after = '';
    do {
      const data = await request(`${path}${after ? `?after=${encodeURIComponent(after)}` : ''}`, 'GET', undefined, 15000);
      if (!Array.isArray(data.bookings) || (data.next && (typeof data.next !== 'string' || cursors.has(data.next)))) throw new Error('Unexpected appointment history response.');
      data.bookings.forEach((b: Booking) => records.set(b.bookingId, b));
      after = data.next || '';
      if (after) cursors.add(after);
    } while (after);
    return [...records.values()];
  };
  const refresh = async () => {
    const id = ++generation.current;
    setLoading(true); setLoadError('');
    try {
      const [active, deleted] = await Promise.all([readAll('/bookings'), readAll('/bookings/deleted/all')]);
      if (id !== generation.current) return;
      setBookings(active); setTrash(deleted.filter(b => !active.some(a => a.bookingId === b.bookingId))); setLoaded(true); setNow(Date.now());
    } catch (error) { if (id === generation.current) setLoadError((error as Error).message); }
    finally { if (id === generation.current) setLoading(false); }
  };
  useEffect(() => { void refresh(); return () => { generation.current++; }; }, [accessToken]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const change = () => setNarrow(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    if (!jump || !detail.current) return;
    const target = [...detail.current.querySelectorAll<HTMLElement>(`[data-operation="${section}"] > summary, [data-operation="${section}"] [data-operation-focus]`)].find(el => el.getClientRects().length) ?? detail.current;
    target.focus({ preventScroll: true }); target.scrollIntoView({ block: 'nearest' });
  }, [jump, section]);
  const replace = (b: Booking) => {
    if (!b) return;
    if (b.deletedAt) { setBookings(list => list.filter(x => x.bookingId !== b.bookingId)); setTrash(list => [b, ...list.filter(x => x.bookingId !== b.bookingId)]); }
    else { setTrash(list => list.filter(x => x.bookingId !== b.bookingId)); setBookings(list => [b, ...list.filter(x => x.bookingId !== b.bookingId)]); }
  };
  const withBooking = (b: Booking) => async (suffix: string, body: object, method: 'POST' | 'PUT' = 'POST') => {
    if (loading || !loaded) throw new Error('Wait for the booking list to finish refreshing.');
    const reply = await request(`/bookings/${b.bookingId}${suffix}`, method, { ...body, expectedVersion: b.recordVersion });
    replace(reply.booking); return reply;
  };
  const result = (reply: any, success: string) => {
    if (reply.booking) replace(reply.booking);
    const warning = [reply.warning, reply.calendarWarning].filter(Boolean).join(' ');
    notify(warning ? `${success} ${warning}` : success, !!warning);
  };
  const act = async (fn: () => Promise<void>, inDialog = true) => {
    if (lock.current || loading || !loaded) return;
    lock.current = true; setBusy(true); setDialogError('');
    try { await fn(); setDecision(undefined); setOutcome(undefined); setOriginal(undefined); setPostpone(undefined); }
    catch (err) { if (inDialog) setDialogError((err as Error).message); else notify((err as Error).message, true); }
    finally { lock.current = false; setBusy(false); }
  };
  const ask = (value: Decision) => { setTyped(''); setExplanation(''); setDialogError(''); setDecision(value); };
  const selectView = (value: View) => { setFocusedId(''); setView(value); setNotice(undefined); };
  const selectAgenda = (value: Agenda) => { setAgenda(value); setLimit(40); if (value === 'Awaiting Reschedule') setFilters(blankFilters); };
  const focusBooking = (b: Booking, to: Section = 'summary', trigger?: HTMLElement) => {
    focusReturn.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setFocusedId(b.bookingId); setSection(to); setJump(x => x + 1);
  };
  const jumpSection = (s: Section) => { setSection(s); setJump(x => x + 1); };
  const all = [...bookings, ...trash];
  const conflicts = useMemo(() => confirmedConflicts(bookings, now), [bookings, now]);
  const focused = all.find(b => b.bookingId === focusedId);
  const receipt = focused && confirmationReceipt?.booking.bookingId === focused.bookingId &&
    focused.status === 'confirmed' && confirmationReceipt.booking.revision === focused.revision ? confirmationReceipt : undefined;
  const receiptStatuses = focused && receipt ? confirmationStatuses(receipt.before, focused, receipt.attempt, !!receipt.recovered) : undefined;
  const readBooking = async (id: string) => readConfirmationBooking(await request(`/bookings/${id}`, 'GET', undefined, 10000), id);
  useEffect(() => {
    if (!loaded) return;
    const params = new URLSearchParams(hash.slice(1));
    const id = params.get('appointment');
    if (!id || !/^booking_[a-zA-Z0-9_-]{4,100}$/.test(id)) return;
    const record = all.find(b => b.bookingId === id);
    const target = params.get('section');
    if (record) focusBooking(record, target === 'communications' || target === 'location' || target === 'scenario' ? target : 'summary');
    else notify('This appointment record is no longer available.', true);
  }, [hash, loaded]);
  const scoped = agenda === 'Attention Matches' && filters.issue ? all : agenda === 'Trash' ? trash : bookings;
  const filtered = scoped.filter(b => (
    agenda === 'Upcoming' ? b.status === 'confirmed' && !isHistorical(b, now) :
      agenda === 'Pending Requests' ? b.status === 'pending' : agenda === 'Awaiting Reschedule' ? b.status === AWAITING_RESCHEDULE : agenda === 'Historical' ? isHistorical(b, now) : true
  ) && match(b, filters, now, conflicts)).sort((a, b) => compareAgenda(a, b, agenda === 'Historical' || agenda === 'Trash'));
  const selectCalendar = (mode: CalendarView) => {
    setAppointmentView(mode);
    try { localStorage.setItem(viewKey, mode); } catch { /* keep the session selection */ }
  };
  const navigateCalendar = (date: string) => { setCalendarDate(date); };
  const slice = filtered.slice(0, limit);
  const groups = new Map<string, Booking[]>();
  slice.forEach(b => { const day = b.selectedDate || ''; groups.set(day, [...(groups.get(day) || []), b]); });
  const waitingList = bookings.filter(b => waiting(b, now)).sort((a, b) => Date.parse(a.proposal!.expiresAt) - Date.parse(b.proposal!.expiresAt));
  const taskGroups = attentionGroups(all, now, conflicts);
  if (!taskGroups.some(({ issue }) => issue[0] === AWAITING_RESCHEDULE)) taskGroups.unshift({ issue: issues[0], list: [] });
  const upcomingScenarioReview = bookings.flatMap(booking => {
    const task = scenarioTask(booking, now);
    return task && (task.outstanding || (task.issued && !booking.scenario?.notRequired)) ? [{ booking, task }] : [];
  }).sort((a, b) => a.task.due.localeCompare(b.task.due) || compareAgenda(a.booking, b.booking));
  const scenarioQueue = upcomingScenarioReview.filter(({ task }) => task.visible);
  const closeOut = bookings.filter(b => recentCloseOut(b, now)).sort((a, b) => compareAgenda(a, b, true));
  const recentDestinations: RecentDestination[] = [];
  for (const entry of bookings.flatMap(scenarioMessages)
    .filter(entry => entry.status === 'accepted' && entry.scenario?.draft?.destination)
    .sort((a, b) => b.at.localeCompare(a.at))) {
    const { destination, chooseAirport, destinationAirport } = entry.scenario!.draft!;
    if (!recentDestinations.some(r => r.destination === destination && r.chooseAirport === chooseAirport)) recentDestinations.push({ destination, chooseAirport, destinationAirport });
    if (recentDestinations.length === 12) break;
  }
  const [showAllScenarios, setShowAllScenarios] = useState(false);
  const taskTotal = new Set([...taskGroups.flatMap(group => group.list.map(item => item.booking.bookingId)), ...scenarioQueue.map(item => item.booking.bookingId), ...closeOut.map(b => b.bookingId)]).size;
  const setFilter = (key: keyof typeof filters, value: string) => { setFilters(f => ({ ...f, [key]: value })); setLimit(40); };
  const options = (map: (b: Booking) => string) => [...new Set(scoped.map(map).filter(Boolean))].sort();
  const cancel = (b: Booking) => {
    const decline = b.status === 'pending';
    const awaiting = b.status === AWAITING_RESCHEDULE;
    const title = decline ? 'Decline Request' : 'Cancel Appointment';
    const canEmail = decline ? b.selectedDate >= easternDate(new Date(now)) : awaiting || (b.status === 'confirmed' && !isHistorical(b, now));
    ask({ title, label: title, email: canEmail, explanation: canEmail, text: decline ? 'Closes this pending request and withdraws its proposal, if any. The record and its history remain available. No calendar slot was reserved.' :
      awaiting ? 'Closes this postponed appointment without a replacement date and withdraws any active proposal. The booking and history remain available.' :
      'Releases the appointment slot and removes its linked Calendar event. The booking and history remain available.',
    action: async (sendEmail, applicantCloseExplanation) => result(await withBooking(b)('', { status: 'cancelled', sendEmail, ...(sendEmail && applicantCloseExplanation && { applicantCloseExplanation }) }, 'PUT'), 'Booking status saved.') });
  };
  const move = (b: Booking) => {
    const active = b.status === 'pending' || b.status === 'confirmed';
    ask({ title: 'Move Record to Trash', label: 'Move to Trash', email: active && !isHistorical(b, now),
      text: active ? `${b.status === 'confirmed' ? 'Cancels this confirmed appointment, releases the slot and removes its linked Calendar event.' : 'Declines this pending request and withdraws any active proposal.'} The record and history stay in Trash and can be restored.` :
        'Moves the record and its history to recoverable Trash. No applicant email is sent. Any linked Calendar event is removed.',
      action: async sendEmail => {
        result(await request(`/bookings/${b.bookingId}?${new URLSearchParams({ sendEmail: String(sendEmail), ...(b.recordVersion && { version: b.recordVersion }) })}`, 'DELETE'), 'Record moved to Trash.');
        setFocusedId('');
      } });
  };
  const detailView = (b: Booking) => {
    const flags = attention(b, now, conflicts);
    const amounts = recordedAmounts(b);
    const follow = ['Retest', 'Continuation'].includes(category(b));
    const review = (s: Section, label: string) => <button type="button" className={secondaryLink} onClick={() => jumpSection(s)}>{label}</button>;
    const scenario = scenarioTask(b, now);
    const calendar = calendarIssue(b, now);
    const calendarActionable = calendar === 'active' || calendar === 'linked';
    const awaiting = b.status === AWAITING_RESCHEDULE;
    const pending = b.status === 'pending';
    const proposal = acceptedConfirmationProposal(b);
    const blockers = !b.deletedAt && (pending || awaiting) ? confirmationIssues(b, proposal?.selectedDate ?? b.selectedDate, proposal?.selectedTime ?? b.selectedTime, proposal?.examFee ?? b.examFee ?? '', now) : [];
    const removalPending = postponedCalendarRemoval(b);
    const upcoming = b.status === 'confirmed' && Number.isFinite(at(b)) && at(b) > now;
    const communicationProblem = flags.some(([id]) => id === 'notification') ||
      communicationIssues(b).some(entry => entry.type === 'scenario' && !!scenario);
    const latest = [...(b.communications ?? [])].reverse().find(entry => !['request-alert', 'proposal-accepted', 'proposal-declined'].includes(entry.type));
    const openOutcome = (complete: boolean) => { setDialogError(''); setChoice(complete ? (b.outcome || '') : (b.outcome ?? '')); setOutcome({ booking: b, complete }); };
    const reminder = <button type="button" className={secondaryLink} disabled={busy || loading} onClick={() => ask({
      title: 'Send Reminder', label: 'Send Reminder', text: 'Sends an applicant reminder for this confirmed appointment. Repeated clicks do not create a new reminder for the same appointment version.',
      action: async () => result(await withBooking(b)('/send-reminder', {}), 'Reminder processed. Check communications for the provider outcome.'),
    })}>Send Reminder</button>;
    return <div ref={detail} tabIndex={-1} data-operation="summary" className="space-y-4 border-t border-slate-200 bg-slate-50 p-3 focus-visible:outline-2 focus-visible:outline-emerald-800 sm:p-5">
      <section aria-label="Appointment Summary" className={`${panelClass} space-y-3 p-3 sm:p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Appointment Summary</h3>
        <span className={`${tag} ${statusStyle[b.status] || 'bg-white'}`}>{statusLabel(b)}</span>
      </div>
      <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Item label="Applicant">{b.name}</Item>
        <Item label="Certificate, Rating or Service">{serviceName(b.serviceType)}{follow && b.retestCertificationType ? ` · ${serviceName(b.retestCertificationType)}` : ''}</Item>
        <Item label="Appointment Type">{category(b)}{b.appointmentMode ? ` · ${formatLabel(b)}` : ''}</Item>
        <Item label={pending ? 'Requested Date and Time' : 'Appointment Date and Time'}>{b.selectedDate ? <>{dayLabel(b.selectedDate)}<br />{b.selectedTime ? `${b.selectedTime}${b.selectedTime.includes(' - ') ? ' ET' : ''}` : 'Time Not Recorded'}</> : b.postponement ? 'No replacement date scheduled' : 'Date Not Recorded'}</Item>
        <Item label={locationReady(b) ? 'Approved or Verified Location' : pending ? 'Proposed Meeting Location' : 'Recorded Meeting Location'}>{savedMeetingLocation(b) || (pending ? b.requestedLocationChoice === 'wst' ? WST_TERMINAL : requestedLocation(b) : '')}</Item>
        <Item label="Recorded Fees">Service {amounts.service === undefined ? 'not recorded' : money(amounts.service)} · Travel {amounts.travel === undefined ? 'not recorded' : money(amounts.travel)}{amounts.total !== undefined && <><br /><strong>Total {money(amounts.total)}</strong></>}</Item>
        {b.postponement && <Item label="Postponement">{dayLabel(b.postponement.selectedDate)} · {b.postponement.selectedTime} ET<br />{postponementReasons[b.postponement.reason]} · {easternTimestamp(b.postponement.at)}{b.postponement.notes && <><br />{b.postponement.notes}</>}</Item>}
        {(b.notes || b.portionsRemaining) && <div className="sm:col-span-2"><Item label="Appointment Notes">{b.notes}{b.portionsRemaining && <>{b.notes && <br />}Portions remaining: {b.portionsRemaining}</>}</Item></div>}
      </dl>
      </section>
      <section aria-label="Manage Appointment" className={`${panelClass} space-y-3 p-3 sm:p-4`}>
      <h3 className="font-bold">Manage Appointment</h3>
      {b.deletedAt ? <div className="flex flex-wrap items-center gap-2">
        <button className={primaryLink} disabled={busy} onClick={() => ask({ title: 'Restore Record', label: 'Restore Record', text: 'Restores the record and its history. It does not restore a confirmed slot, reactivate a Calendar event, or send an email. Resolve linked Calendar failures first.',
          action: async () => { result(await request(`/bookings/${b.bookingId}/restore`, 'POST', { expectedVersion: b.recordVersion }), 'Record restored.'); } })}>Restore Record</button>
        <button className={secondaryLink} disabled={busy} onClick={() => ask({ title: 'Permanently Delete Record', label: 'Permanently Delete', destructive: true,
          text: 'Permanently removes this record and its communication history. It cannot be restored, and no applicant email will be sent.', action: async () => {
            await request(`/bookings/${b.bookingId}/permanent`, 'DELETE', { expectedVersion: b.recordVersion, confirmation: 'DELETE' });
            setTrash(x => x.filter(item => item.bookingId !== b.bookingId)); setFocusedId(''); notify('Record permanently deleted.');
          } })}>Permanently Delete…</button>
      </div> : <>
        <div className="flex flex-wrap gap-2">
          {(pending || awaiting) && <button className={primaryLink} disabled={busy || loading} aria-describedby={blockers.length ? 'confirmation-prerequisites' : undefined} onClick={() => setConfirmation(b)}>Confirm Appointment</button>}
          {canCloseOut(b, now) && <button className={primaryLink} disabled={busy || loading} onClick={() => openOutcome(true)}>Complete Appointment</button>}
          {!(b.status === 'cancelled' && b.postponement && !b.selectedDate) && <button className={secondaryLink} disabled={busy || loading} onClick={() => setEditor({ booking: b })}>Edit Details</button>}
          {upcoming && <><button className={secondaryLink} disabled={busy || loading} onClick={() => setEditor({ booking: b, mode: 'reschedule' })}>Reschedule Appointment</button>
            <button className={secondaryLink} disabled={busy || loading} onClick={() => { setDialogError(''); setPostpone({ booking: b, reason: '', notes: '', sendEmail: true }); }}>Postpone Appointment</button></>}
          {(pending || b.status === 'confirmed' || awaiting) && <button className={secondaryLink} disabled={busy || loading} onClick={() => cancel(b)}>{pending ? 'Decline Request' : 'Cancel Appointment'}</button>}
          {b.status === 'confirmed' && acceptedConfirmationProposal(b) && <button className={secondaryLink} disabled={busy || loading} onClick={() => setConfirmation(b)}>{b.proposal?.correctedService ? 'Apply Accepted Service Correction' : 'Apply Accepted Reschedule'}</button>}
          {scenario && review('scenario', scenario.needsReview ? 'Review Scenario' : scenario.issued ? 'View or Edit Scenario' : 'Prepare Scenario')}
          {upcoming && reminder}
        </div>
        {!!blockers.length && <div id="confirmation-prerequisites" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
          <p className="font-semibold">Before Confirming</p>
          <ul className="list-disc pl-5">{blockers.map(blocker => <li key={blocker}>{blocker}</li>)}</ul>
          <div className="flex flex-wrap gap-x-2">
            {blockers.some(item => /location|proposal/i.test(item)) && (!usesAdministrativeLocation(b.serviceType) || recordedLocationOnly(b)) && review('location', 'Review Location and Proposal')}
            {removalPending && review('calendar', 'Review Calendar Removal')}
          </div>
        </div>}
        {flags.some(([id]) => id === 'conflict') && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">This confirmed appointment overlaps another confirmed booking.</p>}
      </>}
      </section>
      <section aria-label="Supporting Information" className="space-y-3">
      <h3 className="font-bold">Supporting Information</h3>
      <div className="flex flex-wrap gap-2">
        <span className={`${tag} ${communicationProblem ? 'bg-amber-100 text-amber-950' : 'bg-white'}`}>Email: {communicationProblem ? 'Needs Review' : latest?.status === 'accepted' ? 'Provider Accepted' : latest?.status === 'external' ? 'Recorded Externally' : 'See History'}</span>
        <span className={`${tag} ${calendarActionable ? 'bg-amber-100 text-amber-950' : 'bg-white'}`}>Calendar: {calendarActionable ? 'Needs Review' : calendar === 'reviewed' ? 'Reviewed' : calendar === 'historical' ? 'See History' : b.calendarSync?.status === 'synced' ? 'Synchronized' : b.calendarEventId ? 'Linked Event' : 'Sync Not Recorded'}</span>
        {calendarActionable && review('calendar', removalPending ? 'Review Calendar Removal' : 'Review Calendar Issue')}
      </div>
      <Disclosure title="Applicant Records and Outcome"><dl className="grid gap-3 text-sm sm:grid-cols-2">
        <CopyValue label="Email" value={b.email} notify={notify} /><CopyValue label="Phone" value={b.phone} notify={notify} />
        {(b.iacraFtn || !usesAdministrativeLocation(b.serviceType) || b.appointmentMode === 'remote') && <CopyValue label="IACRA FTN" value={b.iacraFtn} notify={notify} />}
        {b.aircraftMakeModel && <Item label="Aircraft">{b.aircraftMakeModel}</Item>}
        {requestedLocation(b) && <Item label="Requested Location">{requestedLocation(b)}</Item>}
        <Item label="Recorded Outcome">{outcomeLabel(b)}</Item>
      </dl></Disclosure>
      {!scenario && b.history?.some(entry => entry.action === 'Scenario Needs Review') && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Review the prior scenario before reuse. It was retained when the service was corrected and was not resent.</p>}
      {follow && <Disclosure title="Original Test Linkage"><dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Item label="Original Test">{[b.originalTestDate ? dayLabel(b.originalTestDate) : '', b.retestCertificationType ? serviceName(b.retestCertificationType) : ''].filter(Boolean).join(' · ')}</Item>
        <Item label="Original Record">{b.originalOutsideSystem ? 'Not in Website' : b.originalBookingId ? (bookings.find(x => x.bookingId === b.originalBookingId)?.name || 'Linked Record Not Available') : 'Not Linked'}</Item>
      </dl>{!b.deletedAt && <button className={secondaryLink} onClick={() => { setDialogError(''); setChoice(b.originalOutsideSystem ? 'external' : b.originalBookingId ?? ''); setOriginal(b); }}>Link Original Test</button>}</Disclosure>}
      <ScenarioPanel key={`${b.bookingId}-scenario`} booking={b} now={now} reveal={section === 'scenario' ? jump : 0} call={withBooking(b)} request={request} recent={recentDestinations} />
      <AppointmentOperationsPanel key={`${b.bookingId}-${b.status}`} booking={b} call={withBooking(b)} request={request} reveal={section} revealKey={jump} onConfirm={() => setConfirmation(b)} />
      <Disclosure title="Activity History">{b.history?.length ? <ul className="space-y-2 text-sm">{[...b.history].reverse().map((h, i) => <li key={i}><strong>{h.action}</strong> · {easternTimestamp(h.timestamp)}<p className="[overflow-wrap:anywhere]">{h.details}</p></li>)}</ul> : <p className="text-sm">No recorded history for this appointment.</p>}</Disclosure>
      {!b.deletedAt && (canRecordOutcome(b, now) || (!awaiting && !removalPending)) && <Disclosure title="Record Maintenance"><div className="flex flex-wrap gap-2">
        {canRecordOutcome(b, now) && <button className={secondaryLink} onClick={() => openOutcome(false)}>Correct Outcome Only</button>}
        {!awaiting && !removalPending && <button className={secondaryLink} onClick={() => move(b)}><Trash2 aria-hidden="true" className="size-4" /> Move to Trash</button>}
      </div></Disclosure>}
      </section>
    </div>;
  };
  return <div className="min-h-screen bg-[#f3f5f6] text-slate-950">
    <header className="bg-[#0e2035] text-white">
      <div className="mx-auto max-w-7xl px-3 pt-5 sm:px-7 sm:pt-7">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
          <div><p className="text-sm font-semibold tracking-wide text-emerald-200">DPERYAN.COM / EXAMINER OPERATIONS</p><h1 className="mt-1 font-display text-3xl tracking-tight sm:text-4xl">Admin Dashboard</h1></div>
          <div className="flex flex-wrap gap-2">
            <button className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-400 px-3 text-sm font-semibold focus-visible:outline-2 disabled:opacity-70" disabled={loading} onClick={() => void refresh()}><RefreshCw aria-hidden="true" className="size-4" /> Refresh</button>
            {onLogout && <button className="min-h-11 whitespace-nowrap rounded-lg border border-slate-400 px-3 text-sm font-semibold focus-visible:outline-2" onClick={onLogout}>Sign Out</button>}
          </div>
        </div>
        <nav aria-label="Administration" className="grid grid-cols-2 gap-x-1 sm:flex sm:flex-wrap sm:gap-x-5">
          {nav.map(([label, Icon]) => <button key={label} type="button" aria-current={view === label ? 'page' : undefined} onClick={() => selectView(label)}
            className={`flex min-h-11 min-w-0 items-center gap-2 rounded-t-md border-b-2 px-2 py-2 text-left text-sm font-semibold focus-visible:outline-2 sm:px-3 ${view === label ? 'border-emerald-300 bg-white/10 text-white' : 'border-transparent text-slate-200 hover:bg-white/10'}`}><Icon aria-hidden="true" className="size-4 shrink-0" />{label}</button>)}
        </nav>
      </div>
    </header>
    <div className="mx-auto max-w-7xl space-y-4 px-3 py-5 sm:px-7 sm:py-7">
      {notice && <p role={notice.error ? 'alert' : 'status'} className={`rounded-lg p-3 text-sm [overflow-wrap:anywhere] ${notice.error ? 'bg-amber-100 text-amber-950' : 'bg-emerald-100 text-emerald-950'}`}>{notice.text}</p>}
      {loadError && <div role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-950">{loadError} {loaded ? 'The previous complete list is still shown.' : 'No appointment data is available.'}</div>}
      {loading && <p role="status" className="text-sm text-slate-700">Loading appointment history…</p>}
      {loaded && focused && <section className={panelClass} aria-labelledby="focused-appointment">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <h2 id="focused-appointment" tabIndex={-1} className="text-xl font-bold [overflow-wrap:anywhere]">{focused.status === 'pending' ? 'Review Request' : 'Appointment Details'} · {focused.name}</h2>
          <button className={secondaryLink} type="button" onClick={() => {
            setFocusedId('');
            requestAnimationFrame(() => {
              if (focusReturn.current?.isConnected) focusReturn.current.focus();
              else document.querySelector<HTMLElement>('nav[aria-label="Administration"] [aria-current="page"]')?.focus();
            });
          }}>Back to {view}</button>
        </div>
        {receipt && receiptStatuses && <div role="status" className="mx-4 mb-3 space-y-1 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-950">
          <p className="font-bold">{receipt.before.status !== 'confirmed' ? 'Appointment confirmed.' : receipt.before.proposal?.correctedService ? 'Accepted service correction applied.' : 'Accepted reschedule applied.'}</p>
          {receipt.recovered && <p>The response was interrupted or unavailable. The saved appointment was recovered without repeating the confirmation.</p>}
          <p><strong>Applicant email:</strong> {receiptStatuses.email}</p>
          <p><strong>Google Calendar:</strong> {receiptStatuses.calendar}</p>
        </div>}
        <DisplayBoundary key={`${focused.bookingId}-${detailReload}`} fallback={<div className="space-y-3 border-t border-slate-200 p-4 text-sm">
          <p role="alert">The appointment details couldn’t be displayed. Saved status: <strong>{statusLabel(focused)}</strong>. Reload the saved record or return to the dashboard. Neither action repeats confirmation or sends email.</p>
          {detailError && <p role="alert" className="text-red-900">{detailError}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryLink} disabled={recoveringDetail} onClick={async () => {
              setRecoveringDetail(true); setDetailError('');
              try { replace(await readBooking(focused.bookingId)); setDetailReload(value => value + 1); jumpSection('summary'); }
              catch { setDetailError('The saved record couldn’t be reloaded. Check your connection and try again.'); }
              finally { setRecoveringDetail(false); }
            }}>{recoveringDetail ? 'Reloading…' : 'Reload Appointment Details'}</button>
            <button type="button" className={secondaryLink} onClick={() => { selectView('Needs Attention'); void refresh(); }}>Return to Dashboard</button>
          </div>
        </div>}>
          <AppointmentDetail render={() => detailView(focused)} />
        </DisplayBoundary>
      </section>}
      {!focused && view === 'Settings' && <AdminSettings request={request} bookings={bookings} bookingsReady={loaded && !loading && !loadError} />}
      {!focused && view === 'Availability' && <AvailabilityManager manager={availability} request={request} date={calendarDate} onDate={navigateCalendar} />}
      {loaded && view === 'Needs Attention' && <section hidden={!!focused} className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-2xl font-bold">Needs Attention</h2><p className="mt-1 text-sm text-slate-700">{taskTotal ? `${taskTotal} ${taskTotal === 1 ? 'record needs' : 'records need'} review. Select a task to open the relevant booking controls.` : 'No appointment exceptions need review.'}</p></div>
          <button className={primaryLink} disabled={loading} onClick={() => setManual({})}><Plus aria-hidden="true" className="size-4" /> Create Manual Request</button>
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.43fr)]">
          <div className={panelClass}><h3 className="border-b border-slate-200 px-4 py-3 font-bold">Action Queue</h3>
            <div className="space-y-1 border-b border-slate-200 p-3 sm:px-4">
              <h4 className="flex items-center gap-2 text-sm font-bold">Practical Test Scenarios <span className={`${tag} bg-emerald-100 text-emerald-950`}>{scenarioQueue.length}</span></h4>
              {!scenarioQueue.length && <p className="py-2 text-sm text-slate-700">No scenarios need attention.</p>}
              {scenarioQueue.slice(0, showAllScenarios ? undefined : 3).map(({ booking, task }) =>
                <QueueRecord key={booking.bookingId} booking={booking} onOpen={() => focusBooking(booking, 'scenario')}>
                  <ScenarioQueueDetails booking={booking} task={task} showTiming />
                </QueueRecord>)}
              {scenarioQueue.length > 3 && <button type="button" className={linkClass} aria-expanded={showAllScenarios} onClick={() => setShowAllScenarios(v => !v)}>{showAllScenarios ? 'Show Fewer Scenarios' : 'View All Scenarios'}</button>}
              <Disclosure title={`Review Upcoming Scenarios (${upcomingScenarioReview.length})`}>
                <p className="text-sm text-slate-700">Includes confirmed tests before their reminder window. Open an appointment and select Mark Sent Externally to record a scenario you already issued. This does not send an email.</p>
                {!upcomingScenarioReview.length && <p className="text-sm text-slate-700">No upcoming scenarios to reconcile.</p>}
                {upcomingScenarioReview.map(({ booking, task }) => <QueueRecord key={booking.bookingId} booking={booking} onOpen={() => focusBooking(booking, 'scenario')}>
                  <ScenarioQueueDetails booking={booking} task={task} />
                </QueueRecord>)}
              </Disclosure>
            </div>
            <div className="space-y-1 border-b border-slate-200 p-3 sm:px-4">
              <h4 className="flex items-center gap-2 text-sm font-bold">Appointments to Close Out <span className={`${tag} bg-blue-100 text-blue-950`}>{closeOut.length}</span></h4>
              {!closeOut.length && <p className="py-2 text-sm text-slate-700">No recently concluded appointments to complete.</p>}
              {closeOut.slice(0, showCloseOut ? undefined : 3).map(b => <QueueRecord key={b.bookingId} booking={b} onOpen={() => focusBooking(b)}>
                <span className="block text-slate-700">{dayLabel(b.selectedDate)} · Complete Appointment</span>
              </QueueRecord>)}
              {closeOut.length > 3 && <button className={linkClass} aria-expanded={showCloseOut} onClick={() => setShowCloseOut(v => !v)}>{showCloseOut ? 'Show Fewer' : 'View All to Close Out'}</button>}
            </div>
            {taskGroups.map(({ issue: [id, label, target], list }) => <div key={id} className="space-y-1 border-b border-slate-200 p-3 last:border-0 sm:px-4">
              <div className="flex flex-wrap items-center justify-between gap-x-2"><h4 className="flex items-center gap-2 text-sm font-bold">{label}<span className={`${tag} bg-amber-100 text-amber-950`}>{list.length}</span></h4>
                {list.length > 2 && <button className={linkClass} type="button" aria-expanded={!!expandedAttention[id]} aria-label={`${expandedAttention[id] ? 'Show Fewer' : 'View All'}: ${label}`} onClick={() => toggleAttention(id)}>{expandedAttention[id] ? 'Show Fewer' : 'View All'}</button>}
              </div>
              {id === AWAITING_RESCHEDULE && !list.length && <p className="py-2 text-sm text-slate-700">No appointments are awaiting reschedule.</p>}
              {list.slice(0, expandedAttention[id] ? undefined : 2).map(({ booking: b, flags }) => <QueueRecord key={b.bookingId} booking={b} onOpen={() => focusBooking(b, target)}>
                {id === AWAITING_RESCHEDULE && b.postponement && <span className="mt-1 block text-slate-700">Previous: {dayLabel(b.postponement.selectedDate)} · {b.postponement.selectedTime} ET<br />{postponementReasons[b.postponement.reason]} · Postponed {easternTimestamp(b.postponement.at)}</span>}
                {b.status === 'pending' && <span className="block font-medium text-emerald-900">{b.proposal?.status === 'accepted' && !b.proposal.applied ? 'Review and Confirm' : 'Review Request'}</span>}
                {flags.length > 1 && <span className="mt-1 flex flex-wrap gap-1.5">{flags.slice(1).map(([key, text]) => <span key={key} className={`${tag} bg-amber-100 text-amber-950`}>{text}</span>)}</span>}
              </QueueRecord>)}
            </div>)}
          </div>
          <aside className={`${panelClass} px-4 pb-3`}>
            <div className="border-b border-slate-200 py-3"><h3 className="font-bold">Awaiting Applicant Response <span className={`${tag} bg-slate-100 text-slate-900`}>{waitingList.length}</span></h3><p className="mt-1 text-sm text-slate-700">Outstanding proposals do not reserve a slot.</p></div>
            {!waitingList.length && <p className="py-3 text-sm">No outstanding proposals.</p>}
            <ul className="divide-y divide-slate-200">{waitingList.slice(0, expandedAttention['awaiting-applicant'] ? undefined : 3).map(b => <li key={b.bookingId} className="py-1">
              <button className="flex min-h-11 w-full items-center justify-between gap-2 rounded py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-emerald-800" onClick={() => focusBooking(b, 'location')}>
                <span className="min-w-0 [overflow-wrap:anywhere]"><strong className="block">{b.name}</strong><span className="text-slate-700">Expires {easternTimestamp(b.proposal!.expiresAt)}</span></span><ArrowRight aria-hidden="true" className="size-4 shrink-0 text-emerald-800" />
              </button>
            </li>)}</ul>
            {waitingList.length > 3 && <button className={linkClass} type="button" aria-expanded={!!expandedAttention['awaiting-applicant']} aria-label={`${expandedAttention['awaiting-applicant'] ? 'Show Fewer' : 'View All'}: Awaiting Applicant Response`} onClick={() => toggleAttention('awaiting-applicant')}>{expandedAttention['awaiting-applicant'] ? 'Show Fewer' : 'View All'}</button>}
          </aside>
        </div>
      </section>}
      {loaded && view === 'Appointments' && <section hidden={!!focused} className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-2xl font-bold">{view}</h2><p className="mt-1 text-sm text-slate-700">Times are Eastern. Pending requests do not hold a Calendar slot.</p></div>
          <div className="flex flex-wrap gap-2"><a className={secondaryLink} href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer">Google Calendar <ExternalLink aria-hidden="true" className="size-4" /></a>{effectiveView === 'List' && <button className={primaryLink} disabled={loading} onClick={() => setManual({})}><Plus aria-hidden="true" className="size-4" /> Manual Request</button>}</div>
        </div>
        <div role="group" aria-label="Appointment Display" className="flex flex-wrap gap-1.5">
          {calendarViews.filter(mode => !narrow || mode === 'Day' || mode === 'List').map(mode => <button type="button" key={mode}
            className={`min-h-11 rounded-lg border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${effectiveView === mode ? 'border-emerald-800 bg-emerald-100 text-emerald-950' : 'border-slate-300 bg-white text-slate-900'}`}
            aria-pressed={effectiveView === mode} onClick={() => selectCalendar(mode)}>{mode}</button>)}
        </div>
        {effectiveView !== 'List' ? <AdminCalendar mode={effectiveView} date={calendarDate} onDate={navigateCalendar}
          onDay={day => { navigateCalendar(day); selectCalendar('Day'); }} bookings={bookings} request={request} onCreate={setManual} manager={availability}
          onOpen={(b, trigger) => focusBooking(b, 'summary', trigger)} /> : <>
        <div className={`${panelClass} space-y-3 p-3 sm:p-4`}>
          <div className="flex flex-wrap gap-1.5" aria-label="Agenda Views">{[...agendaViews, ...(agenda === 'Attention Matches' ? ['Attention Matches' as const] : [])].map(mode => <button className={`min-h-11 rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${mode === agenda ? 'border-emerald-800 bg-emerald-100 text-emerald-950' : 'border-slate-300 bg-white text-slate-900'}`} aria-pressed={mode === agenda} key={mode} onClick={() => selectAgenda(mode)}>{mode}</button>)}</div>
          <Field label="Search Appointments"><span className="relative block"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-600" /><input className={`${fieldClass} pl-9`} type="search" placeholder="Name, email, FTN, aircraft, or service" value={filters.search} onChange={e => setFilter('search', e.target.value)} /></span></Field>
          <Disclosure title={`Filters${Object.values(filters).slice(1).filter(Boolean).length ? ' · Active' : ''}`}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Appointment Date From"><input className={fieldClass} type="date" value={filters.from} onChange={e => setFilter('from', e.target.value)} /></Field>
              <Field label="Appointment Date Through"><input className={fieldClass} type="date" value={filters.to} onChange={e => setFilter('to', e.target.value)} /></Field>
              <Select label="Scheduling Status" value={filters.status} onChange={v => setFilter('status', v)} options={options(statusLabel)} />
              <Select label="Certificate, Rating or Service" value={filters.service} onChange={v => setFilter('service', v)} options={options(b => displayServiceId(b.serviceType)).map(id => [id, serviceName(id)])} />
              <Select label="Appointment Type" value={filters.category} onChange={v => setFilter('category', v)} options={options(category)} />
              <Select label="Meeting Location" value={filters.location} onChange={v => setFilter('location', v)} options={options(locationFilter)} />
              <Select label="Format" value={filters.format} onChange={v => setFilter('format', v)} options={options(formatLabel)} />
              <Select label="Outcome" value={filters.outcome} onChange={v => setFilter('outcome', v)} options={Object.values(outcomes)} />
            <Select label="Attention Required" value={filters.issue} onChange={v => setFilter('issue', v)} options={[['any', 'Any Current Issue'], ['historical-calendar', 'Historical Calendar Issues'], ['awaiting-applicant', 'Awaiting Applicant Response'], ...issues.map(([id, label]) => [id, label] as const), ...issues.filter(([id]) => filters.issue === `queue:${id}`).map(([id, label]) => [`queue:${id}`, `${label} (Action Queue)`] as const)]} />
            </div>
          </Disclosure>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ExportControl list={filtered} scope={`${agenda}${Object.values(filters).some(Boolean) ? ', active filters' : ''}${filters.from || filters.to ? `, ${filters.from || 'any date'} through ${filters.to || 'any date'}` : ''}`} />
            {Object.values(filters).some(Boolean) && <button className={linkClass} onClick={() => { setFilters(blankFilters); setLimit(40); }}>Clear Filters</button>}
          </div>
        </div>
        {!filtered.length && <p role="status" className={`${panelClass} p-4 text-sm`}>No appointments match this view and filters.</p>}
        {[...groups].map(([day, records]) => <div key={day} className={panelClass}>
          <h3 className="flex items-center gap-2 rounded-t-xl bg-slate-100 px-4 py-2.5 text-sm font-bold"><CalendarDays aria-hidden="true" className="size-4 text-emerald-800" />{day ? dayLabel(day) : 'No Scheduled Date'}</h3>
          {records.map(b => { const flags = attention(b, now, conflicts); const location = locationName(b); const saved = savedMeetingLocation(b); return <article className="min-w-0 border-t border-slate-200" key={b.bookingId}>
            <button type="button" onClick={e => {
              const target = agenda !== 'Attention Matches' ? 'summary' :
                filters.issue === 'historical-calendar' ? 'calendar' : filters.issue === 'awaiting-applicant' ? 'location' : flags[0]?.[2] ?? 'summary';
              focusBooking(b, target, e.currentTarget);
            }} className="grid min-h-11 w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-3 py-3 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-800 sm:px-4">
              <span className="grid min-w-0 gap-2 text-sm sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
                <span className="min-w-0 [overflow-wrap:anywhere]"><strong className="block text-base">{b.name}</strong><span className="text-slate-700">{serviceName(b.serviceType)}</span>{b.status === 'pending' && !b.deletedAt && <span className="block font-semibold text-emerald-900">Review Request</span>}</span>
                <span className="min-w-0 [overflow-wrap:anywhere]"><strong className="block">{b.selectedTime ? `${b.selectedTime}${b.selectedTime.includes(' - ') ? ' ET' : ''}` : 'Time Not Recorded'}</strong><span className="text-slate-700">{location !== 'Unknown' ? `Approved/verified: ${location}` : saved ? `Recorded: ${saved}` : requestedLocation(b) ? `Requested: ${requestedLocation(b)}` : 'Location not recorded'} · {formatLabel(b)}</span></span>
                <span className="flex min-w-0 flex-wrap gap-1.5"><span className={`${tag} ${statusStyle[b.status] || 'bg-slate-100 text-slate-950'}`}>{statusLabel(b)}</span>{flags.filter(([id]) => id !== 'pending' && id !== AWAITING_RESCHEDULE).map(([id, label]) => <span key={id} className={`${tag} bg-amber-100 text-amber-950`}>{label}</span>)}
                  {waiting(b, now) && <span className={`${tag} bg-slate-100 text-slate-900`}>Awaiting Applicant</span>}</span>
              </span><ArrowRight aria-hidden="true" className="mt-1 size-5 text-emerald-800" />
            </button></article>; })}
        </div>)}
        {filtered.length > limit && <button className={secondaryLink} onClick={() => setLimit(n => n + 40)}>Show More Appointments</button>}
        </>}
      </section>}
      {loaded && !focused && view === 'Reports' && <AdminReports bookings={bookings} />}
    </div>
    {manual && <ManualBooking seed={manual} request={request} onClose={() => setManual(undefined)} onSave={b => {
      replace(b); setManual(undefined);
      if (view === 'Appointments') setCalendarDate(b.selectedDate);
      focusBooking(b);
      notify('Manual request saved as pending. No email or Calendar event was created.');
    }} />}
    {editor && <EditBooking {...editor} request={request} onClose={() => setEditor(undefined)} onLatest={replace} onSave={reply => {
      result(reply, reply.booking?.proposal?.correctedService && reply.booking.proposal.version !== editor.booking.proposal?.version
        ? 'Correction proposal recorded. The appointment is unchanged until the accepted terms are applied.'
        : editor.mode === 'reschedule' ? 'Appointment rescheduled.' : 'Booking saved.');
      setEditor(undefined);
    }} />}
    {confirmation && <ConfirmBooking booking={confirmation} now={now} request={request}
      readLatest={() => readBooking(confirmation.bookingId)}
      save={body => request(`/bookings/${confirmation.bookingId}`, 'PUT', { ...body, expectedVersion: confirmation.recordVersion }, 25000)}
      onClose={() => setConfirmation(undefined)} onLatest={replace}
      onSave={saved => {
        replace(saved.booking);
        setConfirmationReceipt({ ...saved, before: confirmation });
        setNotice(undefined); setConfirmation(undefined);
        setFocusedId(saved.booking.bookingId); setSection('summary');
        requestAnimationFrame(() => {
          const heading = document.getElementById('focused-appointment');
          heading?.focus(); heading?.scrollIntoView({ block: 'nearest' });
        });
        void refresh();
      }}
      onEdit={() => { setConfirmation(undefined); setEditor({ booking: focused ?? confirmation }); }}
      onReview={target => { setConfirmation(undefined); jumpSection(target); }}
      onCalendar={day => {
        setConfirmation(undefined); setCalendarDate(day); selectCalendar('Day'); selectView('Appointments');
        requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-label="Calendar navigation"] input[type="date"]')?.focus());
      }} />}
    {postpone && <Modal title="Postpone Appointment" onClose={() => setPostpone(undefined)} busy={busy} footer={
      <button type="submit" form="postpone-appointment" className={primaryLink} disabled={busy || !postpone.reason}>Postpone Appointment</button>}>
      <form id="postpone-appointment" className="space-y-3" onSubmit={e => {
        e.preventDefault();
        if (!postpone.reason) return;
        void act(async () => {
          const reply = await withBooking(postpone.booking)('/postpone', { reason: postpone.reason, notes: postpone.notes, sendEmail: postpone.sendEmail });
          result(reply, 'Appointment postponed. No replacement date was set.');
        });
      }}>
        <p>Postpone {postpone.booking.name}’s appointment on {dayLabel(postpone.booking.selectedDate)}. The record and history stay on file. No replacement date will be set. The previous slot is released only after Calendar removal is verified.</p>
        <Select label="Postponement Reason" value={postpone.reason} onChange={reason => setPostpone({ ...postpone, reason })} options={Object.entries(postponementReasons)} />
        <Field label="Comments (Optional)"><textarea className={fieldClass} maxLength={1200} rows={3} value={postpone.notes} onChange={e => setPostpone({ ...postpone, notes: e.target.value })} /></Field>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={postpone.sendEmail} onChange={e => setPostpone({ ...postpone, sendEmail: e.target.checked })} /> Email the applicant about the postponement</label>
        {postpone.sendEmail && <p className="text-sm text-slate-700">Comments will be included in the email.</p>}
        {dialogError && <p role="alert" className="text-red-900">{dialogError}</p>}
      </form>
    </Modal>}
    {decision && <Modal title={decision.title} onClose={() => setDecision(undefined)} busy={busy} footer={decision.email ? <>
      <button className={secondaryLink} disabled={busy} onClick={() => void act(() => decision.action(false))}>Save Without Sending</button>
      <button className={primaryLink} disabled={busy} onClick={() => void act(() => decision.action(true, explanation))}>Save and Send Notification</button>
    </> : <button className={decision.destructive ? 'min-h-11 rounded-lg bg-red-800 px-4 text-sm font-semibold text-white focus-visible:outline-2 disabled:opacity-60' : primaryLink} disabled={busy || (decision.destructive && typed !== 'DELETE')} onClick={() => void act(() => decision.action(false))}>{busy ? 'Working…' : decision.label}</button>}>
      <p>{decision.text}</p>{decision.email && <p>Choose whether to send the applicant an email. Back does not change the record.</p>}
      {decision.explanation && <Field label="Applicant-Facing Explanation (Optional)"><textarea className={fieldClass} maxLength={1200} rows={3} value={explanation} onChange={e => setExplanation(e.target.value)} placeholder="Include only what you want the applicant to read." /></Field>}
      {decision.destructive && <Field label="Type DELETE to Confirm"><input autoComplete="off" className={fieldClass} value={typed} onChange={e => setTyped(e.target.value)} /></Field>}
      {dialogError && <p role="alert" className="text-red-900">{dialogError}</p>}
    </Modal>}
    {outcome && <Modal title={outcome.complete ? 'Complete Appointment' : 'Correct Outcome Only'} onClose={() => setOutcome(undefined)} busy={busy} footer={<button className={primaryLink} disabled={busy || (outcome.complete && !choice)} onClick={() => void act(async () => {
      result(await withBooking(outcome.booking)('/outcome', { outcome: choice === 'no-outcome' ? '' : choice, ...(outcome.complete && { complete: true }) }),
        outcome.complete ? 'Appointment completed. No email or Calendar changes.' : 'Outcome saved without changing scheduling status.');
    })}>{outcome.complete ? 'Complete Appointment' : 'Save Outcome'}</button>}>
      <p>{outcome.complete ? `Close scheduling for ${outcome.booking.name} and record the verified outcome, if known. This does not send email or modify Calendar.` : `Correct the verified outcome for ${outcome.booking.name} without changing scheduling status or sending email.`}</p>
      <Select label="Outcome" value={choice} onChange={setChoice} placeholder={outcome.complete ? 'Choose an Outcome' : 'Not Recorded'} options={[
        ...Object.entries(outcomes).filter(([key]) => key && (usesAdministrativeLocation(outcome.booking.serviceType) ? key === 'administrative-completed' : key !== 'administrative-completed')),
        ...(outcome.complete ? [['no-outcome', 'Complete — Outcome Not Recorded'] as const] : []),
      ]} />
      {dialogError && <p role="alert" className="text-red-900">{dialogError}</p>}
    </Modal>}
    {original && <Modal title="Associate Original Test" onClose={() => setOriginal(undefined)} busy={busy} footer={<button className={primaryLink} disabled={busy} onClick={() => void act(async () => {
      result(await withBooking(original)('/original', { original: choice }), 'Original test association saved.');
    })}>Save Association</button>}>
      <p>Choose the original test for {original.name}, or indicate that it was recorded outside this website.</p>
      <Select label="Original Appointment" value={choice} onChange={setChoice} placeholder="Not Linked" options={[['external', 'Original Not Recorded in Website'], ...bookings.filter(b =>
        (['Initial Test', 'Added Category or Class'].includes(category(b)) || /^checkride(?:-|$)/.test(b.serviceType)) && ['confirmed', 'completed'].includes(b.status) && b.selectedDate <= (original.selectedDate || original.postponement?.selectedDate || '') &&
        (b.iacraFtn && original.iacraFtn ? b.iacraFtn.trim() === original.iacraFtn.trim() : !!b.email && b.email.toLowerCase() === original.email?.toLowerCase())
      ).sort((a, b) => compareAgenda(a, b, true)).map(b => [b.bookingId, `${appointmentDate(b.selectedDate)} · ${serviceName(b.serviceType)} · ${b.name}`] as const)]} />
      {dialogError && <p role="alert" className="text-red-900">{dialogError}</p>}
    </Modal>}
  </div>;
}

// Evaluate details inside the boundary so a display-only failure keeps the saved
// status and confirmation receipt visible.
function AppointmentDetail({ render }: { render: () => ReactNode }) { return render(); }
