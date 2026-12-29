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
  operationalCsv, outcomeLabel, recordedAmounts, scheduledHours, submissionDate, waiting, recentCloseOut, category,
  confirmedConflicts, serviceName, savedMeetingLocation, confirmationIssues, confirmationTerms, scenarioQueueStatus } = load('admin-data.ts');
const { bookedRange, busyOnDay, calendarMatch, calendarPeriod, calendarLocation, moveDate, defaultCalendarFilters, shortService, startDraftTime, timelineLanes } = load('admin-calendar-data.ts');
const { displayTime, parseTimeEntry, quarterHours, suggestedRange, timeRangeLabel } = load('time-entry.ts');
for (const entry of ['1300', '13:00', '1:00 PM', '1pm', ' 1:00 pm ']) {
  assert.equal(parseTimeEntry(entry), '13:00');
  assert.equal(displayTime(parseTimeEntry(entry)), '1:00 PM');
}
assert.equal(parseTimeEntry('9:07 AM'), '09:07');
assert.equal(parseTimeEntry('947'), '09:47');
assert.equal(parseTimeEntry('12am'), '00:00');
assert.equal(parseTimeEntry('12pm'), '12:00');
assert.equal(displayTime('23:59'), '11:59 PM');
for (const invalid of ['24:00', '2360', '13 PM', '00am', '9:7', '9:60', '12345', 'noon', '']) assert.equal(parseTimeEntry(invalid), undefined);
assert.equal(quarterHours.length, 96);
assert.deepEqual(quarterHours.slice(0, 5), ['00:00', '00:15', '00:30', '00:45', '01:00']);
assert.equal(quarterHours.at(-1), '23:45');
assert.equal(suggestedRange('2027-01-12', '09:07', 6), '9:07 AM - 3:07 PM');
assert.equal(suggestedRange('2027-01-12', '09:07', 4), '9:07 AM - 1:07 PM');
assert.equal(suggestedRange('2027-01-12', '09:07', 1), '9:07 AM - 10:07 AM');
assert.equal(suggestedRange('2027-01-12', '09:07'), '', 'Follow-up duration is not guessed.');
assert.equal(suggestedRange('2027-01-12', '21:00', 4), '', 'Do not wrap onto another appointment date.');
assert.equal(suggestedRange('2027-03-14', '01:30', 1), '', 'Do not suggest a nonexistent DST time.');
assert.equal(suggestedRange('2027-11-07', '01:30', 1), '', 'Do not suggest an ambiguous DST time.');
assert.equal(timeRangeLabel('09:07', '11:22'), '9:07 AM - 11:22 AM');
const future = '2026-12-22', now = Date.parse('2026-12-21T16:00:00Z');
const fixture = { bookingId: 'booking_fixture_example', name: 'Fictional Applicant', serviceType: 'pp-initial-asel', status: 'confirmed',
  email: 'fixture@example.test', iacraFtn: '09999999', phone: '555-0102', aircraftMakeModel: 'Cessna 172S', selectedDate: future,
  createdAt: '2026-12-01T02:00:00Z', selectedTime: '9:15 AM - 3:45 PM', appointmentMode: 'in-person',
  requestedAirport: 'Regional Airport, "Example"\nSecond line', examFee: '900.50', travelFeeCents: 12550, outcome: 'satisfactory' };
const { confirmationApplied, confirmationStatuses, readConfirmationBooking } = load('admin-confirmation.ts');
const beforeConfirmation = { ...fixture, status: 'pending', recordVersion: 'before', revision: 0 };
const afterConfirmation = { ...fixture, recordVersion: 'after', revision: 1, calendarSync: { status: 'synced' },
  communications: [{ id: `${fixture.bookingId}/confirmation/1`, status: 'accepted' }] };
