import { useState } from 'react';
import { category, compareAgenda, formatLabel, inRange, locationName, operationalCsv, outcomeLabel, recordedAmounts, scheduledHours, serviceName, statusLabel, submissionDate, type Booking } from '../admin-data';
import { money } from '../appointment-policy';
import { easternDate } from '../supabase/functions/server/scheduling';
import { Disclosure, Field, fieldClass, panelClass, Select } from './admin-controls';
import { secondaryLink } from './site-ui';

export function ExportControl({ list, scope }: { list: Booking[]; scope: string }) {
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
    <button type="button" disabled={!list.length} className={`${secondaryLink} disabled:opacity-50`} onClick={() => {
      const url = URL.createObjectURL(new Blob([operationalCsv(list)], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url; link.download = `appointment-operations-${easternDate()}.csv`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}>Download CSV</button>
    <span className="text-sm text-slate-700">{list.length} {list.length === 1 ? 'record' : 'records'} · {scope} · No contact information or FTNs</span>
  </div>;
}
const count = (list: Booking[], key: (b: Booking) => string) => {
  const bins = new Map<string, number>();
  for (const b of list) { const name = key(b); bins.set(name, (bins.get(name) ?? 0) + 1); }
  return [...bins].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};
function Breakdown({ title, rows }: { title: string; rows: readonly (readonly [string, number | string])[] }) {
  return <div className={`${panelClass} p-4`}><h3 className="font-semibold">{title}</h3>
    <dl className="mt-2 divide-y divide-slate-100 text-sm">{rows.map(([label, value]) => <div className="flex items-baseline justify-between gap-3 py-2" key={label}><dt className="min-w-0 [overflow-wrap:anywhere]">{label}</dt><dd className="shrink-0 font-semibold tabular-nums">{value}</dd></div>)}</dl>
    {!rows.length && <p className="mt-2 text-sm text-slate-600">No records in this range.</p>}
  </div>;
}
export function AdminReports({ bookings }: { bookings: Booking[] }) {
  const [period, setPeriod] = useState('month');
  const today = easternDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [year, setYear] = useState(today.slice(0, 4));
  const [start, setStart] = useState(`${today.slice(0, 7)}-01`);
  const [end, setEnd] = useState(today);
  const last = (value: string) => { const [y, m] = value.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
  const from = period === 'month' ? `${month}-01` : period === 'year' ? `${year}-01-01` : start;
  const to = period === 'month' ? month && last(month) : period === 'year' ? `${year}-12-31` : end;
  const valid = Boolean(from && to && from <= to && (period !== 'year' || /^\d{4}$/.test(year)));
  const appointments = valid ? bookings.filter(b => inRange(b.selectedDate, from, to)).sort((a, b) => compareAgenda(a, b)) : [];
  const requests = valid ? bookings.filter(b => inRange(submissionDate(b), from, to)) : [];
  const scheduled = appointments.filter(b => ['confirmed', 'completed'].includes(b.status));
  const tests = scheduled.filter(b => !['Administrative', 'Unknown Type'].includes(category(b)) || /^checkride/.test(b.serviceType));
  const sum = (list: Booking[], key: (b: Booking) => number | undefined) => list.reduce((total, b) => total + (key(b) ?? 0), 0);
  const amountRows = (list: Booking[]) => [
    ['Practical Test Fees (Excluding Follow-Ups)', money(sum(list.filter(b => ['Initial Test', 'Added Category or Class'].includes(category(b)) || /^checkride/.test(b.serviceType)), b => recordedAmounts(b).service))],
    ['Administrative Service Fees', money(sum(list.filter(b => category(b) === 'Administrative'), b => recordedAmounts(b).service))],
    ['Retest and Continuation Fees', money(sum(list.filter(b => ['Retest', 'Continuation'].includes(category(b))), b => recordedAmounts(b).service))],
    ['Unknown Service Type Fees', money(sum(list.filter(b => category(b) === 'Unknown Type' && !/^checkride/.test(b.serviceType)), b => recordedAmounts(b).service))],
    ['Recorded Travel Fees', money(sum(list, b => recordedAmounts(b).travel))],
    ['Known Scheduled Fee Components', money(sum(list, b => recordedAmounts(b).service) + sum(list, b => recordedAmounts(b).travel))],
    ['Records With Unresolved Fee Components', list.filter(b => recordedAmounts(b).total === undefined).length],
  ] as const;
  const hours = (n: number) => `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(n)} h`;
  const years = [...new Set([today.slice(0, 4), ...bookings.map(b => b.selectedDate?.slice(0, 4) ?? '').filter(y => /^\d{4}$/.test(y))])].sort().reverse();
  return <section className="space-y-5" aria-labelledby="reports-heading">
    <div><h2 id="reports-heading" className="text-2xl font-bold">Operational Reports</h2><p className="mt-1 text-sm text-slate-700">Appointment dates and submission dates use Eastern Time. Trash is excluded.</p></div>
    <div className={`${panelClass} grid gap-3 p-4 sm:grid-cols-3`}>
      <Select label="Period" value={period} onChange={setPeriod} placeholder={null} options={[['month', 'Monthly'], ['year', 'Annual'], ['custom', 'Custom Range']]} />
      {period === 'month' && <Field label="Month"><input type="month" className={fieldClass} value={month} onChange={e => setMonth(e.target.value)} /></Field>}
      {period === 'year' && <Select label="Year" value={year} onChange={setYear} placeholder={null} options={years} />}
      {period === 'custom' && <><Field label="From"><input type="date" className={fieldClass} value={start} onChange={e => setStart(e.target.value)} /></Field><Field label="Through"><input type="date" className={fieldClass} value={end} onChange={e => setEnd(e.target.value)} /></Field></>}
    </div>
    {valid ? <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Breakdown title="Appointment Activity" rows={[['Requests by Submission Date', requests.length], ['Manual Requests Within Submission Range', requests.filter(b => b.isManualBooking || b.manuallyCreated).length], ['All Records by Appointment Date', appointments.length], ...count(appointments, statusLabel)]} />
        <Breakdown title="Scheduled Fees" rows={amountRows(scheduled)} />
        <Breakdown title="Scheduled Hours" rows={[['Total Scheduled', hours(sum(scheduled, scheduledHours))], ['Practical Tests and Follow-Ups', hours(sum(tests, scheduledHours))], ['Administrative Services', hours(sum(scheduled.filter(b => category(b) === 'Administrative'), scheduledHours))], ['Unknown Service Type', hours(sum(scheduled.filter(b => !tests.includes(b) && category(b) !== 'Administrative'), scheduledHours))], ['Excluded: Unresolved Time', scheduled.filter(b => scheduledHours(b) === undefined).length]]} />
        <Breakdown title="Practical Test Outcomes" rows={['Satisfactory', 'Unsatisfactory', 'Discontinued', 'Not Recorded'].map(label => [label, tests.filter(b => outcomeLabel(b) === label).length])} />
      </div>
      <p className="text-sm text-slate-700">Scheduled fees and hours include confirmed and completed appointments only. They are not revenue, payments received, or actual hours worked. Unknown prices and times are not estimated.</p>
      <Disclosure title="Service, Format and Location Breakdown"><div className="grid gap-3 md:grid-cols-2">
        <Breakdown title="Certificate, Rating or Service" rows={count(appointments, b => serviceName(b.serviceType))} />
        <Breakdown title="Appointment Type" rows={count(appointments, category)} />
        <Breakdown title="Appointment Format" rows={count(appointments, formatLabel)} />
        <Breakdown title="Approved or Verified Locations" rows={count(appointments, locationName)} />
      </div></Disclosure>
      <Disclosure title="Fee Breakdown by Scheduling Status"><div className="grid gap-3 md:grid-cols-2">
        {['confirmed', 'completed'].map(status => <Breakdown key={status} title={status === 'confirmed' ? 'Confirmed' : 'Completed'} rows={amountRows(scheduled.filter(b => b.status === status))} />)}
        <Breakdown title="Excluded From Scheduled Totals" rows={[['Pending Requests', appointments.filter(b => b.status === 'pending').length], ['Outstanding or Accepted Unapplied Proposals', appointments.filter(b => b.proposal && !b.proposal.applied && ['awaiting', 'accepted'].includes(b.proposal.status)).length], ['Cancelled, Declined or Legacy Closed', appointments.filter(b => b.status === 'cancelled').length]]} />
      </div></Disclosure>
      <Disclosure title="Outcomes by Test Type and Follow-Up Links"><div className="grid gap-3 md:grid-cols-2">
        {['Initial Test', 'Added Category or Class', 'Retest', 'Continuation', 'Unknown Type'].map(type => <Breakdown key={type} title={type} rows={count(tests.filter(b => category(b) === type), outcomeLabel)} />)}
        <Breakdown title="Follow-Up Associations" rows={[['Linked to Original Record', appointments.filter(b => b.originalBookingId).length], ['Original Not in Website', appointments.filter(b => b.originalOutsideSystem).length], ['No Association Recorded', appointments.filter(b => ['Retest', 'Continuation'].includes(category(b)) && !b.originalBookingId && !b.originalOutsideSystem).length]]} />
      </div><p className="text-sm">Outcomes are examiner-entered. No historical pass rates are inferred.</p></Disclosure>
      <ExportControl list={appointments} scope={`${from} through ${to}, appointment dates (ET)`} />
    </> : <p role="status">Choose a valid reporting range.</p>}
  </section>;
}
