// Pure-data checks using fictional fixtures only. No network or provider credentials.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const files = new Map();
function load(name) {
  const file = path.resolve(__dirname, '../src/app', name);
  if (files.has(file)) return files.get(file);
  const result = {};
  files.set(file, result);
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } });
  new Function('exports', 'require', outputText)(result, name => {
    if (!name.startsWith('.')) throw new Error(`Unexpected module ${name}`);
    return load(path.resolve(path.dirname(file), name.endsWith('.ts') ? name : `${name}.ts`));
  });
  return result;
}
const { attention, attentionGroups, blankFilters, calendarIssue, compareAgenda, csvCell, formatLabel, locationName, match,
  operationalCsv, outcomeLabel, recordedAmounts, scheduledHours, submissionDate, waiting } = load('admin-data.ts');
const future = '2026-12-22', now = Date.parse('2026-12-21T16:00:00Z');
const fixture = { bookingId: 'booking_fixture_example', name: 'Fictional Applicant', serviceType: 'pp-initial-asel', status: 'confirmed',
  email: 'fixture@example.test', iacraFtn: '09999999', phone: '555-0102', aircraftMakeModel: 'Cessna 172S', selectedDate: future,
  createdAt: '2026-12-01T02:00:00Z', selectedTime: '9:15 AM - 3:45 PM', appointmentMode: 'in-person',
  requestedAirport: 'Regional Airport, "Example"\nSecond line', examFee: '900.50', travelFeeCents: 12550, outcome: 'satisfactory' };
assert.equal(submissionDate(fixture), '2026-11-30');
assert.ok(compareAgenda(fixture, { ...fixture, selectedTime: '12:15 PM - 3:00 PM' }) < 0);
assert.ok(compareAgenda(fixture, { ...fixture, selectedTime: 'To be arranged' }) < 0);
assert.equal(scheduledHours(fixture), 6.5);
assert.equal(scheduledHours({ ...fixture, selectedTime: '9:00 PM - 3:00 PM' }), undefined);
assert.deepEqual(recordedAmounts(fixture), { service: 90050, travel: 12550, total: 102600 });
assert.deepEqual(recordedAmounts({ ...fixture, examFee: '', travelFeeCents: undefined }), { service: undefined, travel: undefined, total: undefined });
assert.equal(outcomeLabel({ ...fixture, outcome: undefined, status: 'completed' }), 'Not Recorded');
assert.equal(formatLabel({ ...fixture, appointmentMode: undefined }), 'Unknown');
assert.equal(locationName(fixture), 'Unknown');
const combined = { ...blankFilters, search: '09999999 cessna', status: 'confirmed', from: future, to: future,
  format: 'In Person', category: 'Initial Test', outcome: 'Satisfactory', location: fixture.requestedAirport, service: fixture.serviceType };
assert.ok(match(fixture, combined, now));
assert.ok(!match(fixture, { ...combined, from: '2026-12-23' }, now));
assert.ok(!match(fixture, { ...combined, outcome: 'Unsatisfactory' }, now));
assert.ok(!match(fixture, { ...combined, search: 'another@example.test' }, now));
const proposal = { version: 2, status: 'awaiting', expiresAt: '2026-12-21T17:00:00Z' };
const pending = { ...fixture, status: 'pending', proposal };
const codes = b => attention(b, now).map(([key]) => key);
assert.ok(waiting(pending, now));
assert.ok(!codes(pending).includes('pending'));
assert.ok(codes({ ...pending, proposal: { ...proposal, status: 'accepted' } }).includes('accepted'));
assert.ok(codes({ ...pending, proposal: { ...proposal, status: 'declined' } }).includes('declined'));
assert.ok(codes({ ...pending, proposal: { ...proposal, expiresAt: '2026-12-21T15:00:00Z' } }).includes('expired'));
assert.ok(codes({ ...fixture, calendarSync: { status: 'failed' }, appointmentMode: 'remote' }).includes('zoom-needed'));
assert.ok(codes({ ...fixture, appointmentMode: 'remote', zoomLink: 'https://example.test/fixture', revision: 2, zoomSentRevision: 1 }).includes('zoom-review'));
const old = { ...fixture, selectedDate: '2026-11-15', calendarSync: { status: 'failed' }, calendarEventId: 'fixture-event' };
for (const status of ['confirmed', 'completed', 'cancelled']) {
  const historic = { ...old, status };
  assert.deepEqual(codes(historic), []);
  assert.equal(locationName(historic), 'Unknown');
  assert.equal(calendarIssue(historic, now), 'historical');
  assert.ok(match(historic, { ...blankFilters, issue: 'historical-calendar' }, now));
}
const staleTrash = { ...old, deletedAt: '2026-12-20T12:00:00Z' };
const currentTrash = { ...staleTrash, selectedDate: future, status: 'cancelled' };
assert.equal(calendarIssue(staleTrash, now), 'historical');
assert.equal(calendarIssue(currentTrash, now), 'linked');
assert.equal(calendarIssue({ ...currentTrash, calendarEventId: undefined }, now), 'historical');
assert.deepEqual(codes(currentTrash), ['calendar-linked']);
const currentCancelled = { ...currentTrash, deletedAt: undefined, bookingId: 'booking_cancelled_fixture' };
assert.equal(attentionGroups([currentTrash, currentCancelled], now)[0].list.length, 2);
for (const b of [currentTrash, currentCancelled]) assert.ok(match(b, { ...blankFilters, issue: 'queue:calendar-linked' }, now));
assert.ok(codes(fixture).includes('location'));
const overdue = { ...old, bookingId: 'booking_overdue_fixture', status: 'pending', calendarSync: undefined, calendarEventId: undefined };
assert.deepEqual(codes(overdue), ['pending', 'overdue']);
assert.ok(!codes({ ...fixture, status: 'pending', communications: [{ type: 'receipt', status: 'not-sent', reason: 'Email was not requested.' }] }).includes('notification'));
const withMultiple = { ...fixture, calendarSync: { status: 'failed' } };
const grouped = attentionGroups([withMultiple, overdue], now);
assert.deepEqual(grouped.flatMap(g => g.list.map(row => row.booking.bookingId)).sort(), [withMultiple.bookingId, overdue.bookingId].sort());
assert.equal(grouped.find(g => g.issue[0] === 'pending').list[0].flags[1][0], 'overdue');
assert.ok(match(withMultiple, { ...blankFilters, issue: 'queue:calendar' }, now));
assert.ok(!match(withMultiple, { ...blankFilters, issue: 'queue:location' }, now));
assert.ok(match(withMultiple, { ...blankFilters, issue: 'location' }, now));
const csv = operationalCsv([fixture]);
assert.ok(csv.includes('"Regional Airport, ""Example""\nSecond line"'));
assert.ok(csv.includes('"900.50","125.50","1026.00","6.5"'));
for (const excluded of [fixture.name, fixture.email, fixture.phone, fixture.iacraFtn]) assert.ok(!csv.includes(excluded));
for (const injected of ['=1+1', '  +1', '\t@SUM(1)', '\r\nText', '\uFEFF=1', '＠SUM(1)']) assert.ok(csvCell(injected).startsWith('"\''));
assert.equal(csvCell('a, "b"'), '"a, ""b"""');
console.log('Dashboard regressions passed: Eastern dates and agenda order, combined filters, action signals, recorded fees/hours/outcomes, and safe CSV.');