const notify = { sendEmail: true };
assert.equal(readConfirmationBooking({ success: true, booking: afterConfirmation }, fixture.bookingId), afterConfirmation);
assert.throws(() => readConfirmationBooking({ success: true }, fixture.bookingId));
assert.throws(() => readConfirmationBooking({ success: true, booking: afterConfirmation }, 'booking_wrong'));
assert.equal(confirmationApplied(beforeConfirmation, beforeConfirmation, notify), false);
assert.equal(confirmationApplied(beforeConfirmation, afterConfirmation, notify), true);
assert.equal(confirmationApplied(beforeConfirmation, afterConfirmation, { ...notify, terms: { date: future, time: '10:00 AM - 4:00 PM' } }), false);
assert.deepEqual(confirmationStatuses(beforeConfirmation, afterConfirmation, notify, true),
  { email: 'Accepted by the email provider.', calendar: 'Synchronized.' });
assert.equal(confirmationStatuses(beforeConfirmation, afterConfirmation, { sendEmail: false }, false).email, 'Not requested.');
const emailFailed = { ...afterConfirmation, communications: [{ ...afterConfirmation.communications[0], status: 'fallback' }] };
assert.match(confirmationStatuses(beforeConfirmation, emailFailed, notify, false).email, /^Not sent/);
const calendarFailed = { ...afterConfirmation, calendarSync: { status: 'failed' } };
assert.match(confirmationStatuses(beforeConfirmation, calendarFailed, notify, false).calendar, /^Synchronization failed/);
const waitingForProviders = { ...afterConfirmation, communications: [{ id: `${fixture.bookingId}/confirmation/0`, status: 'accepted' }],
  calendarSync: { status: 'failed', reason: 'Calendar change has not been verified. Retry synchronization.' } };
assert.match(confirmationStatuses(beforeConfirmation, waitingForProviders, notify, true).email, /^Not verified/);
assert.match(confirmationStatuses(beforeConfirmation, waitingForProviders, notify, true).calendar, /not verified/);
const correction = { ...afterConfirmation, proposal: { version: 3, status: 'accepted', correctedService: 'Instrument Airplane' } };
const corrected = { ...correction, recordVersion: 'corrected', serviceType: 'ir-airplane', proposal: { ...correction.proposal, applied: true } };
assert.equal(confirmationApplied(correction, { ...corrected, proposal: { ...corrected.proposal, applied: false } }, { ...notify, proposalVersion: 3 }), false);
assert.equal(confirmationApplied(correction, corrected, { ...notify, proposalVersion: 2 }), false);
assert.equal(confirmationApplied(correction, corrected, { ...notify, proposalVersion: 3 }), true);
const { scenarioTask, scenarioBasis, initialScenarios } = load('../../supabase/functions/server/scenario-policy.ts');
const scenarioFixture = { ...fixture, selectedDate: '2027-01-12' };
const dueNow = Date.parse('2027-01-02T16:00:00Z');
const taskFor = booking => scenarioTask(booking, dueNow);
assert.equal(scenarioQueueStatus(scenarioFixture, taskFor(scenarioFixture)), 'Not Started');
const draftBooking = { ...scenarioFixture, scenario: { draft: initialScenarios['private-pilot'], basis: scenarioBasis(scenarioFixture) } };
assert.equal(scenarioQueueStatus(draftBooking, taskFor(draftBooking)), 'Draft Saved');
assert.equal(taskFor(draftBooking).timing, 'Due Today');
assert.equal(taskFor(draftBooking).notify, true, 'A draft does not suppress the deadline reminder.');
const unverifiedScenario = { type: 'scenario', status: 'unverified', scenario: { basis: scenarioBasis(draftBooking) } };
const unverifiedBooking = { ...draftBooking, communications: [unverifiedScenario] };
assert.equal(scenarioQueueStatus(unverifiedBooking, taskFor(unverifiedBooking)), 'Draft Saved');
for (const status of ['accepted', 'external']) {
  const issued = { ...draftBooking, communications: [{ ...unverifiedScenario, status }] };
  assert.equal(scenarioQueueStatus(issued, taskFor(issued)), 'Sent');
  assert.equal(taskFor(issued).visible, false);
  const revised = { ...issued, selectedDate: '2027-01-14' };
  assert.equal(scenarioQueueStatus(revised, taskFor(revised)), 'Review Required');
  assert.equal(taskFor(revised).notify, true);
}
const revisedDraft = { ...draftBooking, selectedDate: '2027-01-14' };
assert.equal(scenarioQueueStatus(revisedDraft, taskFor(revisedDraft)), 'Review Required');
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
const concluded = { ...fixture, selectedDate: '2026-12-20' };
assert.equal(recentCloseOut(concluded, now), true);
for (const record of [old, fixture, { ...concluded, status: 'completed' }, { ...concluded, status: 'pending' }, { ...concluded, selectedTime: 'Unknown' }]) {
  assert.equal(recentCloseOut(record, now), false);
}
const imported = Object.freeze({ ...fixture, serviceType: 'checkride-ppasel', location: 'Example Airport', calendarEventId: 'existing-event' });
assert.deepEqual(codes(imported), []);
assert.equal(savedMeetingLocation(imported), 'Example Airport');
assert.equal(locationName(imported), 'Unknown', 'Recorded text is not automatically verified');
assert.equal(calendarLocation(imported), 'Example Airport');
assert.equal(serviceName(imported.serviceType), serviceName(fixture.serviceType));
assert.equal(serviceName('checkride-unmapped'), 'checkride-unmapped');
assert.equal(category(imported), 'Initial Test');
assert.ok(match(imported, { ...blankFilters, service: fixture.serviceType, location: 'Example Airport' }, now));
assert.equal(calendarIssue(imported, now), undefined);
assert.equal(imported.calendarEventId, 'existing-event');
assert.equal(imported.serviceType, 'checkride-ppasel');
assert.ok(codes({ ...imported, status: 'pending' }).includes('pending'));
for (const location of ['', 'TBD', 'Zoom']) assert.ok(codes({ ...imported, location }).includes('location'));
assert.ok(codes({ ...imported, requestedLocationChoice: 'alternate' }).includes('location'));
assert.ok(codes({ ...imported, calendarSync: { status: 'failed' } }).includes('calendar'));
for (const change of [{ selectedDate: '' }, { selectedTime: 'Unknown' }, { serviceType: '' }]) {
  assert.ok(codes({ ...imported, ...change }).includes('missing-details'));
}
const savedZoom = { ...imported, serviceType: 'military', appointmentMode: 'remote', location: 'Remote Technology — Zoom', zoomLink: 'https://example.test/meeting' };
assert.ok(!codes(savedZoom).includes('zoom-review'));
assert.ok(codes({ ...savedZoom, zoomLink: undefined }).includes('zoom-needed'));
const overlapping = { ...imported, bookingId: 'booking_overlap', selectedTime: '3:00 PM - 5:00 PM' };
const adjacent = { ...imported, bookingId: 'booking_adjacent', selectedTime: '5:00 PM - 6:00 PM' };
const overlappingPending = { ...overlapping, bookingId: 'booking_pending', status: 'pending' };
const conflicts = confirmedConflicts([imported, overlapping, adjacent, overlappingPending, old], now);
assert.deepEqual([...conflicts].sort(), [imported.bookingId, overlapping.bookingId].sort());
assert.ok(match(imported, { ...blankFilters, issue: 'queue:conflict' }, now, conflicts));
assert.equal(attentionGroups([imported, overlapping, adjacent], now)[0].list.length, 2);
for (const status of ['confirmed', 'completed', 'cancelled']) {
  const historic = { ...old, status };
  assert.deepEqual(codes(historic), []);
  assert.equal(locationName(historic), 'Unknown');
  assert.equal(calendarIssue(historic, now), 'historical');
  assert.ok(match(historic, { ...blankFilters, issue: 'historical-calendar' }, now));
}
const historicalImport = { ...imported, status: 'completed', selectedDate: old.selectedDate, calendarSync: old.calendarSync };
assert.deepEqual(attentionGroups([historicalImport], now), []);
assert.ok(match(historicalImport, { ...blankFilters, status: 'Completed', from: old.selectedDate, to: old.selectedDate }, now));
const historicalCsv = operationalCsv([historicalImport]);
assert.match(historicalCsv, /"Satisfactory","Unknown",[\s\S]*"900\.50","125\.50","1026\.00","6\.5"/);
assert.ok(!historicalCsv.includes('Example Airport'), 'Unverified location text remains in details, not the verified export column.');
const staleTrash = { ...old, deletedAt: '2026-12-20T12:00:00Z' };
const currentTrash = { ...staleTrash, selectedDate: future, status: 'cancelled' };
assert.equal(calendarIssue(staleTrash, now), 'historical');
assert.equal(calendarIssue(currentTrash, now), 'linked');
assert.equal(calendarIssue({ ...currentTrash, calendarEventId: undefined }, now), 'historical');
assert.deepEqual(codes(currentTrash), ['calendar-linked']);
const currentCancelled = { ...currentTrash, deletedAt: undefined, bookingId: 'booking_cancelled_fixture' };
assert.equal(attentionGroups([currentTrash, currentCancelled], now)[0].list.length, 2);
const postponed = { ...fixture, status: 'awaiting-reschedule', selectedDate: '', selectedTime: '', outcome: undefined,
  postponement: { selectedDate: fixture.selectedDate, selectedTime: fixture.selectedTime, reason: 'weather', at: '2026-12-21T15:00:00Z', revision: 2 } };
const postponedHold = { ...postponed, calendarEventId: 'fixture-postponed', calendarSync: { status: 'failed' } };
const westerly = Object.freeze({ ...fixture, status: 'pending', requestedLocationChoice: 'wst', travelFeeCents: undefined });
const checkConfirmation = (b, date = b.selectedDate, time = b.selectedTime, fee = b.examFee) => confirmationIssues(b, date, time, fee, now);
assert.deepEqual(checkConfirmation(westerly), []);
assert.equal(confirmationTerms(westerly).travelFee, 0);
assert.equal(westerly.location, undefined, 'Previewing the default location does not update the record.');
assert.equal(checkConfirmation(westerly, '', '', '').length, 2);
assert.match(checkConfirmation({ ...westerly, selectedDate: '2026-12-20' })[0], /future/);
assert.match(checkConfirmation({ ...westerly, requestedLocationChoice: undefined })[0], /location/);
assert.match(checkConfirmation(pending)[0], /has not accepted/);
const accepted = Object.freeze({ ...pending, proposal: Object.freeze({
  ...proposal, status: 'accepted', approvedLocation: { kind: 'other', airport: 'Fictional Regional', address: '123 Example Road' },
  selectedDate: future, selectedTime: fixture.selectedTime, examFee: '500', travelFeeCents: 12550,
}) });
assert.equal(confirmationTerms(accepted).location, 'Fictional Regional, 123 Example Road');
assert.equal(confirmationTerms(accepted).proposal.version, 2);
assert.deepEqual(checkConfirmation(accepted, accepted.proposal.selectedDate, accepted.proposal.selectedTime, accepted.proposal.examFee), []);
assert.match(checkConfirmation({ ...westerly, serviceType: 'military', appointmentMode: 'remote' }).at(-1), /IACRA/);
assert.ok(checkConfirmation(postponedHold).some(issue => /Calendar event/.test(issue)));
assert.equal(category({ ...fixture, serviceType: 'retest-flight-only' }), 'Retest');
assert.equal(category({ ...fixture, serviceType: 'continuation' }), 'Continuation');
assert.equal(category({ ...fixture, serviceType: 'checkride-unmapped', notes: 'Retest', examFee: '0' }), 'Unknown Type');
assert.deepEqual(codes(postponed), ['awaiting-reschedule']);
assert.deepEqual(codes(postponedHold), ['awaiting-reschedule', 'calendar']);
assert.equal(attentionGroups([postponedHold], now)[0].list.length, 1);
assert.ok(match(postponed, { ...blankFilters, status: 'Awaiting Reschedule' }, now));
assert.ok(!match(postponed, { ...blankFilters, status: 'Pending Request' }, now));
assert.equal(calendarMatch(postponed, defaultCalendarFilters), false);
assert.equal(recentCloseOut(postponed, now), false);
assert.ok(!codes({ ...postponed, status: 'cancelled' }).includes('awaiting-reschedule'));
for (const b of [currentTrash, currentCancelled]) assert.ok(match(b, { ...blankFilters, issue: 'queue:calendar-linked' }, now));
assert.ok(codes(fixture).includes('location'));
const overdue = { ...old, bookingId: 'booking_overdue_fixture', status: 'pending', calendarSync: undefined, calendarEventId: undefined };
assert.deepEqual(codes(overdue), ['pending', 'overdue']);
assert.ok(!codes({ ...fixture, status: 'pending', communications: [{ type: 'receipt', status: 'not-sent', reason: 'Email was not requested.' }] }).includes('notification'));
const skippedLocationUpdate = { ...fixture, revision: 10, latestNotificationType: 'reschedule', latestNotificationRevision: 9,
  communications: [{ id: `${fixture.bookingId}/reschedule/9`, type: 'reschedule', status: 'not-sent', reason: 'Email was not requested.' }] };
assert.ok(!codes(skippedLocationUpdate).includes('notification'), 'A later non-notifying edit does not turn an intentional skip into a missing send.');
assert.ok(codes({ ...skippedLocationUpdate, communications: [] }).includes('notification'), 'A genuinely missing attempt still requires review.');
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
assert.equal(calendarPeriod('2027-03-14', 'Week').start, '2027-03-08');
assert.equal(calendarPeriod('2027-08-31', 'Month').days.length, 42);
assert.equal(moveDate('2027-01-31', 'Month', 1), '2027-02-01');
assert.equal(startDraftTime('13:30'), '1:30 PM - ');
assert.equal(shortService(fixture), 'Private ASEL');
assert.equal(bookedRange({ ...fixture, selectedDate: '2027-03-14', selectedTime: '2:30 AM - 4:00 AM' }), undefined);
const spring = bookedRange({ ...fixture, selectedDate: '2027-03-14', selectedTime: '9:00 AM - 3:00 PM' });
const fall = bookedRange({ ...fixture, selectedDate: '2027-11-07', selectedTime: '9:00 AM - 3:00 PM' });
assert.equal(spring.start, '2027-03-14T13:00:00.000Z');
assert.equal(fall.start, '2027-11-07T14:00:00.000Z');
const repeated = busyOnDay({ start: '2027-11-07T05:15:00Z', end: '2027-11-07T06:15:00Z' }, '2027-11-07');
assert.equal(repeated.from, 75);
assert.equal(repeated.end - repeated.start, 3600000);
assert.equal(busyOnDay({ start: '2027-03-14T05:00:00Z', end: '2027-03-15T04:00:00Z' }, '2027-03-14').allDay, true);
assert.equal(timelineLanes([{ from: 0, to: 60 }, { from: 30, to: 90 }, { from: 100, to: 120 }], 44).map(i => i.count).join(), '2,2,1');
assert.equal(calendarMatch({ ...fixture, status: 'cancelled' }, defaultCalendarFilters), false);
assert.equal(calendarMatch({ ...fixture, status: 'completed' }, { ...defaultCalendarFilters, closed: true }), true);
assert.equal(calendarMatch({ ...fixture, status: 'pending' }, { ...defaultCalendarFilters, pending: false }), false);
assert.equal(calendarMatch({ ...fixture, serviceType: 'continuation' }, { ...defaultCalendarFilters, follow: false }), false);
assert.equal(calendarMatch({ ...fixture, serviceType: 'military', appointmentMode: 'remote' }, { ...defaultCalendarFilters, remote: false }), false);
assert.equal(calendarLocation({ ...fixture, approvedLocation: { airport: 'Fictional Regional' } }), 'Fictional Regional');
assert.equal(calendarLocation({ ...fixture, appointmentMode: 'remote' }), 'Remote Technology · Zoom');
console.log('Calendar regressions passed: date navigation, Eastern and DST ranges, overlap layout, display filters, locations, and request defaults.');
console.log('Dashboard regressions passed: Eastern dates and agenda order, combined filters, action signals, recorded fees/hours/outcomes, and safe CSV.');
