// Runs against an in-memory DB and a fake Google Calendar. Never calls a live service.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto, randomUUID } = require('node:crypto');
const ts = require('typescript');
const root = 'supabase/functions/server/';

const records = new Map();
const sent = [];
let mailAttempts = 0;
const calendarWrites = [];
const linkedEvents = new Map();
let calendarEvents = [];
let calendarAvailable = true;
let failCalendarWrite = false;
let rejectSender = false;
let uncertainSend = false;
let incompleteAcceptance = false;
let rejectApplicant = false;
let leaseErrorCode = '';
let handler;
let testNow;
class FixtureDate extends Date {
  constructor(...args) { super(...(args.length ? args : [FixtureDate.now()])); }
  static now() { return testNow ?? Date.now(); }
}
const leases = new Map();
const env = { SUPABASE_URL: 'https://db.example.test', SUPABASE_SERVICE_ROLE_KEY: 'fixture', SUPABASE_ANON_KEY: 'anon', DPE_ADMIN_EMAILS: 'admin@example.test', GOOGLE_CALENDAR_ID: 'fixture', GOOGLE_SERVICE_ACCOUNT_EMAIL: 'fixture', GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: 'fixture', RESEND_API_KEY: 'fixture' };
const digestToken = 'a'.repeat(64);
const store = {
  get: async key => structuredClone(records.get(key)),
  set: async (key, value) => records.set(key, structuredClone(value)),
  del: async key => records.delete(key),
  getByPrefix: async prefix => [...records.entries()].filter(([key]) => key.startsWith(prefix)).map(([, value]) => structuredClone(value)),
};
const jsonValue = (data, path) => path.split(/->>?/).slice(1).reduce((value, key) => value?.[key], data);
const mockFetch = async (input, options) => {
  const url = new URL(input);
  if (url.hostname === 'api.resend.com') {
    mailAttempts++;
    const envelope = JSON.parse(options.body);
    if (uncertainSend && envelope.to.includes('uncertain@example.test')) throw new Error('Synthetic provider timeout');
    if (incompleteAcceptance && envelope.to.includes('uncertain@example.test')) return Response.json({});
    if (rejectApplicant && envelope.to.includes('failed@example.test')) return Response.json({ message: 'Fake raw provider data' }, { status: 422 });
    if (rejectSender && envelope.from.includes('@dperyan.com')) return Response.json({ message: 'Domain not verified' }, { status: 403 });
    sent.push(envelope);
    return Response.json({ id: 'synthetic-email' });
  }
  if (url.hostname !== 'www.googleapis.com') throw new Error('Unexpected request to ' + url.hostname);
  if (!calendarAvailable) return Response.json({}, { status: 503 });
  const method = options.method ?? 'GET';
  if (method !== 'GET') {
    const body = options.body ? JSON.parse(options.body) : undefined;
    const id = method === 'POST' ? body.id : url.pathname.split('/').at(-1);
    if (failCalendarWrite) return Response.json({}, { status: 503 });
    if (method === 'PATCH' && !linkedEvents.has(id)) return Response.json({}, { status: 404 });
    calendarWrites.push({ method, id, body, sendUpdates: url.searchParams.get('sendUpdates'), ifMatch: options.headers?.['If-Match'] });
    if (method === 'DELETE') {
      linkedEvents.delete(id);
      return new Response(null, { status: 204 });
    }
    linkedEvents.set(id, method === 'PATCH' ? { ...linkedEvents.get(id), ...body } : body);
    return Response.json({ id });
  }
  if (url.searchParams.get('fields') === 'id') return Response.json({ id: 'fixture-calendar' });
  const eventPath = /\/events\/([^/]+)$/.exec(url.pathname);
  if (eventPath) {
    const event = linkedEvents.get(decodeURIComponent(eventPath[1]));
    return event ? Response.json(event) : Response.json({}, { status: 404 });
  }
  if (url.searchParams.get('pageToken')) return Response.json({ items: [
    ...calendarEvents, ...[...linkedEvents].map(([id, event]) => {
      const normalize = (entry) => {
        assert.equal(entry.timeZone, 'America/New_York');
        const [day, time] = entry.dateTime.split('T');
        if (entry.dateTime.endsWith('Z')) return entry;
        const [hour, minute] = time.split(':').map(Number);
        return { dateTime: new Date(easternTime(day, hour * 60 + minute)).toISOString() };
      };
      return { ...event, id, start: normalize(event.start), end: normalize(event.end) };
    }),
  ] });
  return Response.json({ items: [{ status: 'cancelled' }, { transparency: 'transparent' }], nextPageToken: 'second-page' });
};
const mockUsers = { admin: { email: 'admin@example.test' }, roleAdmin: { email: 'role@example.test', app_metadata: { role: 'admin' } }, ordinary: { email: 'ordinary@example.test', user_metadata: { role: 'admin' } } };
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  cache.set(file, exports);
  const code = ts.transpileModule(fs.readFileSync(root + file, 'utf8'), {
    fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, {
    exports, URL, URLSearchParams, TextEncoder, AbortSignal, Date: FixtureDate, crypto: webcrypto, fetch: mockFetch,
    Deno: { env: { get: key => env[key] }, serve: fetch => { handler = fetch; } },
    console: { log() {}, warn() {}, error() {} },
    require: name => {
      if (name === './kv_store.tsx') return store;
      if (name === './google-auth.tsx') return { getGoogleAccessToken: async () => 'mock-token' };
      if (name === 'npm:@supabase/supabase-js@2') return { createClient: () => ({
        from: () => {
          let prefix = '', after = '';
          const filters = [];
          return { select() { return this; }, like(_key, pattern) { prefix = pattern.replaceAll('\\_', '_').slice(0, -1); return this; },
            gt(_key, cursor) { after = cursor; return this; }, order() { return this; },
            eq(key, value) { filters.push(b => jsonValue(b, key) === value); return this; },
            gte(key, value) { filters.push(b => jsonValue(b, key) >= value); return this; },
            lte(key, value) { filters.push(b => jsonValue(b, key) <= value); return this; },
            async limit(n) { return { data: [...records.keys()].filter(key => key.startsWith(prefix) && key > after && filters.every(f => f(records.get(key)))).sort().slice(0, n).map(key => ({ key, value: structuredClone(records.get(key)) })) }; } };
        },
        rpc: async (name, { p_booking, p_owner, p_release, p_to_trash, p_value }) => {
          if (name === 'dpe_move_booking') {
            const source = p_to_trash ? p_booking : `deleted_${p_booking}`;
            const destination = p_to_trash ? `deleted_${p_booking}` : p_booking;
            if (!records.has(source) || records.has(destination)) return { error: new Error('Conflict') };
            records.delete(source);
            records.set(destination, structuredClone(p_value));
            return { data: null };
          }
          assert.equal(name, 'dpe_booking_lease');
          if (p_release) return { data: leases.get(p_booking) === p_owner && leases.delete(p_booking) };
          if (leaseErrorCode) return { error: { code: leaseErrorCode, message: 'Internal fixture diagnostic' } };
          if (leases.has(p_booking)) return { data: false };
          leases.set(p_booking, p_owner);
          return { data: true };
        },
        auth: {
          getUser: async token => ({ data: { user: mockUsers[token] } }),
          signInWithPassword: async ({ email }) => ({ data: { user: Object.values(mockUsers).find(user => user.email === email), session: { access_token: 'fixture-token' } } }),
        },
      }) };
      return name.startsWith('./') ? load(name.slice(2)) : require(name.replace(/^npm:/, ''));
    },
  });
  return exports;
}

const { appointmentOptions, availableSlots, bookingDays, bookingRange, easternDate, easternTime, hasOpenTime, overlaps, getService, SERVICE_GROUPS } = load('scheduling.ts');
const { addCivilDays, dayPolicy, defaultPolicy, publicDay, publicDateInWindow, publishedDays, uniqueEasternTime, validatePolicy, weekday } = load('availability-policy.ts');
const { applicantResource } = load('applicant-resources.ts');
const { ADMIN_OFFICE, easternDateTimeInput, easternTimestamp, parseEasternDeadline, PROPOSAL_VALIDITY_MS } = load('appointment-policy.ts');
assert.equal(parseEasternDeadline('2027-01-05T10:30'), Date.parse('2027-01-05T15:30Z'));
assert.equal(parseEasternDeadline('2027-07-05T10:30'), Date.parse('2027-07-05T14:30Z'));
assert.ok(Number.isNaN(parseEasternDeadline('2027-03-14T02:30')));
assert.ok(Number.isNaN(parseEasternDeadline('2027-11-07T01:30')));
assert.equal(easternDate(new Date('2026-08-04T03:30:00Z')), '2026-08-03');
assert.equal(bookingRange('2026-07-06', '9:00 AM - 3:00 PM').start, '2026-07-06T13:00:00.000Z');
assert.equal(bookingRange('2026-12-07', '9:00 AM - 3:00 PM').start, '2026-12-07T14:00:00.000Z');
const fixedNow = new Date('2026-07-05T16:00:00Z');
const serialize = value => JSON.parse(JSON.stringify(value));
for (const duration of [undefined, 1, 4, 6]) {
  const expected = bookingDays(fixedNow, 15).map(day => {
    const slots = duration === undefined ? [] : availableSlots(day, duration, [], fixedNow).map(({ label }) => ({ label }));
    return { day, slots, hasAvailability: duration === undefined ? hasOpenTime(day, [], fixedNow) : slots.length > 0 };
  });
  assert.deepEqual(serialize(publishedDays(defaultPolicy(), duration, [], fixedNow, 15)), serialize(expected));
}
assert.equal(publicDateInWindow('2026-07-09', fixedNow, 7), false);
assert.equal(publicDateInWindow('2026-07-10', fixedNow, 7), true);
assert.equal(publicDateInWindow('2026-07-12', fixedNow, 7), true);
assert.equal(publicDateInWindow('2026-07-13', fixedNow, 7), false);
const dateRule = (id, kind, from, to = from, start = '', end = '') => ({ id, kind, from, to, start, end, description: 'Fictional Private Availability Note' });
const dst = { ...defaultPolicy(), rules: [
  dateRule('spring', 'vacation', '2027-03-13', '2027-03-15'),
  dateRule('fall', 'block', '2027-11-07'),
  dateRule('spring-open', 'open', '2027-03-14'),
] };
assert.equal(publicDay(dst, '2027-03-14', 1, [], fixedNow).hasAvailability, false, 'Vacations take priority over an opening.');
assert.equal(dayPolicy(dst, '2027-03-15').blocks.length, 1, 'The last vacation date is included.');
assert.equal(dayPolicy(dst, '2027-03-16').blocks.length, 0);
for (const [day, hours] of [['2027-03-14', 23], ['2027-11-07', 25]]) {
  const [block] = dayPolicy(dst, day).blocks;
  assert.equal(Date.parse(block.end) - Date.parse(block.start), hours * 3600000);
}
assert.ok(Number.isNaN(uniqueEasternTime('2027-03-14', '02:30')));
assert.ok(Number.isNaN(uniqueEasternTime('2027-11-07', '01:30')));
assert.equal(bookingRange('2027-11-07', '1:30 AM - 3:00 AM'), undefined);
assert.throws(() => validatePolicy({ ...dst, rules: [dateRule('gap', 'partial', '2027-03-14', '2027-03-14', '02:30', '03:30')] }), /daylight saving/);
assert.throws(() => validatePolicy({ ...dst, rules: [...dst.rules, dateRule('another', 'hours', '2027-03-14', '2027-03-14', '11:00', '16:00')] }), /only one/);
assert.equal(availableSlots('2026-07-06', 6, [], fixedNow).length, 1);
const allDay = { start: '2026-07-06', end: '2026-07-07' };
assert.equal(availableSlots('2026-07-06', 6, [allDay], fixedNow).length, 0);
assert.equal(availableSlots('2026-07-07', 6, [allDay], fixedNow).length, 1);
assert.equal(hasOpenTime('2026-07-06', [allDay], fixedNow), false);
assert.equal(hasOpenTime('2026-07-06', [{ start: '2026-07-06T13:00:00Z', end: '2026-07-06T20:50:00Z' }], fixedNow), true);
assert.equal(overlaps(bookingRange('2026-07-06', '9:00 AM - 10:00 AM'), bookingRange('2026-07-06', '10:00 AM - 11:00 AM')), false);
assert.equal(getService('sic').remote, false);
assert.equal(getService('soe').fee, 250);
assert.equal(getService('continuation').hours, undefined);
const rtServices = new Set(['military', 'cfi-renewal', 'ground-instructor', 'soe']);
for (const { items } of SERVICE_GROUPS) {
  for (const { id } of items) {
    assert.equal(appointmentOptions(id), rtServices.has(id) ? 'In Person / RT Available' : 'In Person', id);
  }
}
for (const [index, suffix] of ['private-pilot', 'instrument', 'commercial'].entries()) {
  for (const { id } of SERVICE_GROUPS[index].items) {
    assert.equal(applicantResource(id).href, `/preparation/${suffix}`, id);
    for (const { id: followUp } of SERVICE_GROUPS[3].items) {
      assert.equal(applicantResource(followUp, id).href, `/preparation/${suffix}`, followUp);
      assert.equal(applicantResource(followUp).href, '/preparation', followUp);
    }
  }
}
for (const { id } of SERVICE_GROUPS[4].items) assert.equal(applicantResource(id).href, `/#service-${id}`, id);
assert.equal(applicantResource('unknown').href, '/preparation');

load('index.tsx');
const request = (method, route, data, token = 'anon', extraHeaders = {}) => {
  const editing = method === 'PUT' && /^\/bookings\/booking_[^/]+(?:\/update-full)?$/.test(route);
  if (editing && data && !Object.hasOwn(data, 'expectedVersion')) {
    const b = records.get(route.split('/')[2]);
    if (b) data = { ...data, expectedVersion: b.recordVersion ?? `legacy:${b.updatedAt ?? b.createdAt ?? ''}:${b.revision ?? 0}` };
  }
  return handler(new Request(`http://localhost/make-server-e4d9f7d7${route}`, {
  method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...extraHeaders }, ...(data && { body: JSON.stringify(data) }),
  }));
};
const [day1, day2, day3, day4] = bookingDays();
const fixture = { name: 'Synthetic Applicant', email: 'applicant@example.test', phone: '555-0102', selectedDate: day2, selectedTime: '9:00 AM - 10:00 AM', serviceType: 'soe' };
const last = () => [...records.entries()].filter(([key]) => key.startsWith('booking_')).at(-1);
const applicantMail = subject => sent.findLast(mail => mail.to.includes(fixture.email) && mail.subject.startsWith(subject));
const preparationHref = path => `href="https://dperyan.com${path}"`;

(async () => {
  const inaccessible = await request('GET', '/bookings');
  assert.equal(inaccessible.status, 401);
  assert.match(inaccessible.headers.get('x-robots-tag'), /noindex/);
  assert.equal((await request('GET', '/bookings', undefined, 'ordinary')).status, 403);
  assert.equal((await request('GET', '/bookings', undefined, 'expired-or-invalid')).status, 401);
  assert.equal((await request('POST', '/bookings/manual', fixture)).status, 401);
  assert.equal((await request('POST', '/admin-login', { email: 'ordinary@example.test', password: 'mock' })).status, 403);
  assert.equal((await request('POST', '/admin-login', { email: 'admin@example.test', password: 'mock' })).status, 200);
  assert.equal((await request('GET', '/bookings', undefined, 'admin')).status, 200);
  assert.equal((await request('GET', '/bookings', undefined, 'roleAdmin')).status, 200);

  calendarEvents = [{ id: 'private-event', summary: 'Private Event Text', start: { date: day1 }, end: { date: day2 } }];
  env.BOOKING_RESPONSE_NOTICE = 'Synthetic office notice';
  const busy = await (await request('GET', '/calendar/busy-times')).json();
  assert.deepEqual(busy.busyTimes, [{ start: day1, end: day2, summary: 'Busy' }]);
  const adminBlocks = `/bookings/calendar-blocks?from=${day1}&to=${day2}`;
  assert.equal((await request('GET', adminBlocks)).status, 401);
  assert.equal((await request('GET', adminBlocks, undefined, 'ordinary')).status, 403);
  assert.equal((await request('GET', `/bookings/calendar-blocks?from=${day1}&to=${day1}`, undefined, 'admin')).status, 400);
  const blocks = await request('GET', adminBlocks, undefined, 'admin');
  assert.equal(blocks.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual((await blocks.json()).blocks, [{ start: new Date(easternTime(day1)).toISOString(), end: new Date(easternTime(day2)).toISOString(), allDay: true }]);
  const duplicateKey = 'booking_calendar_fixture';
  const interval = bookingRange(day1, '9:00 AM - 10:00 AM');
  calendarEvents.push({ id: 'linked-example', summary: 'Private title', start: { dateTime: interval.start }, end: { dateTime: interval.end } });
  records.set(duplicateKey, { bookingId: duplicateKey, status: 'confirmed', selectedDate: day1, selectedTime: '9:00 AM - 10:00 AM', calendarEventId: 'linked-example' });
  assert.equal((await (await request('GET', adminBlocks, undefined, 'admin')).json()).blocks.length, 1);
  records.get(duplicateKey).selectedTime = '10:00 AM - 11:00 AM';
  assert.equal((await (await request('GET', adminBlocks, undefined, 'admin')).json()).blocks.length, 2);
  records.delete(duplicateKey);
  calendarEvents.pop();
  assert.equal(busy.responseNotice, env.BOOKING_RESPONSE_NOTICE);
  assert.equal((await request('POST', '/bookings', { ...fixture, selectedDate: day1 })).status, 409);
  assert.equal((await request('POST', '/bookings', { ...fixture, serviceType: 'sic', appointmentMode: 'remote' })).status, 400);
  assert.equal((await request('POST', '/bookings', { ...fixture, appointmentMode: 'remote' })).status, 400);
  assert.equal((await request('POST', '/bookings', { ...fixture, serviceType: 'atp' })).status, 400);

  assert.equal((await request('POST', '/bookings', { ...fixture, appointmentMode: 'remote', iacraFtn: 'fixture-ftn', remoteIacraAcknowledged: true, status: 'confirmed', examFee: '1' })).status, 200);
  const [remoteId, remote] = last();
  assert.equal(remote.status, 'pending');
  assert.equal(remote.examFee, '250');
  assert.equal(remote.aircraftMakeModel, '');
  assert.ok(remote.history.some(entry => entry.action === 'Auto-Reply Email Sent'));
  assert.equal((await request('GET', `/bookings/${remoteId}`)).status, 401);
  assert.equal((await request('GET', `/bookings/${remoteId}`, undefined, 'admin')).status, 200);
  assert.ok(sent.find(mail => mail.reply_to === 'RyanGauthierDPE@gmail.com' && mail.html.includes('Synthetic office notice')));
  assert.ok(applicantMail('Appointment Request Received').html.includes(preparationHref('/#service-soe')));
  assert.equal((await request('POST', '/bookings', fixture)).status, 200);
  const [secondId] = last();
  assert.equal((await request('PUT', `/bookings/${remoteId}`, { status: 'confirmed', sendEmail: false })).status, 401);
  assert.equal((await request('PUT', `/bookings/${remoteId}`, { status: 'confirmed' }, 'admin')).status, 400);
  assert.equal((await request('PUT', `/bookings/${remoteId}`, { status: 'confirmed', rtEligibilityVerified: true }, 'admin')).status, 200);
  const remoteEvent = records.get(remoteId).calendarEventId;
  assert.ok(linkedEvents.has(remoteEvent), 'Confirmation should create a linked Google Calendar event even when email is skipped.');
  assert.equal(linkedEvents.get(remoteEvent).start.dateTime, bookingRange(day2, '9:00 AM - 10:00 AM').start);
  assert.equal(linkedEvents.get(remoteEvent).location, 'Remote Technology — Zoom');
  assert.match(applicantMail('Appointment Confirmed').html, /meet remotely via Zoom.*send the meeting link.*separately.*calendar link does not include Zoom joining credentials/);
  assert.doesNotMatch(applicantMail('Appointment Confirmed').html, /56 Airport Road|58 Airport Road|fixture-ftn/);
  const atAdmin = (method, route, data) => request(method, route, data, 'admin');
  {
    const { applicantCalendarUrl, calendarTitle } = load('appointment-policy.ts');
    const examples = [
      ['Drew Murdock', 'pp-initial-asel', '', 'Private Pilot - ASEL - Practical Test'],
      ['Alex Morgan', 'ir-airplane', '', 'Instrument Rating - Airplane - Practical Test'],
      ['John Smith', 'cp-initial-asel', '', 'Commercial Pilot - ASEL - Practical Test'],
      ['John Smith', 'retest-flight-only', 'pp-initial-asel', 'Private Pilot - ASEL - Retest'],
      ['John Smith', 'continuation', 'ir-airplane', 'Instrument Rating - Airplane - Continuation'],
      ['John Smith', 'sic', '', 'SIC Type Rating'], ['John Smith', 'military', '', 'Military Competency'],
      ['John Smith', 'foreign', '', 'Foreign-Based Private Pilot'], ['John Smith', 'continuation', '', 'Continuation'],
    ];
    for (const [name, serviceType, retestCertificationType, title] of examples) {
      assert.equal(calendarTitle({ name, serviceType, retestCertificationType, iacraFtn: 'PRIVATE-MARKER' }), `${name} - ${title}`);
    }
    const before = structuredClone(records.get(remoteId));
    assert.equal(linkedEvents.get(remoteEvent).summary, calendarTitle(before));
    assert.equal(new URL(applicantCalendarUrl(before)).searchParams.get('text'), calendarTitle(before));
    const original = { ...linkedEvents.get(remoteEvent), summary: 'Old title', etag: '"fixture-version"', attendees: [{ email: 'fictional@example.test' }] };
    linkedEvents.set(remoteEvent, original);
    const route = `/bookings/${remoteId}/calendar-title`;
    const data = { expectedVersion: before.recordVersion };
    const initialWrites = calendarWrites.length, initialEmails = mailAttempts, initialEvents = linkedEvents.size;
    assert.equal((await request('POST', route, data, 'ordinary')).status, 403);
    assert.equal((await atAdmin('POST', route, { expectedVersion: 'old' })).status, 409);
    assert.equal((await atAdmin('POST', route, data)).status, 200);
    const summary = calendarTitle(before);
    assert.deepEqual(calendarWrites.slice(initialWrites), [{ method: 'PATCH', id: remoteEvent, body: { summary }, sendUpdates: 'none', ifMatch: original.etag }]);
    assert.deepEqual(linkedEvents.get(remoteEvent), { ...original, summary });
    assert.equal((await (await atAdmin('POST', route, data)).json()).updated, false);
    linkedEvents.delete(remoteEvent);
    assert.match((await (await atAdmin('POST', route, data)).json()).error, /linked Google Calendar event was not found/);
    linkedEvents.set(remoteEvent, { ...original, start: { dateTime: '2024-01-01T15:00:00Z' } });
    assert.match((await (await atAdmin('POST', route, data)).json()).error, /not a single upcoming appointment/);
    linkedEvents.set(remoteEvent, { ...original, summary });
    const historical = { ...before, bookingId: 'booking_historical_title_fixture', selectedDate: '2024-01-01' };
    records.set(historical.bookingId, historical);
    assert.equal((await atAdmin('POST', `/bookings/${historical.bookingId}/calendar-title`, data)).status, 409);
    records.delete(historical.bookingId);
    assert.equal(linkedEvents.size, initialEvents);
    assert.equal(calendarWrites.length, initialWrites + 1, 'No replacement, duplicate or historical event is written.');
    assert.equal(mailAttempts, initialEmails);
    assert.deepEqual(records.get(remoteId), before);
  }
  let count = sent.length;
  const beforeQuietZoom = mailAttempts;
  assert.equal((await atAdmin('POST', `/bookings/${remoteId}/zoom`, { action: 'save', zoomLink: 'https://zoom.us/j/123456789', zoomInstructions: 'Have your materials ready.' })).status, 200);
  assert.equal((await atAdmin('POST', `/bookings/${remoteId}/zoom`, { action: 'send', sendEmail: false })).status, 400);
  assert.equal(mailAttempts, beforeQuietZoom);
  assert.ok(records.get(remoteId).history.some(h => h.action === 'Zoom Details Saved'));
  assert.equal(sent.length, count);
  assert.equal((await atAdmin('POST', `/bookings/${remoteId}/zoom`, { action: 'send' })).status, 200);
  assert.equal((await atAdmin('POST', `/bookings/${remoteId}/zoom`, { action: 'send' })).status, 200);
  assert.equal(sent.length, ++count);
  assert.match(applicantMail('Zoom Meeting Details').html, /zoom\.us\/j\/123456789/);
  const afterConfirmation = await (await request('GET', '/calendar/busy-times')).json();
  for (const slot of afterConfirmation.busyTimes) assert.deepEqual(Object.keys(slot).sort(), ['end', 'start', 'summary']);
  assert.ok(!JSON.stringify(afterConfirmation).match(/applicant@example\.test|Synthetic Applicant|legacy@example\.test|Private Event Text|synthetic-calendar-event/));
  assert.equal((await request('PUT', `/bookings/${secondId}`, { status: 'confirmed', sendEmail: false }, 'admin')).status, 409);
  assert.equal((await request('POST', '/bookings', fixture)).status, 409);
  assert.equal(records.get(secondId).status, 'pending');

  const followUp = { ...fixture, serviceType: 'continuation', selectedDate: day3, originalTestDate: '2026-01-01', retestCertificationType: 'ir-airplane', portionsRemaining: 'Flight', iacraFtn: 'fixture-ftn', aircraftMakeModel: 'Test Aircraft' };
  assert.equal((await request('POST', '/bookings', { ...followUp, portionsRemaining: '' })).status, 400);
  assert.equal((await request('POST', '/bookings', followUp)).status, 200);
  assert.ok(applicantMail('Appointment Request Received').html.includes(preparationHref('/preparation/instrument')));
  const [followId, follow] = last();
  assert.equal(follow.selectedTime, 'Time to be arranged');
  assert.equal(follow.examFee, undefined);
  assert.equal((await request('PUT', `/bookings/${followId}`, { status: 'confirmed', sendEmail: false }, 'admin')).status, 400);
  assert.equal((await request('PUT', `/bookings/${followId}`, { status: 'confirmed', selectedTime: '10:00 AM - 11:15 AM', examFee: '0' }, 'admin')).status, 200);
  const exact = bookingRange(day3, '10:00 AM - 11:15 AM');
  const fmt = value => value.replace(/[-:]|\.\d{3}/g, '');
  assert.ok(sent.some(mail => mail.subject.startsWith('Appointment Confirmed') && decodeURIComponent(mail.html).includes(`dates=${fmt(exact.start)}/${fmt(exact.end)}`)));
  assert.ok(applicantMail('Appointment Confirmed').html.includes(preparationHref('/preparation/instrument')));
  assert.equal((await request('POST', `/bookings/${followId}/send-reminder`, undefined, 'admin')).status, 200);
  assert.ok(applicantMail('Appointment Reminder').html.includes(preparationHref('/preparation/instrument')));
  assert.equal((await request('PUT', `/bookings/${remoteId}/update-full`, { selectedTime: '9:15 AM - 10:15 AM', sendEmail: true }, 'admin')).status, 200);
  assert.ok(applicantMail('Appointment Updated').html.includes(preparationHref('/#service-soe')));
  assert.match(applicantMail('Appointment Updated').html, /Previous Appointment Date and Time:.*9:00 AM - 10:00 AM.*Updated Appointment Date and Time:.*9:15 AM - 10:15 AM/);
  assert.equal(records.get(remoteId).calendarEventId, remoteEvent);
  assert.equal(linkedEvents.get(remoteEvent).start.dateTime, bookingRange(day2, '9:15 AM - 10:15 AM').start);
  assert.notEqual(records.get(remoteId).zoomSentRevision, records.get(remoteId).revision);
  assert.equal((await atAdmin('POST', `/bookings/${remoteId}/zoom`, { action: 'send' })).status, 200);
  assert.equal((await request('PUT', `/bookings/${remoteId}`, { status: 'cancelled' }, 'admin')).status, 200);
  assert.ok(!linkedEvents.has(remoteEvent));
  assert.equal((await atAdmin('POST', `/bookings/${remoteId}/send-reminder`)).status, 409);
  count = sent.length;
  assert.equal((await atAdmin('DELETE', `/bookings/${remoteId}`)).status, 200);
  assert.equal(sent.length, count);
  assert.equal((await request('POST', '/bookings', fixture)).status, 200);
  assert.equal((await atAdmin('POST', `/bookings/${secondId}/send-reminder`)).status, 409);
  assert.equal((await atAdmin('PUT', `/bookings/${secondId}`, { selectedDate: day4 })).status, 200);
  assert.match(applicantMail('Pending Appointment Request Updated').html, /not confirmed until.*Original Applicant Preferences.*Revised Details Under Consideration/);
  assert.equal((await atAdmin('PUT', `/bookings/${secondId}`, { status: 'cancelled', applicantCloseExplanation: 'I’m unavailable on that date. <Example>' })).status, 200);
  assert.match(applicantMail('Appointment Request Declined').html, /not confirmed/);
  assert.match(applicantMail('Appointment Request Declined').html, /I’m unavailable on that date\. &lt;Example&gt;.*dperyan\.com\/schedule/);

  const dedupInput = { ...fixture, serviceType: 'pp-initial-asel', selectedDate: day4, selectedTime: '9:00 AM - 3:00 PM',
    requestId: randomUUID(), iacraFtn: 'fictional-ftn', aircraftMakeModel: 'Cessna 172S', requestedLocationChoice: 'alternate',
    requestedAirport: 'Fictional Regional Airport', notes: '<b>Fictional applicant note</b>' };
  count = sent.length;
  const submission = await Promise.all([request('POST', '/bookings', dedupInput), request('POST', '/bookings', dedupInput)]);
  assert.ok(submission.every(value => [200, 409].includes(value.status)) && submission.some(value => value.ok));
  const { bookingId: alternateId } = await submission.find(value => value.ok).json();
  assert.equal((await request('POST', '/bookings', dedupInput)).status, 200);
  assert.equal(sent.length, count + 2);
  assert.ok(sent.slice(count).every(mail => !/Fictional applicant note|fictional-ftn/.test(mail.html)));
  assert.match(sent.at(-2).html, new RegExp(`/admin#appointment=${alternateId}`));
  const route = `/bookings/${alternateId}`;
  const approvedLocation = { kind: 'other', airport: 'Fictional Regional Airport (ZZZ)', address: '100 Sample Street', instructions: 'Meet at the flight school desk.' };
  const draft = { approvedLocation, travelFeeCents: 15000, examFee: '950', selectedDate: day4, selectedTime: '9:00 AM - 3:00 PM', remarks: 'Fictional terms for testing.' };
  async function offer(changes = {}) {
    const response = await atAdmin('POST', `${route}/proposal`, { action: 'send', actionId: randomUUID(), ...draft, ...changes });
    assert.equal(response.status, 200, await response.clone().text());
    const html = sent.at(-1).html;
    const [, bookingId, version, token] = /appointment-proposal#([^." ]+)\.(\d+)\.([a-f0-9]{64})/.exec(html);
    return { bookingId, version: Number(version), token };
  }
  const act = (proof, action) => request('POST', '/appointment-proposal', { ...proof, action, examFee: '1', status: 'confirmed' });
  const proposedStart = Date.parse(bookingRange(draft.selectedDate, draft.selectedTime).start);
  const explicitDeadline = easternDateTimeInput(proposedStart - 86400000);
  const sendOffer = (expirationEastern) => atAdmin('POST', `${route}/proposal`, { action: 'send', actionId: randomUUID(), ...draft, expirationEastern });
  assert.equal((await sendOffer(easternDateTimeInput(proposedStart + 60000))).status, 400);
  assert.equal((await sendOffer(easternDateTimeInput(Date.now() - 60000))).status, 400);
  assert.equal((await sendOffer('2027-02-30T10:00')).status, 400);
  const beforeDefault = Date.now();
  const first = await offer();
  const defaultExpiry = Date.parse(records.get(alternateId).proposal.expiresAt);
  assert.ok(defaultExpiry >= beforeDefault + PROPOSAL_VALIDITY_MS && defaultExpiry <= Date.now() + PROPOSAL_VALIDITY_MS);
  assert.equal((await (await act(first, 'view')).json()).proposal.expiresAt, new Date(defaultExpiry).toISOString());
  assert.equal(records.get(alternateId).proposal.status, 'awaiting');
  assert.equal((await act(first, 'decline')).status, 200);
  assert.equal(records.get(alternateId).status, 'pending');
  const second = await offer({ expirationEastern: explicitDeadline });
  assert.match(sent.at(-1).html, /Proposal Deadline.*previous proposal link is no longer valid|previous proposal link is no longer valid.*Proposal Deadline/);
  assert.ok(sent.at(-1).html.includes(easternTimestamp(new Date(parseEasternDeadline(explicitDeadline)).toISOString())));
  const expiryRevision = await offer({ expirationEastern: easternDateTimeInput(proposedStart) });
  assert.equal(Date.parse(records.get(alternateId).proposal.expiresAt), proposedStart);
  assert.equal((await act(second, 'view')).status, 410);
  const expiredRecord = records.get(alternateId);
  expiredRecord.proposal.expiresAt = new Date(Date.now() - 60000).toISOString();
  await store.set(alternateId, expiredRecord);
  assert.equal((await act(expiryRevision, 'view')).status, 410);
  assert.equal((await act(expiryRevision, 'accept')).status, 410);
  const reissued = await offer({ expirationEastern: explicitDeadline });
  assert.equal((await act(first, 'accept')).status, 410);
  assert.equal((await atAdmin('POST', `${route}/proposal`, { action: 'withdraw' })).status, 200);
  assert.equal((await act(reissued, 'accept')).status, 410);
  const third = await offer();
  const responses = await Promise.all([act(third, 'accept'), act(third, 'accept')]);
  assert.deepEqual(responses.map(item => item.status).sort(), [200, 409]);
  assert.equal(records.get(alternateId).status, 'pending');
  assert.equal(records.get(alternateId).examFee, '950');
  assert.equal((await atAdmin('PUT', route, { status: 'confirmed', ...draft, examFee: '951' })).status, 409);
  const changed = await offer({ examFee: '975' });
  assert.match(sent.at(-1).html, /What Changed.*\$950\.00 → \$975\.00/);
  assert.equal((await act(changed, 'accept')).status, 200);
  const badCalendar = await atAdmin('POST', `${route}/send-reminder`);
  assert.equal(badCalendar.status, 409);
  rejectSender = true;
  failCalendarWrite = true;
  const originalVersion = (await (await atAdmin('GET', route)).json()).booking.recordVersion;
  const submit = { status: 'confirmed', applyProposal: true, proposalVersion: changed.version, expectedVersion: originalVersion };
  const sendsBefore = sent.length;
  const results = await Promise.all([atAdmin('PUT', route, submit), atAdmin('PUT', route, submit)]);
  assert.deepEqual(results.map(response => response.status).sort(), [200, 409], 'Only one confirmation can consume the pending record version.');
  const confirmed = results.find(response => response.ok);
  assert.equal(confirmed.status, 200, await confirmed.clone().text());
  const result = await confirmed.json();
  assert.ok(result.warning);
  assert.ok(result.calendarWarning);
  assert.equal(result.booking.status, 'confirmed');
  assert.equal(result.booking.examFee, '975');
  assert.equal(result.booking.travelFeeCents, 15000);
  assert.equal(result.booking.communications.at(-1).status, 'fallback');
  assert.equal(result.booking.communications.filter(entry => entry.type === 'confirmation').length, 1);
  assert.deepEqual(sent.at(-1).to, ['RyanGauthierDPE@gmail.com']);
  assert.match(sent.at(-1).html, /Ryan; it does not include the original message.*section=communications/);
  assert.doesNotMatch(sent.at(-1).html, /100 Sample Street|fictional-ftn|Fictional terms|google\.com\/calendar|appointment-proposal/);
  const sendsAfter = sent.length;
  assert.ok(sendsAfter > sendsBefore);
  assert.equal((await (await atAdmin('GET', route)).json()).booking.status, 'confirmed', 'A client that lost the response can recover the saved status.');
  assert.equal((await atAdmin('PUT', route, submit)).status, 409);
  assert.equal(sent.length, sendsAfter, 'Read-only recovery and stale replays must not send a duplicate email.');
  rejectSender = false;
  failCalendarWrite = false;
  assert.equal((await atAdmin('POST', `${route}/calendar-sync`, {})).status, 200);
  assert.equal(linkedEvents.get(records.get(alternateId).calendarEventId).location.includes('100 Sample Street'), true);
  assert.equal((await atAdmin('POST', `${route}/resend`, { type: 'confirmation', actionId: randomUUID() })).status, 200);
  assert.match(sent.at(-1).html, /\$1,125/);
  assert.equal((await atAdmin('PUT', route, { ...draft, examFee: '975', selectedTime: '9:15 AM - 3:15 PM' })).status, 409);
  assert.equal((await request('POST', '/send-message', { kind: 'preparation-feedback', message: 'Fictional feedback' })).status, 200);
  assert.equal(sent.at(-1).subject, 'Preparation Guide Feedback');
  assert.equal(sent.at(-1).reply_to, undefined);
  assert.equal((await request('POST', '/contact', { ...fixture, subject: 'Fictional question', message: 'Could you clarify what to bring?' })).status, 200);
  assert.equal((await request('POST', '/send-message', { ...fixture, message: 'Could you clarify the meeting location?' })).status, 200);

  const fixtureGonMeeting = { address: '100 Fictional Hangar Road', instructions: 'Meet at the named hangar.' };
  const configureGon = async () => {
    const { settings } = await (await atAdmin('GET', '/operations-settings')).json();
    const reply = await atAdmin('PUT', '/operations-settings', { ...settings, gonMeeting: fixtureGonMeeting });
    assert.equal(reply.status, 200, await reply.clone().text());
    return (await reply.json()).settings;
  };
  await configureGon();
  for (const [index, serviceType] of ['ir-airplane', 'cp-initial-asel', 'cp-added-class', 'retest-flight-only', 'foreign'].entries()) {
    const dates = bookingDays();
    const selectedDate = dates[5 + index];
    const service = getService(serviceType);
    const selectedTime = service.hours ? availableSlots(selectedDate, service.hours, [])[0].label : '10:00 AM - 11:00 AM';
    const input = { ...dedupInput, requestId: randomUUID(), serviceType, selectedDate, selectedTime, requestedLocationChoice: 'wst',
      ...(service.hours === undefined && { retestCertificationType: 'cp-initial-asel', originalTestDate: '2026-01-01', portionsRemaining: 'Flight' }) };
    const booked = await request('POST', '/bookings', input);
    assert.equal(booked.status, 200, await booked.clone().text());
    const { bookingId } = await booked.json();
    const data = { status: 'confirmed', selectedTime, ...(service.hours === undefined && { examFee: '450' }),
      ...(index === 0 && { approvedLocation: { kind: 'GON' } }) };
    const response = await atAdmin('PUT', `/bookings/${bookingId}`, data);
    assert.equal(response.status, 200, await response.clone().text());
    const confirmed = (await response.json()).booking;
    assert.equal(confirmed.status, 'confirmed');
    assert.match(confirmed.location, index === 0 ? /Groton/ : serviceType === 'foreign' ? /58 Airport Road/ : /56 Airport Road/);
    assert.doesNotMatch(sent.at(-1).html, /<strong>Travel Fee|fixture-ftn|\$TBD/);
    if (index === 0) {
      assert.match(sent.at(-1).html, /100 Fictional Hangar Road.*Meet at the named hangar\./);
      assert.match(sent.at(-1).html, /No additional travel fee applies/);
    }
  }
  const past = { ...fixture, bookingId: 'booking_past_fixture', location: 'Historic Airport', examFee: '$125.00', status: 'confirmed', selectedDate: '2026-01-01' };
  const legacy = { ...past, bookingId: 'booking_legacy_fixture', selectedDate: bookingDays()[12], calendarEventId: 'legacy-calendar', travelFeeCents: 12300 };
  await store.set(past.bookingId, past);
  await store.set(legacy.bookingId, legacy);
  assert.equal((await atAdmin('POST', `/bookings/${past.bookingId}/send-reminder`)).status, 409);
  const historicalCount = sent.length;
  const pastArchive = { ...past, bookingId: 'booking_past_archive' };
  const completedArchive = { ...past, bookingId: 'booking_completed_archive', status: 'completed' };
  for (const item of [pastArchive, completedArchive]) {
    await store.set(item.bookingId, item);
    assert.equal((await atAdmin('DELETE', `/bookings/${item.bookingId}?sendEmail=true`)).status, 200);
    assert.equal((await atAdmin('POST', `/bookings/${item.bookingId}/resend`, { type: 'cancellation', actionId: randomUUID() })).status, 409);
  }
  assert.equal((await atAdmin('PUT', `/bookings/${past.bookingId}`, { status: 'cancelled', sendEmail: true })).status, 200);
  assert.equal(sent.length, historicalCount);
  assert.equal((await atAdmin('PUT', `/bookings/${legacy.bookingId}/update-full`, { notes: 'Historical fixture', sendEmail: false })).status, 200);
  assert.equal(records.get(legacy.bookingId).location, legacy.location);
  assert.equal(records.get(legacy.bookingId).examFee, legacy.examFee);
  assert.equal(records.get(legacy.bookingId).calendarEventId, legacy.calendarEventId);
  assert.equal(records.get(legacy.bookingId).travelFeeCents, 12300);
  const incomplete = { ...legacy, bookingId: 'booking_legacy_incomplete', serviceType: 'pp-initial-asel', location: '',
    selectedDate: bookingDays()[14], calendarEventId: 'incomplete-calendar' };
  const legacyRange = bookingRange(incomplete.selectedDate, incomplete.selectedTime);
  linkedEvents.set(incomplete.calendarEventId, {
    location: 'Recorded on Calendar only', description: 'Existing dispatch instructions',
    start: { dateTime: legacyRange.start, timeZone: 'America/New_York' }, end: { dateTime: legacyRange.end, timeZone: 'America/New_York' },
  });
  await store.set(incomplete.bookingId, incomplete);
  const incompleteRoute = `/bookings/${incomplete.bookingId}`;
  count = sent.length;
  assert.equal((await atAdmin('POST', `${incompleteRoute}/send-reminder`)).status, 200);
  assert.equal(records.get(incomplete.bookingId).communications.at(-1).status, 'not-sent');
  assert.equal((await atAdmin('PUT', `${incompleteRoute}/update-full`, { selectedTime: '10:00 AM - 11:00 AM' })).status, 200);
  assert.equal(records.get(incomplete.bookingId).location, '');
  assert.equal(records.get(incomplete.bookingId).calendarEventId, incomplete.calendarEventId);
  assert.equal(linkedEvents.get(incomplete.calendarEventId).location, 'Recorded on Calendar only');
  assert.equal(linkedEvents.get(incomplete.calendarEventId).description, 'Existing dispatch instructions');
  assert.equal(sent.length, count);
  assert.equal((await atAdmin('PUT', incompleteRoute, { legacyMeetingLocation: 'Fictional Historic Hangar', sendEmail: false })).status, 200);
  assert.equal(records.get(incomplete.bookingId).examFee, incomplete.examFee);
  assert.equal(records.get(incomplete.bookingId).travelFeeCents, 12300);
  assert.equal((await atAdmin('POST', `${incompleteRoute}/send-reminder`)).status, 200);
  assert.match(sent.at(-1).html, /Fictional Historic Hangar/);
  assert.equal((await atAdmin('POST', `${incompleteRoute}/send-reminder`)).status, 200);
  assert.equal(sent.length, count + 1);
  assert.equal((await request('GET', '/operations-settings')).status, 401);
  const settings = (await (await atAdmin('GET', '/operations-settings')).json()).settings;
  assert.equal(settings.bookingWindowDays, 59);
  const noticeText = 'Fictional temporary response notice';
  const historicBefore = structuredClone(records.get(legacy.bookingId));
  const expiredSettings = { ...settings, bookingWindowDays: 7, noticeEnabled: true, noticeText, startsAt: '', endsAt: new Date(Date.now() - 1000).toISOString() };
  let reply = await atAdmin('PUT', '/operations-settings', expiredSettings);
  assert.equal(reply.status, 200, await reply.clone().text());
  const updated = (await reply.json()).settings;
  assert.equal((await (await request('GET', '/calendar/busy-times')).json()).responseNotice, null);
  assert.equal((await request('POST', '/bookings', { ...fixture, requestId: randomUUID(), selectedDate: bookingDays()[15] })).status, 400);
  assert.deepEqual(records.get(legacy.bookingId), historicBefore);
  assert.equal((await atAdmin('PUT', '/operations-settings', expiredSettings)).status, 409);
  assert.equal((await atAdmin('PUT', '/operations-settings', { ...updated, startsAt: '', endsAt: new Date(Date.now() + 600000).toISOString(), bookingWindowDays: 59 })).status, 200);
  assert.equal((await (await request('GET', '/calendar/busy-times')).json()).responseNotice, noticeText);
  assert.equal((await request('POST', '/bookings', { ...fixture, email: 'notice@example.test', requestId: randomUUID() })).status, 200);
  assert.ok(sent.some(mail => mail.to.includes('notice@example.test') && mail.html.includes(noticeText)));

  const manualDraft = { ...fixture, email: 'manual@example.test', requestId: randomUUID(), selectedDate: bookingDays()[20] };
  reply = await atAdmin('POST', '/bookings/manual', manualDraft);
  assert.equal(reply.status, 200, await reply.clone().text());
  const manualBooking = (await reply.json()).booking, manualRoute = `/bookings/${manualBooking.bookingId}`;
  assert.equal(manualBooking.status, 'pending');
  assert.equal(manualBooking.aircraftMakeModel, '');
  assert.equal((await atAdmin('PUT', manualRoute, { expectedVersion: null, notes: 'No editor version' })).status, 409);
  assert.equal((await (await atAdmin('POST', '/bookings/manual', manualDraft)).json()).booking.bookingId, manualBooking.bookingId);
  assert.equal((await atAdmin('POST', '/bookings/manual', { ...manualDraft, requestId: randomUUID(), appointmentMode: 'remote' })).status, 400);
  assert.equal((await atAdmin('POST', '/bookings/manual', { ...manualDraft, requestId: randomUUID(), serviceType: 'pp-initial-asel' })).status, 400);
  const concurrent = await Promise.all(['First edit', 'Second edit'].map(notes => atAdmin('PUT', manualRoute, { expectedVersion: manualBooking.recordVersion, notes })));
  assert.deepEqual(concurrent.map(r => r.status).sort(), [200, 409]);
  assert.equal((await atAdmin('PUT', manualRoute, { expectedVersion: manualBooking.recordVersion, notes: 'Stale edit' })).status, 409);
  const corrected = (await (await atAdmin('GET', manualRoute)).json()).booking;
  assert.notEqual(corrected.notes, 'Stale edit');
  assert.ok(corrected.history.some(e => e.action === 'Booking Record Corrected'));
  const beforeLockError = structuredClone(records.get(manualBooking.bookingId));
  for (const [code, guidance] of [
    ['PGRST202', /booking-lock migration and API schema cache/],
    ['42883', /booking-lock migration and API schema cache/],
    ['42501', /service-role permissions/],
    ['08006', /Refresh the dashboard before retrying/],
  ]) {
    leaseErrorCode = code;
    const emailCount = sent.length;
    const calendarCount = calendarWrites.length;
    for (const [method, route, input] of [
      ['DELETE', `${manualRoute}?version=${corrected.recordVersion}&sendEmail=true`],
      ['PUT', manualRoute, { status: 'confirmed', sendEmail: true }],
      ['PUT', `${manualRoute}/update-full`, { notes: 'Blocked edit' }],
      ['PUT', `${manualRoute}/update-full`, { selectedTime: '10:00 AM - 11:00 AM', sendEmail: true }],
      ['POST', `${manualRoute}/outcome`, { complete: true, outcome: '', expectedVersion: corrected.recordVersion }],
      ['POST', `${manualRoute}/outcome`, { outcome: '' }],
      ['POST', `${manualRoute}/scenario`, { action: 'send' }],
    ]) {
      const failed = await atAdmin(method, route, input);
      assert.equal(failed.status, 503, `${method} ${route} (${code})`);
      const message = (await failed.json()).error;
      assert.match(message, guidance);
      assert.match(message, /did not change the booking, send email, or update Google Calendar/);
      assert.doesNotMatch(message, /Internal fixture diagnostic/);
      assert.deepEqual(records.get(manualBooking.bookingId), beforeLockError);
      assert.equal(records.has(`deleted_${manualBooking.bookingId}`), false);
      assert.equal(sent.length, emailCount);
      assert.equal(calendarWrites.length, calendarCount);
    }
  }
  leaseErrorCode = '';
  assert.equal((await atAdmin('PUT', manualRoute, { status: 'cancelled', sendEmail: false, expectedVersion: corrected.recordVersion })).status, 200);
  assert.equal(records.get(manualBooking.bookingId).closeType, 'decline');
  assert.equal((await atAdmin('DELETE', `${manualRoute}?sendEmail=false`)).status, 200);
  assert.equal(records.has(manualBooking.bookingId), false);
  assert.equal(records.has(`deleted_${manualBooking.bookingId}`), true);
  const calendarBeforeRestore = calendarWrites.length;
  assert.equal((await atAdmin('POST', `${manualRoute}/restore`, {})).status, 200);
  assert.equal(calendarWrites.length, calendarBeforeRestore);
  assert.equal(records.get(manualBooking.bookingId).closeType, 'decline');
  assert.equal((await atAdmin('DELETE', manualRoute)).status, 200);
  assert.equal((await atAdmin('DELETE', `${manualRoute}/permanent`, {})).status, 400);
  assert.equal((await atAdmin('DELETE', `${manualRoute}/permanent`, { confirmation: 'DELETE' })).status, 200);
  assert.equal(records.has(`deleted_${manualBooking.bookingId}`), false);

  const reviewFixture = { ...past, bookingId: 'booking_review_past', status: 'cancelled', calendarEventId: 'review-past-event',
    location: '', calendarSync: { status: 'failed', at: '2026-01-01T16:00:00Z', reason: 'Fictional failed sync' },
    history: [{ timestamp: '2026-01-01T15:00:00Z', action: 'Fictional cancellation' }] };
  await store.set(reviewFixture.bookingId, reviewFixture);
  const reviewRoute = `/bookings/${reviewFixture.bookingId}`;
  const reviewWrites = calendarWrites.length, reviewMail = sent.length;
  assert.equal((await request('POST', `${reviewRoute}/calendar-review`, { action: 'acknowledge' })).status, 401);
  assert.equal((await atAdmin('POST', `${reviewRoute}/calendar-sync`, {})).status, 409);
  assert.equal((await atAdmin('POST', `${reviewRoute}/calendar-review`, { action: 'acknowledge' })).status, 200);
  const reviewed = records.get(reviewFixture.bookingId);
  assert.ok(reviewed.calendarReview?.at);
  for (const field of ['calendarSync', 'calendarEventId', 'history', 'location', 'status']) assert.deepEqual(reviewed[field], reviewFixture[field]);
  assert.equal(calendarWrites.length, reviewWrites);
  assert.equal(sent.length, reviewMail);
  const orphan = { ...reviewFixture, bookingId: 'booking_review_orphan', deletedAt: new Date().toISOString(), selectedDate: day4, calendarEventId: 'orphan-future-event' };
  await store.set(`deleted_${orphan.bookingId}`, orphan);
  const orphanRoute = `/bookings/${orphan.bookingId}`;
  linkedEvents.set(orphan.calendarEventId, { end: { dateTime: new Date(Date.now() + 86400000).toISOString() } });
  assert.equal((await atAdmin('POST', `${orphanRoute}/calendar-sync`, {})).status, 409);
  assert.equal((await atAdmin('POST', `${orphanRoute}/calendar-review`, { action: 'acknowledge' })).status, 409);
  assert.equal((await (await atAdmin('POST', `${orphanRoute}/calendar-review`, { action: 'inspect' })).json()).calendarInspection, 'current');
  assert.equal(calendarWrites.length, reviewWrites);
  assert.equal((await atAdmin('POST', `${orphanRoute}/calendar-sync`, { action: 'remove-linked' })).status, 200);
  assert.deepEqual(calendarWrites.slice(reviewWrites).map(({ method, id }) => [method, id]), [['DELETE', orphan.calendarEventId]]);
  assert.equal(records.get(`deleted_${orphan.bookingId}`).calendarEventId, undefined);
  assert.equal(sent.length, reviewMail);
  const original = { ...past, serviceType: 'pp-initial-asel', bookingId: 'booking_original_test' };
  const retest = { ...original, serviceType: 'retest-flight-only', bookingId: 'booking_follow_up' };
  await store.set(original.bookingId, original);
  await store.set(retest.bookingId, retest);
  assert.equal((await (await atAdmin('GET', `/bookings/${original.bookingId}`)).json()).booking.outcome, undefined);
  reply = await atAdmin('POST', `/bookings/${original.bookingId}/outcome`, { outcome: 'satisfactory' });
  assert.equal(reply.status, 200);
  assert.equal((await reply.json()).booking.status, 'confirmed');
  assert.equal((await atAdmin('POST', `/bookings/${retest.bookingId}/original`, { original: original.bookingId })).status, 200);
  assert.equal(records.get(retest.bookingId).originalBookingId, original.bookingId);
  assert.equal((await atAdmin('POST', `/bookings/${retest.bookingId}/original`, { original: 'external' })).status, 200);
  assert.equal(records.get(retest.bookingId).originalOutsideSystem, true);

  uncertainSend = true;
  reply = await request('POST', '/bookings', { ...fixture, email: 'uncertain@example.test', requestId: randomUUID() });
  assert.equal(reply.status, 200, await reply.clone().text());
  const uncertain = (await reply.json()).bookingId;
  const attempt = records.get(uncertain).communications.find(e => e.type === 'receipt');
  assert.equal(attempt.status, 'unverified');
  assert.equal((await atAdmin('POST', `/bookings/${uncertain}/resend`, { type: 'receipt', actionId: randomUUID() })).status, 409);
  assert.equal((await atAdmin('POST', `/bookings/${uncertain}/review-communication`, { messageId: attempt.id })).status, 200);
  uncertainSend = false;
  assert.equal((await atAdmin('POST', `/bookings/${uncertain}/resend`, { type: 'receipt', actionId: randomUUID() })).status, 200);
  incompleteAcceptance = true;
  reply = await request('POST', '/bookings', { ...fixture, email: 'uncertain@example.test', requestId: randomUUID() });
  const missingId = (await reply.json()).bookingId;
  assert.equal(records.get(missingId).communications.at(-1).status, 'unverified');
  assert.match(records.get(missingId).communications.at(-1).reason, /did not return a message ID/);
  assert.equal((await atAdmin('POST', `/bookings/${missingId}/resend`, { type: 'receipt', actionId: randomUUID() })).status, 409);
  incompleteAcceptance = false;
  rejectApplicant = true;
  reply = await request('POST', '/bookings', { ...fixture, email: 'failed@example.test', requestId: randomUUID() });
  const failedId = (await reply.json()).bookingId;
  assert.equal(records.get(failedId).communications.at(-1).status, 'failed');
  assert.doesNotMatch(JSON.stringify(records.get(failedId).communications), /Fake raw provider data/);
  const beforeArchive = sent.length;
  assert.equal((await atAdmin('DELETE', `/bookings/${failedId}`)).status, 200);
  assert.equal(sent.length, beforeArchive);
  assert.equal(records.get(`deleted_${failedId}`).communications.at(-1).reason, 'Email was not requested.');
  rejectApplicant = false;
  for (let i = 0; i < 205; i++) await store.set(`booking_page_${i}`, { ...past, bookingId: `booking_page_${i}` });
  const page = (await (await atAdmin('GET', '/bookings')).json());
  assert.equal(page.bookings.length, 200);
  assert.ok(page.next);
  const next = (await (await atAdmin('GET', `/bookings?after=${page.next}`)).json());
  assert.ok(next.bookings.length > 5);
  assert.ok(next.bookings.every(b => !page.bookings.some(first => first.bookingId === b.bookingId)));
  for (let i = 0; i < 205; i++) await store.del(`booking_page_${i}`);

  calendarEvents = [];
  const availabilityRoute = '/availability-settings';
  const publication = '/calendar/busy-times?service=soe';
  const readPolicy = async () => (await (await atAdmin('GET', availabilityRoute)).json()).policy;
  const trySave = async policy => (await (await atAdmin('PUT', availabilityRoute, policy)).json());
  assert.equal((await request('GET', availabilityRoute)).status, 401);
  assert.equal((await request('PUT', availabilityRoute, defaultPolicy())).status, 401);
  assert.equal((await request('PUT', availabilityRoute, defaultPolicy(), 'ordinary')).status, 403);
  const base = await readPolicy();
  assert.deepEqual(base, serialize(defaultPolicy()));
  const availabilityNow = new Date();
  const eligible = bookingDays(availabilityNow);
  const recurringDayOff = eligible[30], adjusted = eligible.find((day, i) => i > 30 && weekday(day) !== weekday(recurringDayOff));
  const saturday = addCivilDays(adjusted, (6 - weekday(adjusted) + 7) % 7);
  const weekly = [...base.weekly];
  weekly[weekday(recurringDayOff)] = { enabled: false, start: '09:00', end: '17:00' };
  const baselineSaturday = await (await request('GET', publication)).json();
  assert.ok(!baselineSaturday.days.some(entry => entry.day === saturday));
  const rules = [
    dateRule('saturday', 'open', saturday),
    dateRule('custom', 'hours', adjusted, adjusted, '11:30', '15:30'),
    dateRule('partial', 'partial', adjusted, adjusted, '12:30', '13:30'),
  ];
  const affectedConfirmed = { ...fixture, bookingId: 'booking_availability_confirmed', selectedDate: adjusted, status: 'confirmed', location: ADMIN_OFFICE, appointmentMode: 'in-person', examFee: '250' };
  const affectedPending = { ...affectedConfirmed, bookingId: 'booking_availability_pending', status: 'pending' };
  await store.set(affectedConfirmed.bookingId, affectedConfirmed);
  await store.set(affectedPending.bookingId, affectedPending);
  const beforeAvailabilityWrites = calendarWrites.length, beforeAvailabilityMail = sent.length;
  const draftPolicy = { ...base, weekly, rules };
  const impact = await trySave(draftPolicy);
  assert.equal(impact.saved, false);
  assert.ok(impact.impact.confirmed.some(entry => entry.id === affectedConfirmed.bookingId));
  assert.ok(impact.impact.pending.some(entry => entry.id === affectedPending.bookingId));
  assert.deepEqual(await readPolicy(), base);
  const saved = await trySave({ ...draftPolicy, review: impact.review });
  assert.equal(saved.saved, true);
  assert.equal((await atAdmin('PUT', availabilityRoute, draftPolicy)).status, 409);
  assert.deepEqual(records.get(affectedConfirmed.bookingId), affectedConfirmed);
  assert.deepEqual(records.get(affectedPending.bookingId), affectedPending);
  assert.equal(calendarWrites.length, beforeAvailabilityWrites);
  assert.equal(sent.length, beforeAvailabilityMail);
  assert.equal((await readPolicy()).rules[0].description, rules[0].description);
  calendarEvents = [{ id: 'private-availability-calendar-id', summary: 'Hidden Calendar Title', start: { dateTime: bookingRange(adjusted, '1:30 PM - 2:30 PM').start }, end: { dateTime: bookingRange(adjusted, '1:30 PM - 2:30 PM').end } }];
  const published = await (await request('GET', publication)).json();
  const legacyPublished = await (await request('GET', '/calendar/busy-times')).json();
  for (const payload of [published, legacyPublished]) {
    assert.doesNotMatch(JSON.stringify(payload), /Fictional Private Availability Note|Hidden Calendar Title|private-availability-calendar-id|booking_availability_/);
  }
  assert.ok(!published.days.some(entry => entry.day === recurringDayOff));
  assert.ok(published.days.some(entry => entry.day === saturday && entry.hasAvailability));
  assert.deepEqual(published.days.find(entry => entry.day === adjusted).slots, [{ label: '11:30 AM - 12:30 PM' }, { label: '2:30 PM - 3:30 PM' }]);
  assert.equal((await request('POST', '/bookings', { ...fixture, selectedDate: adjusted, selectedTime: '12:30 PM - 1:30 PM' })).status, 409);
  assert.equal((await request('POST', '/bookings', { ...fixture, selectedDate: adjusted, selectedTime: '1:30 PM - 2:30 PM' })).status, 409);
  assert.equal((await atAdmin('PUT', `/bookings/${affectedPending.bookingId}`, { status: 'confirmed', sendEmail: false })).status, 409);
  assert.equal((await atAdmin('PUT', `/bookings/${affectedConfirmed.bookingId}`, { selectedTime: '12:30 PM - 1:30 PM', sendEmail: false })).status, 409);
  assert.deepEqual(records.get(affectedConfirmed.bookingId), affectedConfirmed);
  const competingIds = [];
  for (let i = 0; i < 2; i++) {
    const accepted = await request('POST', '/bookings', { ...fixture, selectedDate: adjusted, selectedTime: '11:30 AM - 12:30 PM', requestId: randomUUID() });
    assert.equal(accepted.status, 200);
    competingIds.push((await accepted.json()).bookingId);
  }
  const confirmationResults = await Promise.all(competingIds.map(id => atAdmin('PUT', `/bookings/${id}`, { status: 'confirmed', sendEmail: false })));
  assert.deepEqual(confirmationResults.map(reply => reply.status).sort(), [200, 409]);
  const winner = competingIds.find(id => records.get(id).status === 'confirmed');
  assert.equal((await atAdmin('PUT', `/bookings/${winner}`, { selectedTime: '2:30 PM - 3:30 PM', sendEmail: false })).status, 200);
  assert.equal((await trySave({ ...await readPolicy(), rules: rules.filter(rule => rule.id !== 'partial') })).saved, true);
  assert.equal((await readPolicy()).rules.length, 2);
  const vacationPolicy = { ...await readPolicy(), rules: [...rules.filter(rule => rule.id !== 'partial'), dateRule('vacation', 'vacation', saturday, addCivilDays(saturday, 1))] };
  assert.equal((await trySave(vacationPolicy)).saved, true);
  assert.equal((await (await request('GET', publication)).json()).days.find(entry => entry.day === saturday).hasAvailability, false);
  const savedWithoutInternal = await readPolicy();
  const internal = eligible.slice(14).find(day => weekday(day) === 5 && [0, 3, 7, 10].every(offset => {
    const selected = addCivilDays(day, offset);
    return selected <= addCivilDays(easternDate(availabilityNow), 59) &&
      !savedWithoutInternal.rules.some(rule => rule.from <= selected && rule.to >= selected) &&
      ![...records.values()].some(booking => booking?.selectedDate === selected && booking.status === 'confirmed');
  }));
  assert.ok(internal, 'Use isolated dates inside the public booking window.');
  const internalMove = addCivilDays(internal, 3), internalAfterWeather = addCivilDays(internal, 7);
  const unavailable = addCivilDays(internal, 1), internalVacation = addCivilDays(internalAfterWeather, 3);
  const internalRules = [internal, internalMove, internalAfterWeather, internalVacation].map((day, i) => ({
    ...dateRule(`internal-${i}`, 'hours', day, day, '09:00', '17:00'), audience: 'examiner',
  }));
  const visibilityWeek = [...savedWithoutInternal.weekly];
  visibilityWeek[1] = { enabled: true, start: '09:00', end: '17:00', audience: 'examiner' };
  const internalDraft = { ...savedWithoutInternal, weekly: visibilityWeek, rules: [...savedWithoutInternal.rules, ...internalRules,
    dateRule('internal-vacation', 'vacation', internalVacation)] };
  const internalReview = await trySave(internalDraft);
  if (!internalReview.saved) {
    assert.ok(internalReview.review, JSON.stringify(internalReview));
    assert.equal((await trySave({ ...internalDraft, review: internalReview.review })).saved, true);
  }
  assert.equal((await readPolicy()).weekly[1].audience, 'examiner');
  const internalQuery = day => `/bookings/examiner-slots?${new URLSearchParams({ day, service: fixture.serviceType })}`;
  assert.equal((await request('GET', internalQuery(internal))).status, 401);
  assert.equal((await request('GET', internalQuery(internal), undefined, 'ordinary')).status, 403);
  const suggestions = await (await atAdmin('GET', internalQuery(internal))).json();
  assert.equal(suggestions.audience, 'examiner');
  assert.ok(suggestions.slots.some(slot => slot.label === fixture.selectedTime));
  assert.equal((await (await atAdmin('GET', internalQuery(internalVacation))).json()).audience, 'unavailable');
  for (const service of SERVICE_GROUPS.flatMap(group => group.items)) {
    const { days } = await (await request('GET', `/calendar/busy-times?service=${service.id}`)).json();
    assert.ok(!days.some(entry => [internal, internalMove, internalAfterWeather, internalVacation].includes(entry.day)));
    const applicant = { ...fixture, serviceType: service.id, selectedDate: internal, requestId: randomUUID(),
      aircraftMakeModel: 'Fictional Aircraft', iacraFtn: '12345678', retestCertificationType: 'pp-initial-asel',
      originalTestDate: '2025-01-01', portionsRemaining: 'Fictional maneuver' };
    assert.equal((await request('POST', '/bookings', applicant)).status, 409, service.id);
  }
  const legacyInternal = await (await request('GET', '/calendar/busy-times')).json();
  assert.ok(legacyInternal.busyTimes.some(interval => Date.parse(interval.start) === easternTime(internal) && Date.parse(interval.end) === easternTime(addCivilDays(internal, 1))));
  const addManual = (day, selectedTime = fixture.selectedTime) => atAdmin('POST', '/bookings/manual', {
    ...fixture, selectedDate: day, selectedTime, requestId: randomUUID(),
  });
  assert.equal((await addManual(unavailable)).status, 409);
  assert.equal((await addManual(internalVacation)).status, 409);
  assert.equal((await addManual(internal, '9:00 AM - 9:30 AM')).status, 409);
  const mailBeforeInternal = sent.length;
  const internalRequest = await addManual(internal);
  assert.equal(internalRequest.status, 200);
  const slotId = (await internalRequest.json()).bookingId;
  const slotRoute = `/bookings/${slotId}`;
  const booked = await (await atAdmin('PUT', slotRoute, { status: 'confirmed', sendEmail: false })).json();
  assert.equal(booked.booking.status, 'confirmed');
  assert.equal((await addManual(internal)).status, 409);
  calendarEvents = [{ id: 'fixture-internal-conflict', start: { date: internalMove }, end: { date: addCivilDays(internalMove, 1) } }];
  assert.equal((await atAdmin('PUT', slotRoute, { selectedDate: internalMove, sendEmail: false })).status, 409);
  calendarEvents = [];
  const movedInternal = await (await atAdmin('PUT', slotRoute, { selectedDate: internalMove, sendEmail: false })).json();
  assert.equal(movedInternal.booking.selectedDate, internalMove);
  assert.equal(movedInternal.booking.calendarEventId, booked.booking.calendarEventId);
  const pausedInternal = await (await atAdmin('POST', `${slotRoute}/postpone`, { expectedVersion: movedInternal.booking.recordVersion, reason: 'weather', sendEmail: false })).json();
  assert.equal(pausedInternal.booking.status, 'awaiting-reschedule');
  const resumedInternal = await (await atAdmin('PUT', slotRoute, { status: 'confirmed', selectedDate: internalAfterWeather, selectedTime: fixture.selectedTime, sendEmail: false })).json();
  assert.equal(resumedInternal.booking.status, 'confirmed');
  assert.equal(resumedInternal.booking.bookingId, slotId);
  assert.equal(resumedInternal.booking.selectedDate, internalAfterWeather);
  assert.equal(sent.length, mailBeforeInternal);
  assert.equal(records.get(affectedConfirmed.bookingId).selectedDate, affectedConfirmed.selectedDate);
  const revertInternal = { ...savedWithoutInternal, version: (await readPolicy()).version };
  const restoreReview = await trySave(revertInternal);
  if (!restoreReview.saved) assert.equal((await trySave({ ...revertInternal, review: restoreReview.review })).saved, true);
  await store.del(slotId);
  linkedEvents.delete(resumedInternal.booking.calendarEventId);
  calendarEvents = [{ start: { date: adjusted }, end: { date: adjusted } }];
  assert.equal((await request('GET', publication)).status, 503, 'Malformed Calendar intervals must fail closed.');
  calendarEvents = [];
  calendarAvailable = false;
  assert.equal((await request('GET', '/calendar/busy-times')).status, 503);
  assert.equal((await request('GET', publication)).status, 503);
  assert.equal((await atAdmin('PUT', `/bookings/${winner}`, { selectedTime: '11:30 AM - 12:30 PM', sendEmail: false })).status, 503);
  assert.equal((await request('POST', '/bookings', { ...fixture, selectedDate: day4 })).status, 503);
  const { renderAppointmentMail, mailTerms, fallbackEnvelope, renderWebsiteMessage } = load('appointment-mail.ts');
  const { GON_NAME, WST_NAME, WST_TERMINAL, ZOOM_LOCATION, PRACTICAL_TEST_PAYMENT } = load('appointment-policy.ts');
  const sample = { ...fixture, name: 'Alex Morgan', email: 'alex@example.test', phone: '202-555-0147', serviceType: 'pp-initial-asel',
    bookingId: 'booking_fictional_alex', selectedDate: '2027-09-14', selectedTime: '9:00 AM - 3:00 PM', location: WST_TERMINAL,
    requestedLocationChoice: 'wst', approvedLocation: { kind: 'WST', airport: WST_NAME, address: WST_TERMINAL, instructions: 'Meet in the terminal, not at my office.' },
    examFee: '950', appointmentMode: 'in-person', status: 'confirmed', notes: 'PRIVATE-MARKER', iacraFtn: 'FTN-MARKER' };
  const adminSample = { ...sample, serviceType: 'cfi-renewal', selectedTime: '9:00 AM - 10:00 AM', location: ADMIN_OFFICE, examFee: '200', approvedLocation: undefined };
  const remoteSample = { ...adminSample, location: ZOOM_LOCATION, appointmentMode: 'remote', zoomLink: 'https://example.test/mock-zoom', zoomInstructions: 'Join at the scheduled time.' };
  const gonSample = { ...sample, serviceType: 'ir-airplane', location: `${GON_NAME}, 100 Fictional Hangar Road`,
    approvedLocation: { kind: 'GON', airport: GON_NAME, address: '100 Fictional Hangar Road', instructions: 'Meet at the flight school desk.' }, travelFeeCents: 0 };
  const alternateSample = { ...sample, serviceType: 'cp-initial-asel', location: 'Sample Regional Airport, 100 Sample Street', examFee: '1000', travelFeeCents: 15000,
    approvedLocation: { kind: 'other', airport: 'Sample Regional Airport', address: '100 Sample Street', instructions: 'Meet at the flight school desk.' } };
  const proposed = { ...alternateSample, selectedDate: '2027-09-16', selectedTime: '10:00 AM - 4:00 PM', version: 2, travelFeeCents: 17500,
    remarks: '', expiresAt: '2027-09-13T21:00:00Z' };
  const offerOptions = { proposal: proposed, previous: mailTerms(alternateSample, true), reviewUrl: 'https://dperyan.com/appointment-proposal#OFFLINE-FICTIONAL' };
  const continuation = { ...sample, serviceType: 'continuation', retestCertificationType: '', retestCertType: 'checkride-ir', originalTestDate: '2027-09-02', examFee: '0', selectedTime: '9:00 AM - 10:00 AM' };
  const retestSample = { ...sample, serviceType: 'retest-flight-only', retestCertificationType: 'cp-initial-asel', originalTestDate: '2027-09-02', examFee: '450', selectedTime: '9:00 AM - 11:00 AM' };
  const earlyMail = { now: Date.parse('2027-09-04T15:00Z') };
  const shortMail = { now: Date.parse('2027-09-05T15:00Z') };
  const issuedSample = { ...sample, communications: [{ type: 'scenario', status: 'external' }] };
  const renders = [
    ['Standard Receipt', renderAppointmentMail('receipt', sample)],
    ['Alternate Receipt', renderAppointmentMail('receipt', { ...alternateSample, requestedLocationChoice: 'alternate', requestedAirport: 'Sample Regional Airport' })],
    ['Notice Override', renderAppointmentMail('receipt', { ...continuation, selectedTime: 'Time to be arranged' }, { notice: 'I’m away until Thursday and will review requests when I return.' })],
    ['Private at WST', renderAppointmentMail('confirmation', sample, earlyMail), '/preparation/private-pilot'],
    ['Instrument at GON', renderAppointmentMail('confirmation', gonSample, shortMail), '/preparation/instrument'],
    ['Commercial at Alternate Airport', renderAppointmentMail('confirmation', alternateSample, earlyMail), '/preparation/commercial'],
    ['Confirmed After Postponement With an Issued Scenario', renderAppointmentMail('confirmation', issuedSample, shortMail), '/preparation/private-pilot'],
    ['Practical Test Without a Required Scenario', renderAppointmentMail('confirmation', { ...sample, scenario: { notRequired: true } }, earlyMail), '/preparation/private-pilot'],
    ['Commercial Retest', renderAppointmentMail('confirmation', retestSample), '/preparation/commercial'],
    ['Legacy Instrument Continuation', renderAppointmentMail('confirmation', continuation), '/preparation/instrument'],
    ['Unresolved Fee', renderAppointmentMail('confirmation', { ...gonSample, examFee: '' }), '/preparation/instrument'],
    ['No-Fee Administrative', renderAppointmentMail('confirmation', { ...adminSample, examFee: 0 }), '/#service-cfi-renewal'],
    ['In-Person Administrative', renderAppointmentMail('confirmation', adminSample), '/#service-cfi-renewal'],
    ['Remote Confirmation', renderAppointmentMail('confirmation', remoteSample), '/#service-cfi-renewal'],
    ['Zoom Details', renderAppointmentMail('zoom', remoteSample), '/#service-cfi-renewal'],
    ['Proposal', renderAppointmentMail('proposal', { ...alternateSample, status: 'pending' }, { ...offerOptions, proposal: { ...proposed, version: 1 } })],
    ['Revised Proposal', renderAppointmentMail('revised-proposal', alternateSample, offerOptions)],
    ['Reschedule', renderAppointmentMail('reschedule', { ...sample, selectedDate: '2027-09-16', selectedTime: '10:00 AM - 4:00 PM' }, { previous: mailTerms(sample) })],
    ['Pending Update', renderAppointmentMail('pending-update', { ...sample, selectedDate: '2027-09-16', originalRequest: { ...sample, location: WST_NAME } })],
    ['Decline', renderAppointmentMail('decline', { ...sample, applicantCloseExplanation: 'I’m unavailable that day.' })],
    ['Cancellation', renderAppointmentMail('cancellation', sample)],
    ['Practical Test Reminder', renderAppointmentMail('reminder', sample), '/preparation/private-pilot'],
    ['Remote Reminder', renderAppointmentMail('reminder', remoteSample), '/#service-cfi-renewal'],
    ['Examiner Request Alert', renderAppointmentMail('request-alert', sample)],
    ['Examiner Acceptance Alert', renderAppointmentMail('proposal-accepted', alternateSample, offerOptions)],
    ['Examiner Decline Alert', renderAppointmentMail('proposal-declined', alternateSample, offerOptions)],
    ['Ryan-Only Fallback', fallbackEnvelope(renderAppointmentMail('confirmation', sample), 'confirmation', sample.bookingId)],
    ...['contact', 'chat', 'feedback'].map(kind => [kind, renderWebsiteMessage(kind, { name: sample.name, email: sample.email, message: 'Could you clarify what to bring?' })]),
  ];
  const rendered = label => renders.find(row => row[0] === label)[1];
  assert.match(rendered('Private at WST').html, /Practical Test Scenario<\/h2><p>You can expect to receive your personalized practical test scenario approximately 10 days before your scheduled practical test\. This scenario will outline any assigned planning requirements and additional preparation instructions specific to your appointment\. If you have not received your scenario by that time, please contact me directly\./);
  assert.match(rendered('Instrument at GON').html, /Practical Test Scenario<\/h2><p>.*as soon as practicable/);
  assert.doesNotMatch(rendered('Instrument at GON').html, /approximately 10 days/);
  const issuedConfirmation = rendered('Confirmed After Postponement With an Issued Scenario');
  assert.match(issuedConfirmation.html, /Appointment Confirmed.*Practical Test Scenario<\/h2><p>Please keep the practical test scenario I’ve already provided/);
  assert.doesNotMatch(issuedConfirmation.html, /as soon as practicable|approximately 10 days/);
  assert.deepEqual(renderAppointmentMail('reschedule', issuedSample, { ...shortMail, reconfirmed: true, previous: mailTerms(alternateSample) }), issuedConfirmation,
    'Retries using historical confirmation metadata also use the standard template.');
  for (const label of ['Practical Test Without a Required Scenario', 'In-Person Administrative', 'Remote Confirmation']) {
    assert.doesNotMatch(rendered(label).html, /Practical Test Scenario/);
  }
  for (const [label, { html }, guide] of renders) {
    if (guide) assert.ok(html.includes(preparationHref(guide)), label);
    assert.doesNotMatch(html, /PRIVATE-MARKER|FTN-MARKER|2027-09-0[2]/, label);
  }
  for (const label of ['Private at WST', 'Instrument at GON', 'Commercial at Alternate Airport', 'Commercial Retest', 'Legacy Instrument Continuation']) {
    const { html } = rendered(label);
    assert.equal(html.includes(PRACTICAL_TEST_PAYMENT), label !== 'Legacy Instrument Continuation');
    assert.ok(html.includes(`href="https://dperyan.com${load('appointment-policy.ts').POLICY_PATH}"`));
    const href = /href="(https:\/\/calendar[^"]+)"/.exec(html)[1].replaceAll('&amp;', '&');
    assert.equal(new URL(href).searchParams.get('ctz'), 'America/New_York');
  }
  assert.match(rendered('Legacy Instrument Continuation').html, /Original Certificate or Rating:<\/strong> Instrument Rating - Airplane.*Thursday, September 2, 2027/);
  assert.match(rendered('Standard Receipt').html, /<p>Hi Alex,<\/p>.*Listed Practical Test Fee.*Practical tests are conducted at Westerly State Airport \(WST\)\..*two business days/);
  assert.doesNotMatch(rendered('Standard Receipt').html, /Hi Alex Morgan|Alternate testing locations|travel fees/);
  assert.match(rendered('Alternate Receipt').html, /Sample Regional Airport.*Alternate testing locations are accommodated only in exceptional circumstances.*travel fees/);
  assert.doesNotMatch(renderAppointmentMail('receipt', { ...sample, requestedLocationChoice: 'alternate', requestedAirport: 'KWST' }).html, /Alternate testing locations/);
  assert.doesNotMatch(rendered('Notice Override').html, /two business days|Listed Practical Test Fee|No fee due/);
  for (const name of ['', 'A. Morgan', 'Morgan, Alex', 'Dr Alex Morgan', 'Morgan']) {
    assert.match(renderAppointmentMail('receipt', { ...sample, name }).html, /<p>Hello,<\/p>/);
  }
  assert.match(renderAppointmentMail('receipt', { ...sample, name: 'Éva-Marie Morgan' }).html, /<p>Hi Éva-Marie,<\/p>/);
  for (const label of ['Examiner Request Alert', 'Examiner Acceptance Alert', 'Examiner Decline Alert']) {
    assert.match(rendered(label).subject, / — Alex Morgan — /);
  }
  assert.doesNotMatch(rendered('Private at WST').subject, /Alex Morgan/);
  assert.doesNotMatch(renderAppointmentMail('request-alert', { ...sample, name: 'Alex\r\nMorgan' }).subject, /[\r\n]/);
  const zeroUpdate = renderAppointmentMail('reschedule', continuation, { previous: mailTerms({ ...continuation, examFee: '100' }) }).html;
  for (const html of [rendered('Legacy Instrument Continuation').html, rendered('No-Fee Administrative').html, zeroUpdate]) {
    assert.match(html, /No fee due/);
    assert.doesNotMatch(html, /Cash is preferred|cashier’s check/);
  }
  assert.doesNotMatch(rendered('Unresolved Fee').html, /No fee due|Cash is preferred|Practical Test Fee/);
  const travelOnly = renderAppointmentMail('confirmation', { ...alternateSample, examFee: '0' }).html;
  assert.match(travelOnly, /Practical Test Fee:<\/strong> \$0\.00.*Travel Fee:<\/strong> \$150\.00.*Total Appointment Fee:<\/strong> \$150\.00.*Cash is preferred/);
  assert.doesNotMatch(travelOnly, /No fee due/);
  assert.match(rendered('Notice Override').html, /time and fee after reviewing.*I’m away until Thursday/);
  assert.match(rendered('Private at WST').html, /56 Airport Road/);
  assert.match(rendered('In-Person Administrative').html, /58 Airport Road/);
  assert.doesNotMatch(rendered('In-Person Administrative').html, /Cash is preferred|no need to submit/);
  assert.match(rendered('In-Person Administrative').html, /Administrative Service Fee:<\/strong> \$200\.00/);
  assert.match(rendered('Proposal').html, /Practical Test Fee:<\/strong> \$1,000\.00/);
  assert.match(rendered('Instrument at GON').html, /No additional travel fee applies/);
  assert.match(rendered('Commercial at Alternate Airport').html, /\$1,150\.00/);
  assert.doesNotMatch(rendered('Remote Confirmation').html, /mock-zoom|58 Airport Road/);
  assert.match(rendered('Zoom Details').subject, /Tuesday, September 14, 2027/);
  assert.match(rendered('Revised Proposal').html, /previous proposal link is no longer valid.*\$150\.00 → \$175\.00.*Monday, September 13, 2027 at 5:00 PM Eastern Time/);
  assert.doesNotMatch(rendered('Examiner Acceptance Alert').html, /OFFLINE-FICTIONAL|Zoom/);
  {
  const { scenarioTask, initialScenarios, parseScenario, defaultDeparture, tripPurposes, eventTimeToken } = load('scenario-policy.ts');
  const calendarScenario = { ...sample, selectedDate: '2027-03-21' };
  assert.equal(scenarioTask(calendarScenario, Date.parse('2027-03-09T04:59Z')).visible, false);
  assert.equal(scenarioTask(calendarScenario, Date.parse('2027-03-09T05:00Z')).visible, true);
  assert.equal(scenarioTask(calendarScenario, Date.parse('2027-03-11T12:00Z')).timing, 'Due Today');
  assert.equal(scenarioTask(calendarScenario, Date.parse('2027-03-12T12:00Z')).timing, 'Overdue');
  assert.equal(scenarioTask(calendarScenario, Date.parse('2027-03-21T13:00Z')), undefined, 'Exclude started tests.');
  assert.equal(defaultDeparture(alternateSample), alternateSample.approvedLocation.airport);
  assert.equal(scenarioTask({ ...calendarScenario, serviceType: 'ground-instructor' }, Date.parse('2027-03-11T12:00Z')), undefined);
  assert.equal(parseScenario({ ...initialScenarios.commercial, departure: 'WST' }, true).chooseAirport, true);
  assert.throws(() => parseScenario({ ...initialScenarios.commercial, departure: 'WST', passengers: [{ weight: '', baggage: '' }] }, true), /weights/);

  const todayScenario = easternDate();
  let fixtureIndex = 0;
  const makeScenarioBooking = (fields = {}) => {
    const id = `booking_scenario_fixture_${++fixtureIndex}`;
    const value = { ...sample, selectedDate: addCivilDays(todayScenario, 8), status: 'confirmed',
      email: 'scenario@example.test', examFee: '987.50', recordVersion: randomUUID(), ...fields, bookingId: id };
    records.set(id, value);
    return value;
  };
  const callScenario = (fixture, data, token = 'admin') => request('POST', `/bookings/${fixture.bookingId}/scenario`,
    { expectedVersion: records.get(fixture.bookingId).recordVersion, ...data }, token);
  const ok = async promise => {
    const res = await promise;
    assert.equal(res.status, 200, await res.clone().text());
    return res.json();
  };
  const kit = makeScenarioBooking();
  const draftScenario = { ...initialScenarios['private-pilot'], departure: 'WST', purpose: 'Visit a friend <em>fictional</em>.' };
  const scenarioCount = () => sent.filter(mail => /^(?:Private Pilot|Instrument Rating|Commercial Pilot) Practical Test Scenario —/.test(mail.subject)).length;
  const beforeScenario = scenarioCount();
  const { readAirportDirectory, searchAirportDirectory } = load('../../../src/app/airport-directory.ts');
  const airports = readAirportDirectory(fs.readFileSync('src/app/faa-airports.tsv', 'utf8'));
  const { exact: mvy } = searchAirportDirectory(airports, 'mvy');
  assert.ok(mvy);
  assert.equal(searchAirportDirectory(airports, 'KMVY').exact, mvy);
  const partialMatches = searchAirportDirectory(airports, 'KMV').suggestions;
  assert.ok(partialMatches.length > 0 && partialMatches.every(airport => airport.icao.startsWith('KMV')));
  assert.equal(searchAirportDirectory(airports, 'NO4MATCH').suggestions.length, 0);
  const { icao, ...destinationAirport } = mvy;
  const destinationDraft = { ...draftScenario, destinationAirport };
  const cases = [
    { service: 'pp-initial-asel', kind: 'private-pilot', title: 'Private Pilot', rules: 'VFR', count: 2,
      draft: { ...draftScenario, departure: 'Westerly State Airport Terminal, 56 Airport Road, Westerly, RI 02891', destination: 'LEB – Lebanon Muni, Lebanon, NH',
        baggageMode: 'individual', passengers: [{ weight: '225', baggage: '20' }, { weight: '180', baggage: '25' }] } },
    { service: 'ir-airplane', kind: 'instrument', title: 'Instrument Rating', rules: 'IFR', count: 0,
      draft: { ...initialScenarios.instrument, departure: 'KGON', passengers: [] } },
    { service: 'cp-initial-asel', kind: 'commercial', title: 'Commercial Pilot', rules: 'IFR', count: 2,
      draft: { ...initialScenarios.commercial, departure: 'WST', rules: 'IFR', instructions: 'Scenario Pilot Weight: 175 lbs\nUse the training aircraft’s current performance data.' } },
  ];
  for (const { service, kind, title, rules, count, draft } of cases) {
    const booking = { ...kit, serviceType: service, name: 'Avery Example', aircraftMakeModel: 'Fictional Aircraft',
      location: 'Westerly State Airport Terminal, 56 Airport Road, Westerly, RI 02891',
      approvedLocation: { ...kit.approvedLocation, kind: 'WST', instructions: 'Meet by the information desk.' } };
    const before = JSON.stringify({ booking, draft });
    const { html, subject } = renderAppointmentMail('scenario', booking, { scenario: draft });
    assert.equal(JSON.stringify({ booking, draft }), before, 'Rendering is read-only.');
    assert.ok(subject.startsWith(`${title} Practical Test Scenario —`));
    assert.match(html, new RegExp(`<h1[^>]*>${title} Practical Test Scenario</h1>`));
    assert.match(html, /Hi Avery,/);
    const headers = [...html.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map(([, label]) => label);
    assert.deepEqual(headers, ['Appointment Details', `Assigned ${rules} Cross-Country Scenario`, 'Departure and Destination Airports',
      'Scenario Aircraft Loading', 'Flight Planning', 'Actual Test Flight Planning', 'Practical Test Fee and Payment Information', 'Preparation Guide and Payment Policies']);
    assert.match(html, /Appointment Date:.*Appointment Time:.*Practical Test Meeting Location:<\/strong> Westerly State Airport Terminal, 56 Airport Road.*Meet by the information desk.*Aircraft:<\/strong> Fictional Aircraft/);
    assert.equal((html.match(/56 Airport Road/g) ?? []).length, 1, 'Street address belongs only in appointment details.');
    assert.doesNotMatch(html, /Confirmed Location or Format|Hypothetical Loading|<strong>Service:/);
    assert.match(html, /<table width="100%"[^>]+>.*<thead>.*Occupant.*Weight.*Baggage/);
    assert.equal((html.match(/>Passenger \d+<\/th>/g) ?? []).length, count);
    assert.match(html, /I weigh 225 lbs and will bring only a headset/);
    assert.match(html, new RegExp(`https://dperyan.com/preparation/${kind}"`));
    assert.match(html, /https:\/\/dperyan.com\/faq#booking-policies/);
    assert.match(html, /You do not need to submit your flight planning in advance. Please reply to confirm receipt of this scenario\.<\/p><p>All the best,/);
    if (kind === 'private-pilot') {
      assert.match(html, /WST – Westerly State Airport, Westerly, RI.*LEB – Lebanon Municipal Airport, Lebanon, NH/);
      assert.match(html, /Your actual weight.*Passenger 1<\/th>.*225 lbs.*20 lbs.*Passenger 2<\/th>.*180 lbs.*25 lbs/);
      assert.doesNotMatch(html, /Combined Passenger Baggage|Plan a VFR route/);
      assert.match(html, /airspace considerations/);
    } else if (kind === 'instrument') {
      assert.match(html, /GON – Groton–New London Airport.*BDL – Bradley International Airport/);
      assert.doesNotMatch(html, /Combined Passenger Baggage|Plan an IFR route/);
      assert.match(html, /alternate requirements/);
    } else {
      assert.match(html, /Combined Passenger Baggage:<\/strong> 40 lbs/);
      assert.match(html, /Destination Venue or Area:<\/strong> Downtown Portland, Maine/);
      assert.match(html, /Pilot<\/th><td[^>]*>175 lbs/);
      assert.match(html, /aircraft limitations.*runway suitability.*Use the training aircraft’s current performance data/);
    }
  }
  assert.equal(tripPurposes.length, 6);
  const expectedCommitments = {
    wedding: /wedding.*ceremony.*secure the aircraft/,
    'real-estate': /real estate broker.*limited availability/,
    airline: /flying a passenger.*commercial airline departure.*ground transportation/,
    graduation: /graduation.*ceremony.*before the graduates enter/,
    sports: /sporting event.*nonrefundable tickets/,
    business: /business partner.*unavailable later that day/,
  };
  const beforeTimeChecks = mailAttempts;
  for (const [purposeTemplate, , purpose] of tripPurposes) {
    assert.match(purpose, expectedCommitments[purposeTemplate]);
    if (purposeTemplate !== 'airline') assert.doesNotMatch(purpose, /passengers?/i);
    const draft = { ...destinationDraft, purposeTemplate, purpose: `${purpose} Bring the briefing materials.` };
    const incomplete = await ok(callScenario(kit, { action: 'draft', draft }));
    assert.equal(incomplete.booking.scenario.draft.eventStartTime, undefined);
    assert.ok(incomplete.booking.scenario.draft.purpose.includes(eventTimeToken));
    const invalidPreview = await callScenario(kit, { action: 'preview', draft });
    assert.equal(invalidPreview.status, 400, 'A timed template must not use a default time.');
    assert.match((await invalidPreview.json()).error, /Enter the Event Start Time/);
    const preview = await ok(callScenario(kit, { action: 'preview', draft: { ...draft, eventStartTime: '16:30' } }));
    assert.match(preview.mail.html, /4:30 PM local time/);
    assert.match(preview.mail.html, /MVY – Martha&#39;s Vineyard Airport, Vineyard Haven, MA/);
    assert.match(preview.mail.html, /Bring the briefing materials/);
    assert.ok(!preview.mail.html.includes(eventTimeToken));
    const missingDespiteEdits = { ...draft, purpose: 'Revised wording without the placeholder.' };
    const rejectedSend = await callScenario(kit, { action: 'send', draft: missingDespiteEdits, preview: preview.preview, actionId: randomUUID() });
    assert.equal(rejectedSend.status, 400, 'Even edited preset wording requires an event time before sending.');
    assert.match((await rejectedSend.json()).error, /Enter the Event Start Time/);
  }
  const custom = { ...destinationDraft, destinationAirport: { identifier: 'ZZZ', name: 'Fictional Airport', city: 'Example City', state: 'CT' },
    purposeTemplate: 'custom', purpose: 'Meet the organizer.', eventStartTime: '17:00', privateNotes: 'PRIVATE-INJECTED-EVALUATION-MARKER' };
  const customPreview = await ok(callScenario(kit, { action: 'preview', draft: custom }));
  assert.match(customPreview.mail.html, /ZZZ – Fictional Airport, Example City, CT/);
  assert.match(customPreview.mail.html, /5:00 PM \(destination local time\)/);
  assert.doesNotMatch(customPreview.mail.html, /PRIVATE-INJECTED-EVALUATION-MARKER/);
  const optionalCustom = { ...custom, eventStartTime: '' };
  const noTime = await ok(callScenario(kit, { action: 'preview', draft: optionalCustom }));
  assert.match(noTime.mail.html, /Meet the organizer/);
  assert.doesNotMatch(noTime.mail.html, /Event Start Time|destination local time/);
  const customWithToken = { ...optionalCustom, purpose: `Meet the organizer at ${eventTimeToken} local time.` };
  const incompleteCustom = await callScenario(kit, { action: 'preview', draft: customWithToken });
  assert.equal(incompleteCustom.status, 400);
  assert.match((await incompleteCustom.json()).error, /Enter the Event Start Time/);
  assert.equal(mailAttempts, beforeTimeChecks, 'Drafts, previews and validation do not contact the email provider.');
  const savedCustom = await ok(callScenario(kit, { action: 'draft', draft: custom }));
  assert.equal(savedCustom.booking.scenario.draft.destinationAirport.identifier, 'ZZZ');
  assert.equal(savedCustom.booking.scenario.draft.eventStartTime, '17:00');
  assert.equal((await callScenario(kit, { action: 'draft', draft: draftScenario }, 'anon')).status, 401);
  assert.equal((await request('GET', '/bookings/scenario-presets')).status, 401);
  const savedScenario = (await ok(callScenario(kit, { action: 'draft', draft: draftScenario }))).booking;
  assert.equal(records.get(kit.bookingId).scenario.draft.purpose, draftScenario.purpose);
  const adminPage = await ok(atAdmin('GET', '/bookings'));
  assert.ok(adminPage.bookings.some(b => b.bookingId === kit.bookingId && b.scenario?.draft.purpose === draftScenario.purpose));
  const presets = await ok(atAdmin('GET', '/bookings/scenario-presets'));
  assert.equal(presets.items.length, 0);
  const editedPresets = await ok(atAdmin('PUT', '/bookings/scenario-presets', { version: presets.version, label: 'Fictional Weekend', draft: draftScenario }));
  assert.equal((await ok(atAdmin('GET', '/bookings/scenario-presets'))).items[0].draft.destination, draftScenario.destination);
  assert.equal((await atAdmin('PUT', '/bookings/scenario-presets', { version: presets.version, label: 'Stale', draft: draftScenario })).status, 409);
  const customDefault = await ok(atAdmin('PUT', '/bookings/scenario-presets', { version: editedPresets.version, id: 'default:private-pilot', label: 'Private Pilot', draft: { ...draftScenario, eventStartTime: '16:30' } }));
  assert.equal(customDefault.items.length, 2);
  assert.equal((await ok(atAdmin('GET', '/bookings/scenario-presets'))).items.find(item => item.id === 'default:private-pilot').draft.eventStartTime, '16:30');
  const prepScenario = await ok(callScenario(kit, { action: 'preview', draft: editedPresets.items[0].draft }));
  assert.match(prepScenario.mail.html, /\$987\.50/);
  assert.match(prepScenario.mail.html, /225 lbs.*headset/);
  assert.match(prepScenario.mail.html, /do not need to submit your flight planning in advance/);
  assert.match(prepScenario.mail.html, /&lt;em&gt;fictional&lt;\/em&gt;/);
  assert.doesNotMatch(prepScenario.mail.html, /PRIVATE-MARKER|FTN-MARKER/);
  assert.equal(scenarioCount(), beforeScenario, 'Drafts, presets and previews do not send.');
  for (const status of ['cancelled', 'completed', 'pending']) {
    const closed = makeScenarioBooking({ status });
    assert.equal(scenarioTask(closed), undefined);
    assert.equal((await callScenario(closed, { action: 'send', draft: draftScenario, preview: prepScenario.preview, actionId: randomUUID() })).status, 409);
  }
  assert.equal(scenarioTask(savedScenario).timing, 'Overdue', 'Short-notice confirmation is immediately actionable.');
  const id = randomUUID();
  const sentScenario = await ok(callScenario(kit, { action: 'send', draft: draftScenario, preview: prepScenario.preview, actionId: id }));
  assert.equal(sentScenario.notification.status, 'accepted');
  assert.equal(sentScenario.notification.scenario.html, prepScenario.mail.html);
  assert.equal(sentScenario.notification.scenario.draft.purpose, draftScenario.purpose);
  assert.equal(sentScenario.notification.providerId, 'synthetic-email');
  assert.equal(scenarioTask(sentScenario.booking).outstanding, false);
  assert.equal((await ok(callScenario(kit, { action: 'send', draft: draftScenario, preview: prepScenario.preview, actionId: id }))).notification.id, sentScenario.notification.id);
  assert.equal(scenarioCount(), beforeScenario + 1, 'Retrying an action ID never sends a second copy.');
  const currentBeforeChange = await ok(callScenario(kit, { action: 'preview', draft: draftScenario }));
  const revisedKit = { ...records.get(kit.bookingId), recordVersion: randomUUID(), selectedDate: addCivilDays(todayScenario, 17) };
  assert.equal(scenarioTask(revisedKit).due, addCivilDays(todayScenario, 7));
  assert.equal(scenarioTask(revisedKit).needsReview, true);
  assert.equal(scenarioTask({ ...sentScenario.booking, aircraftMakeModel: 'Fictional Twin' }).needsReview, true);
  assert.equal(scenarioTask({ ...sentScenario.booking, location: alternateSample.location, approvedLocation: alternateSample.approvedLocation }).needsReview, true);
  records.set(kit.bookingId, revisedKit);
  assert.equal((await callScenario(kit, { action: 'send', expectedVersion: sentScenario.booking.recordVersion, draft: draftScenario, preview: currentBeforeChange.preview, actionId: randomUUID() })).status, 409);
  assert.equal((await callScenario(kit, { action: 'send', draft: draftScenario, preview: currentBeforeChange.preview, actionId: randomUUID() })).status, 409);
  assert.equal(scenarioCount(), beforeScenario + 1);
  const newDraft = { ...draftScenario, purpose: 'Revised fictional scenario.' };
  const newPreview = await ok(callScenario(kit, { action: 'preview', draft: newDraft }));
  const resend = await ok(callScenario(kit, { action: 'send', draft: newDraft, preview: newPreview.preview, actionId: randomUUID() }));
  assert.equal(resend.booking.communications.filter(entry => entry.type === 'scenario').length, 2);
  assert.equal(resend.booking.communications[0].scenario.html, prepScenario.mail.html);
  assert.equal(scenarioTask(resend.booking).needsReview, false);
  const old = makeScenarioBooking({ serviceType: 'continuation', retestCertificationType: 'ir-airplane' });
  const marked = await ok(callScenario(old, { action: 'external', actionId: randomUUID(), externalDate: todayScenario, externalText: 'Already sent from my mailbox.' }));
  assert.equal(marked.notification.status, 'external');
  assert.equal(marked.notification.scenario.externalText, 'Already sent from my mailbox.');
  assert.equal(scenarioTask(marked.booking).outstanding, false);
  const skipped = makeScenarioBooking({ serviceType: 'retest-flight-only', retestCertificationType: 'ir-airplane' });
  assert.equal(scenarioTask((await ok(callScenario(skipped, { action: 'not-required' }))).booking).visible, false);
  assert.equal(scenarioTask((await ok(callScenario(skipped, { action: 'required' }))).booking).visible, true);
  const failed = makeScenarioBooking({ email: 'failed@example.test' });
  rejectApplicant = true;
  const failedPreview = await ok(callScenario(failed, { action: 'preview', draft: draftScenario }));
  const failure = await ok(callScenario(failed, { action: 'send', draft: draftScenario, preview: failedPreview.preview, actionId: randomUUID() }));
  rejectApplicant = false;
  assert.equal(failure.notification.status, 'failed');
  assert.equal(scenarioTask(failure.booking).notify, true);
  const uncertain = makeScenarioBooking({ email: 'uncertain@example.test' });
  const uncertainPreview = await ok(callScenario(uncertain, { action: 'preview', draft: draftScenario }));
  uncertainSend = true;
  const unverified = await ok(callScenario(uncertain, { action: 'send', draft: draftScenario, preview: uncertainPreview.preview, actionId: randomUUID() }));
  uncertainSend = false;
  assert.equal(unverified.notification.status, 'unverified');
  const retryPreview = await ok(callScenario(uncertain, { action: 'preview', draft: draftScenario }));
  assert.equal((await callScenario(uncertain, { action: 'send', draft: draftScenario, preview: retryPreview.preview, actionId: randomUUID() })).status, 409);
  assert.equal(scenarioCount(), beforeScenario + 2, 'External, not-required and failed or uncertain actions do not create applicant captures.');
  const daily = '/internal/scenario-digest';
  const invokeDigest = (secret = digestToken) =>
    request('POST', daily, undefined, 'anon', { 'X-DPE-Scenario-Digest-Token': secret });
  assert.equal((await invokeDigest()).status, 401); // No Edge secret configured.
  env.SCENARIO_DIGEST_TOKEN = digestToken;
  assert.equal((await invokeDigest('b' + digestToken.slice(1))).status, 401);
  assert.equal((await request('POST', daily)).status, 401);
  assert.equal((await request('POST', daily, undefined, 'fixture')).status, 401); // No service-role fallback.
  assert.equal((await request('POST', daily, undefined, 'fixture', { 'X-DPE-Scenario-Digest-Token': digestToken })).status, 401);
  assert.equal((await atAdmin('POST', daily)).status, 401);
  assert.equal((await request('GET', '/bookings', undefined, 'anon', { 'X-DPE-Scenario-Digest-Token': digestToken })).status, 401);
  assert.equal((await request('POST', `/bookings/${sentScenario.booking.bookingId}/scenario`, { action: 'send' }, 'anon',
    { 'X-DPE-Scenario-Digest-Token': digestToken })).status, 401);
  const digestFailureMailCount = sent.length;
  leaseErrorCode = '42501';
  const unavailable = await invokeDigest();
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { status: 'unavailable' });
  assert.equal(sent.length, digestFailureMailCount);
  leaseErrorCode = '';
  const fixtures = [...records.entries()];
  records.clear();
  assert.equal((await ok(invokeDigest())).status, 'nothing-due');
  assert.equal(sent.filter(mail => mail.subject.startsWith('Practical Test Scenarios — Daily Review')).length, 0);
  fixtures.forEach(([key, value]) => records.set(key, value));
  const approaching = makeScenarioBooking({ selectedDate: addCivilDays(todayScenario, 12) });
  const dueToday = makeScenarioBooking({ selectedDate: addCivilDays(todayScenario, 10) });
  const tooEarly = makeScenarioBooking({ selectedDate: addCivilDays(todayScenario, 13) });
  const shortNotice = makeScenarioBooking({ history: [{ action: 'Booking Updated',
    details: 'Status changed from pending to confirmed.', timestamp: new Date().toISOString() }] });
  const changedFarAhead = makeScenarioBooking({ ...sentScenario.booking,
    selectedDate: addCivilDays(todayScenario, 30) });
  const digestPaused = makeScenarioBooking();
  await ok(atAdmin('POST', `/bookings/${digestPaused.bookingId}/postpone`, { expectedVersion: digestPaused.recordVersion, reason: 'weather', sendEmail: false }));
  const attempts = await Promise.all([invokeDigest(), invokeDigest()]);
  assert.deepEqual(attempts.map(response => response.status).sort(), [200, 409]);
  const dailyResult = await ok(attempts.find(response => response.ok));
  assert.deepEqual(dailyResult, { status: 'accepted' });
  assert.deepEqual(await attempts.find(response => response.status === 409).json(), { status: 'busy' });
  assert.equal((await ok(invokeDigest())).status, 'already-claimed');
  const digestCaptures = sent.filter(mail => mail.subject.startsWith('Practical Test Scenarios — Daily Review'));
  assert.equal(digestCaptures.length, 1);
  assert.deepEqual(digestCaptures[0].to, ['RyanGauthierDPE@gmail.com']);
  assert.ok(!digestCaptures[0].cc?.length && !digestCaptures[0].bcc?.length);
  assert.doesNotMatch(digestCaptures[0].html, /example\.test|Fictional|PRIVATE-MARKER/);
  for (const [id, reason] of [[approaching.bookingId, 'Deadline Approaching'], [dueToday.bookingId, 'Due Today'],
    [shortNotice.bookingId, 'Short Notice — Act Now'], [changedFarAhead.bookingId, 'Issued Scenario Needs Review']]) {
    assert.ok(digestCaptures[0].html.split('<li>').some(row => row.includes(reason) && row.includes(`#appointment=${id}&amp;section=scenario`)), reason);
  }
  assert.equal(digestCaptures[0].html.includes(tooEarly.bookingId), false);
  assert.equal(digestCaptures[0].html.includes(digestPaused.bookingId), false);

  // Isolated full lifecycle: advance only the VM clock; never alter a booked
  // date to simulate the passage of time or contact a real provider.
  testNow = Date.parse('2027-01-06T15:00:00Z');
  records.clear(); linkedEvents.clear(); calendarEvents = []; calendarAvailable = true;
  const routine = await ok(request('POST', '/bookings', {
    name: 'Fictional Lifecycle', email: 'lifecycle@example.test', phone: '555-0110',
    serviceType: 'pp-initial-asel', selectedDate: '2027-01-12', selectedTime: '9:00 AM - 3:00 PM',
    iacraFtn: '99999999', aircraftMakeModel: 'Fictional 172', requestedLocationChoice: 'wst', notes: 'Fictional request',
  }));
  const route = `/bookings/${routine.bookingId}`;
  const complete = (bookingId, outcome) => atAdmin('POST', `/bookings/${bookingId}/outcome`,
    { complete: true, outcome, expectedVersion: records.get(bookingId).recordVersion });
  const reviewed = await ok(atAdmin('GET', route));
  const confirmed = await ok(atAdmin('PUT', route, { expectedVersion: reviewed.booking.recordVersion, status: 'confirmed', sendEmail: true }));
  assert.equal(confirmed.booking.status, 'confirmed');
  assert.equal(confirmed.booking.examFee, reviewed.booking.examFee);
  assert.equal(confirmed.booking.calendarSync.status, 'synced');
  assert.equal(confirmed.notification.status, 'accepted');
  assert.ok(linkedEvents.has(confirmed.booking.calendarEventId));
  assert.equal((await complete(routine.bookingId, 'satisfactory')).status, 409);
  const staged = await ok(callScenario(confirmed.booking, { action: 'preview', draft: draftScenario }));
  assert.equal((await ok(callScenario(confirmed.booking, { action: 'send', draft: draftScenario, preview: staged.preview, actionId: randomUUID() }))).notification.status, 'accepted');
  assert.equal((await ok(atAdmin('POST', `${route}/send-reminder`))).notification.status, 'accepted');
  testNow = Date.parse('2027-01-12T21:00:00Z');
  const beforeClose = sent.length;
  const beforeCloseCalendar = calendarWrites.length;
  const completed = await ok(complete(routine.bookingId, 'satisfactory'));
  assert.equal(completed.booking.status, 'completed');
  assert.equal(completed.booking.outcome, 'satisfactory');
  assert.equal(completed.booking.calendarEventId, confirmed.booking.calendarEventId);
  const corrected = await ok(atAdmin('POST', `${route}/outcome`, { outcome: 'discontinued' }));
  assert.equal(corrected.booking.status, 'completed');
  assert.equal(corrected.booking.outcome, 'discontinued');

  const legacy = { ...makeScenarioBooking(), selectedDate: '2026-12-29', approvedLocation: undefined,
    requestedLocationChoice: undefined, location: 'Unverified legacy text', calendarEventId: 'fixture-past-calendar' };
  records.set(legacy.bookingId, legacy);
  const metadataRoute = `/bookings/${legacy.bookingId}/historical-location`;
  assert.equal((await request('POST', metadataRoute, { location: 'Fictional Regional Airport' }, 'ordinary')).status, 403);
  assert.equal((await atAdmin('POST', metadataRoute, { location: 'Fictional Regional Airport', expectedVersion: 'stale' })).status, 409);
  const verified = await ok(atAdmin('POST', metadataRoute, { location: 'Fictional Regional Airport', expectedVersion: legacy.recordVersion }));
  assert.equal(verified.booking.location, 'Fictional Regional Airport');
  assert.equal(verified.booking.verifiedLegacyLocation, true);
  assert.equal(verified.booking.calendarEventId, legacy.calendarEventId);
  assert.equal(verified.booking.status, legacy.status);
  assert.equal((await atAdmin('POST', metadataRoute, { location: 'Another Airport', expectedVersion: verified.booking.recordVersion })).status, 409);
  assert.equal((await ok(complete(legacy.bookingId, ''))).booking.outcome, undefined);
  const adminClosed = { ...makeScenarioBooking({ serviceType: 'soe' }), selectedDate: '2027-01-05' };
  records.set(adminClosed.bookingId, adminClosed);
  assert.equal((await complete(adminClosed.bookingId, 'satisfactory')).status, 400);
  assert.equal((await ok(complete(adminClosed.bookingId, 'administrative-completed'))).booking.status, 'completed');
  assert.equal(sent.length, beforeClose);
  assert.equal(calendarWrites.length, beforeCloseCalendar);
  testNow = Date.parse('2027-01-06T15:00:00Z');
  records.clear(); linkedEvents.clear();
  const { busyForDay } = load('live-availability.ts');
  const dayBusy = async day => (await busyForDay(day)).filter(interval => overlaps(bookingRange(day, '9:00 AM - 3:00 PM'), interval));
  const { calendarIssue } = load('calendar-review.ts');
  const actOn = (b, method, suffix, data) => atAdmin(method, `/bookings/${b.bookingId}${suffix}`,
    { expectedVersion: records.get(b.bookingId).recordVersion, ...data });
  const pendingTest = makeScenarioBooking({ status: 'pending', selectedDate: '2027-01-12' });
  const originalTest = (await ok(actOn(pendingTest, 'PUT', '', { status: 'confirmed', sendEmail: false }))).booking;
  const priorEvent = originalTest.calendarEventId;
  const beforeSuppressed = mailAttempts;
  const gonFields = { approvedLocation: { kind: 'GON', airport: 'Do Not Trust', address: 'Do Not Use', additionalInstructions: 'Call on arrival.' }, travelFeeCents: 50000, sendEmail: false };
  const { settings: defaultSettings } = await ok(atAdmin('GET', '/operations-settings'));
  const gonAddress = '155 Tower Avenue, Room 125, Groton, CT 06340';
  assert.equal(defaultSettings.gonMeeting.address, gonAddress);
  const defaultGon = await ok(actOn(originalTest, 'PUT', '', { ...gonFields, gonSettingsVersion: defaultSettings.version }));
  assert.equal(defaultGon.booking.location, `${GON_NAME}, ${gonAddress}`);
  assert.equal(defaultGon.booking.travelFeeCents, 0);
  assert.equal(linkedEvents.get(priorEvent).location, defaultGon.booking.location);
  assert.match(linkedEvents.get(priorEvent).description, /main terminal, the brick building near the control tower/);
  const defaultGonMail = renderAppointmentMail('confirmation', defaultGon.booking);
  assert.ok(defaultGonMail.html.includes(gonAddress));
  assert.match(defaultGonMail.html, /main terminal, the brick building near the control tower/);
  const settingsBefore = calendarWrites.length;
  const gonSettings = await configureGon();
  assert.equal(calendarWrites.length, settingsBefore);
  assert.equal(records.get(originalTest.bookingId).location, defaultGon.booking.location, 'Changing the preset does not change a saved booking.');
  assert.equal((await actOn(originalTest, 'PUT', '', { ...gonFields, sendEmail: 'false' })).status, 400);
  assert.equal((await actOn(originalTest, 'PUT', '', { ...gonFields, gonSettingsVersion: 'stale' })).status, 409);
  const quietLocation = await ok(actOn(originalTest, 'PUT', '', { ...gonFields, gonSettingsVersion: gonSettings.version }));
  assert.equal(mailAttempts, beforeSuppressed, 'Unchecked location notification makes zero provider attempts.');
  assert.equal(quietLocation.booking.location, `${GON_NAME}, ${fixtureGonMeeting.address}`);
  assert.equal(quietLocation.booking.travelFeeCents, 0);
  assert.equal(quietLocation.booking.approvedLocation.instructions, `${fixtureGonMeeting.instructions}\nCall on arrival.`);
  assert.equal(quietLocation.booking.calendarEventId, priorEvent);
  assert.equal(calendarWrites.at(-1).method, 'PATCH');
  assert.equal(linkedEvents.get(priorEvent).location, quietLocation.booking.location);
  assert.match(linkedEvents.get(priorEvent).description, /Call on arrival/);
  assert.equal(quietLocation.notification.status, 'not-sent');
  assert.equal(quietLocation.notification.reason, 'Email was not requested.');
  assert.equal(quietLocation.warning, undefined);
  assert.ok(quietLocation.booking.history.some(h => h.action === 'Booking Updated' && h.details === 'Appointment details updated.'));
  assert.ok(quietLocation.booking.history.some(h => h.action === 'Applicant Notification Skipped'));
  const quietWst = await ok(actOn(originalTest, 'PUT', '', { approvedLocation: { kind: 'WST' }, sendEmail: false }));
  assert.equal(quietWst.booking.location, WST_TERMINAL);
  assert.equal(linkedEvents.get(priorEvent).location, WST_TERMINAL);
  const quietFee = await ok(actOn(originalTest, 'PUT', '', { examFee: '975', sendEmail: false }));
  assert.equal(quietFee.booking.examFee, '975');
  await ok(actOn(originalTest, 'PUT', '', { examFee: sample.examFee, sendEmail: false }));
  const quietTime = await ok(actOn(originalTest, 'PUT', '', { selectedTime: '9:15 AM - 3:15 PM', sendEmail: false }));
  assert.equal(linkedEvents.get(priorEvent).start.dateTime, bookingRange(quietTime.booking.selectedDate, quietTime.booking.selectedTime).start);
  await ok(actOn(originalTest, 'PUT', '', { selectedTime: sample.selectedTime, sendEmail: false }));
  assert.equal((await actOn(originalTest, 'POST', '/proposal', { action: 'send', actionId: randomUUID(), sendEmail: false,
    approvedLocation: alternateSample.approvedLocation, examFee: '950', travelFeeCents: 15000 })).status, 409);
  assert.equal(records.get(originalTest.bookingId).proposal, undefined);
  assert.equal(mailAttempts, beforeSuppressed);
  const movedTest = (await ok(actOn(originalTest, 'PUT', '', { selectedDate: '2027-01-13', sendEmail: true }))).booking;
  assert.match(sent.at(-1).subject, /^Appointment Updated/);
  assert.equal(movedTest.status, 'confirmed');
  assert.equal(movedTest.calendarEventId, priorEvent);
  assert.equal(calendarWrites.at(-1).method, 'PATCH');
  assert.equal((await dayBusy('2027-01-12')).length, 0);
  const beforePostponement = (await ok(callScenario(movedTest, { action: 'external', actionId: randomUUID(), externalDate: todayScenario < '2027-01-06' ? todayScenario : '2027-01-06' }))).booking;
  const offer = await ok(actOn(movedTest, 'POST', '/proposal', { action: 'send', actionId: randomUUID(),
    selectedDate: '2027-01-14', selectedTime: sample.selectedTime, approvedLocation: alternateSample.approvedLocation, examFee: '950', travelFeeCents: 15000 }));
  const [, proposalVersion, proposalToken] = /#booking_[\w-]+\.(\d+)\.([a-f\d]{64})/.exec(sent.at(-1).html);
  const proposalAction = (action, version, token) => request('POST', '/appointment-proposal', { action, bookingId: movedTest.bookingId, version: Number(version), token });
  assert.ok((await proposalAction('view', proposalVersion, proposalToken)).ok);
  assert.equal((await actOn(movedTest, 'POST', '/postpone', { reason: 'weather', expectedVersion: 'stale' })).status, 409);
  assert.equal((await actOn(movedTest, 'POST', '/postpone', { reason: 'invalid' })).status, 400);
  const emailCount = sent.length;
  const { booking: paused, notification: notice } = await ok(actOn(movedTest, 'POST', '/postpone', { reason: 'weather', notes: 'Wind < limit' }));
  assert.equal(paused.status, 'awaiting-reschedule');
  assert.equal(paused.bookingId, movedTest.bookingId);
  assert.equal(paused.selectedDate, '');
  assert.equal(paused.selectedTime, '');
  assert.equal(paused.postponement.selectedDate, movedTest.selectedDate);
  assert.equal(paused.postponement.selectedTime, movedTest.selectedTime);
  assert.equal(paused.postponement.calendarEventId, priorEvent);
  assert.equal(paused.postponement.at, new Date(testNow).toISOString());
  assert.equal(paused.proposal.status, 'withdrawn');
  assert.equal(paused.proposalHistory.at(-1).version, offer.booking.proposal.version);
  assert.equal((await proposalAction('accept', proposalVersion, proposalToken)).status, 410);
  assert.equal(paused.calendarEventId, undefined);
  assert.equal(calendarWrites.at(-1).method, 'DELETE');
  assert.ok(!linkedEvents.has(priorEvent));
  assert.equal((await dayBusy(movedTest.selectedDate)).length, 0);
  for (const field of ['email', 'name', 'examFee', 'travelFeeCents', 'approvedLocation', 'aircraftMakeModel', 'scenario']) {
    assert.deepEqual(paused[field], beforePostponement[field]);
  }
  assert.deepEqual(paused.history.slice(0, beforePostponement.history.length), beforePostponement.history);
  assert.deepEqual(paused.communications.slice(0, beforePostponement.communications.length), beforePostponement.communications);
  assert.equal(notice.type, 'postponement');
  assert.equal(notice.status, 'accepted');
  assert.equal(sent.length, emailCount + 1);
  for (const text of ['due to weather', 'No replacement date has been set', 'do not need to submit a new booking request', 'https://dperyan.com/schedule', 'Wind &lt; limit']) assert.ok(sent.at(-1).html.includes(text), text);
  assert.equal(scenarioTask(paused), undefined);
  assert.equal((await actOn(paused, 'POST', '/send-reminder')).status, 409);
  assert.equal((await callScenario(paused, { action: 'preview', draft: draftScenario })).status, 409);
  assert.equal((await complete(paused.bookingId, 'satisfactory')).status, 409);
  assert.equal((await actOn(paused, 'PUT', '', { selectedDate: '2027-01-18' })).status, 409);
  calendarEvents = [{ id: 'fixture-conflict', start: { date: '2027-01-16' }, end: { date: '2027-01-17' } }];
  assert.equal((await actOn(paused, 'PUT', '', { status: 'confirmed', selectedDate: '2027-01-16', selectedTime: sample.selectedTime })).status, 409);
  calendarEvents = [];
  assert.ok((await ok(atAdmin('GET', '/bookings'))).bookings.some(b => b.bookingId === paused.bookingId && b.status === paused.status));
  const beforeQuietConfirmation = mailAttempts;
  const confirmedAgain = await ok(actOn(paused, 'PUT', '', { status: 'confirmed', selectedDate: '2027-01-19', selectedTime: movedTest.selectedTime, sendEmail: false }));
  assert.equal(confirmedAgain.booking.bookingId, paused.bookingId);
  assert.equal(confirmedAgain.booking.status, 'confirmed');
  assert.equal(linkedEvents.get(confirmedAgain.booking.calendarEventId).start.dateTime, bookingRange('2027-01-19', movedTest.selectedTime).start);
  assert.equal(confirmedAgain.notification.type, 'confirmation');
  assert.equal(confirmedAgain.notification.reason, 'Email was not requested.');
  assert.equal(mailAttempts, beforeQuietConfirmation);
  assert.equal(sent.length, emailCount + 1);
  assert.equal(scenarioTask(confirmedAgain.booking).due, '2027-01-09');
  assert.equal(scenarioTask(confirmedAgain.booking).needsReview, true, 'Flag the issued scenario rather than resending it.');

  const pendingWithEmail = makeScenarioBooking({ status: 'pending', selectedDate: '2027-01-25' });
  const firstConfirmed = (await ok(actOn(pendingWithEmail, 'PUT', '', { status: 'confirmed', sendEmail: true }))).booking;
  const pausedForEmail = (await ok(actOn(firstConfirmed, 'POST', '/postpone', { reason: 'weather', sendEmail: false }))).booking;
  assert.ok(!linkedEvents.has(firstConfirmed.calendarEventId));
  const eventsWhilePaused = linkedEvents.size;
  const confirmInput = { status: 'confirmed', selectedDate: '2027-01-26', selectedTime: '10:00 AM - 4:00 PM', sendEmail: true, expectedVersion: pausedForEmail.recordVersion };
  const existingKeys = [...records.keys()].filter(id => id.startsWith('booking_'));
  const beforeConfirmationAttempts = mailAttempts;
  const withEmail = await ok(actOn(pausedForEmail, 'PUT', '', confirmInput));
  const updated = withEmail.booking;
  assert.equal(withEmail.notification.type, 'confirmation');
  assert.equal(withEmail.notification.status, 'accepted');
  assert.equal(mailAttempts, beforeConfirmationAttempts + 1);
  assert.deepEqual(sent.at(-1), JSON.parse(JSON.stringify(renderAppointmentMail('confirmation', updated, { now: testNow }))));
  assert.match(sent.at(-1).html, /Appointment Confirmed.*Tuesday, January 26, 2027.*10:00 AM - 4:00 PM Eastern Time.*Practical Test Fee.*approximately 10 days.*please contact me directly.*Add to Google Calendar/);
  assert.ok(sent.at(-1).html.includes(preparationHref('/preparation/private-pilot')));
  assert.ok(sent.at(-1).html.includes(updated.location));
  assert.equal(updated.bookingId, pausedForEmail.bookingId);
  for (const field of ['postponement', 'approvedLocation', 'examFee', 'travelFeeCents']) assert.deepEqual(updated[field], pausedForEmail[field], field);
  assert.deepEqual(updated.communications.slice(0, pausedForEmail.communications.length), pausedForEmail.communications);
  assert.deepEqual(updated.history.slice(0, pausedForEmail.history.length), pausedForEmail.history);
  assert.equal(updated.calendarSync.status, 'synced');
  assert.equal(linkedEvents.get(updated.calendarEventId).start.dateTime, bookingRange(confirmInput.selectedDate, confirmInput.selectedTime).start);
  assert.equal(linkedEvents.size, eventsWhilePaused + 1);
  assert.equal(scenarioTask(updated).due, '2027-01-16');
  assert.equal(scenarioTask(updated).visibleFrom, '2027-01-14');
  const writesAfterConfirmation = calendarWrites.length;
  assert.equal((await actOn(pausedForEmail, 'PUT', '', confirmInput)).status, 409);
  assert.deepEqual([...records.keys()].filter(id => id.startsWith('booking_')), existingKeys);
  assert.equal(mailAttempts, beforeConfirmationAttempts + 1);
  assert.equal(calendarWrites.length, writesAfterConfirmation);
  assert.equal((await ok(actOn(updated, 'POST', '/send-reminder'))).notification.status, 'accepted');
  assert.match(sent.at(-1).html, /Appointment Reminder.*Tuesday, January 26, 2027/);

  const remotePending = makeScenarioBooking({ ...remoteSample, email: 'failed@example.test', status: 'pending', selectedDate: '2027-01-14', rtEligibilityVerified: true, zoomSentRevision: 1 });
  const remoteConfirmed = (await ok(actOn(remotePending, 'PUT', '', { status: 'confirmed', sendEmail: false }))).booking;
  failCalendarWrite = true;
  rejectApplicant = true;
  const failurePause = await ok(actOn(remoteConfirmed, 'POST', '/postpone', { reason: 'aircraft', sendEmail: true }));
  failCalendarWrite = false;
  rejectApplicant = false;
  assert.match(failurePause.calendarWarning, /old slot is still held/);
  assert.equal(failurePause.booking.calendarEventId, remoteConfirmed.calendarEventId);
  assert.equal(calendarIssue(failurePause.booking, testNow), 'active');
  assert.equal(failurePause.notification.status, 'failed');
  const resentPostponement = await ok(actOn(remoteConfirmed, 'POST', '/resend', { type: 'postponement', actionId: randomUUID() }));
  assert.equal(resentPostponement.notification.status, 'accepted');
  // Simulate a missing event in the feed before reconciliation. The storage hold remains.
  linkedEvents.delete(remoteConfirmed.calendarEventId);
  assert.equal((await dayBusy('2027-01-14')).length, 1);
  assert.equal((await actOn(remoteConfirmed, 'PUT', '', { status: 'confirmed', selectedDate: '2027-01-15', selectedTime: remoteSample.selectedTime })).status, 409);
  const retry = await ok(actOn(remoteConfirmed, 'POST', '/calendar-sync'));
  assert.equal(retry.calendarWarning, undefined);
  assert.equal(calendarIssue(retry.booking, testNow), undefined);
  assert.equal((await dayBusy('2027-01-14')).length, 0);
  assert.equal((await actOn(remoteConfirmed, 'PUT', '', { status: 'confirmed', selectedDate: '2027-01-15', selectedTime: remoteSample.selectedTime, rtEligibilityVerified: false })).status, 400);
  const remoteAgain = await ok(actOn(remoteConfirmed, 'PUT', '', { status: 'confirmed', selectedDate: '2027-01-15', selectedTime: remoteSample.selectedTime, sendEmail: true }));
  assert.equal(remoteAgain.booking.zoomLink, remoteSample.zoomLink);
  assert.notEqual(remoteAgain.booking.zoomSentRevision, remoteAgain.booking.revision);
  assert.match(sent.at(-1).subject, /^Appointment Confirmed/);

  const beforeQuietPostpone = mailAttempts;
  const beforeCancel = await ok(actOn(confirmedAgain.booking, 'POST', '/postpone', { reason: 'applicant', sendEmail: false }));
  assert.equal(mailAttempts, beforeQuietPostpone);
  const newOffer = await ok(actOn(beforeCancel.booking, 'POST', '/proposal', { action: 'send', actionId: randomUUID(),
    selectedDate: '2027-01-14', selectedTime: sample.selectedTime, approvedLocation: alternateSample.approvedLocation, examFee: '950', travelFeeCents: 15000 }));
  const [, newVersion, newToken] = /#booking_[\w-]+\.(\d+)\.([a-f\d]{64})/.exec(sent.at(-1).html);
  assert.ok((await proposalAction('accept', newVersion, newToken)).ok);
  assert.equal(records.get(paused.bookingId).status, 'awaiting-reschedule');
  assert.equal((await dayBusy('2027-01-14')).length, 0, 'An accepted proposal does not reserve the replacement.');
  const beforeQuietReconfirm = mailAttempts;
  const fromOffer = await ok(actOn(paused, 'PUT', '', { status: 'confirmed', applyProposal: true, proposalVersion: newOffer.booking.proposal.version, sendEmail: false }));
  assert.equal(mailAttempts, beforeQuietReconfirm);
  assert.equal(fromOffer.booking.selectedDate, '2027-01-14');
  assert.equal(fromOffer.booking.proposal.applied, true);
  await ok(actOn(fromOffer.booking, 'POST', '/postpone', { reason: 'other', sendEmail: false }));
  const cancelledPostponement = await ok(actOn(fromOffer.booking, 'PUT', '', { status: 'cancelled', sendEmail: false }));
  assert.equal(cancelledPostponement.booking.status, 'cancelled');
  assert.equal(cancelledPostponement.booking.closeType, 'cancellation');
  assert.equal(cancelledPostponement.booking.selectedDate, '');
  assert.equal((await actOn(fromOffer.booking, 'PUT', '', { status: 'confirmed', selectedDate: '2027-01-18', selectedTime: sample.selectedTime })).status, 409);
  testNow = undefined;
  }
  {
    testNow = Date.parse('2027-01-01T17:00:00Z');
    const change = (b, method, suffix, data) => atAdmin(method, `/bookings/${b.bookingId}${suffix}`,
      { ...data, expectedVersion: records.get(b.bookingId).recordVersion });
    const ok = async pending => {
      const response = await pending, payload = await response.json();
      assert.ok(response.ok, JSON.stringify(payload));
      return payload;
    };
    const mock = (fields = {}) => {
      const bookingId = `booking_${randomUUID()}`;
      const b = { ...sample, bookingId, status: 'pending', history: [], communications: [],
        selectedDate: '2027-03-09', selectedTime: '9:00 AM - 3:00 PM', recordVersion: randomUUID(), ...fields };
      records.set(bookingId, b);
      return b;
    };
    const correction = (b, fields) => change(b, 'PUT', '', { approveServiceCorrection: true, sendEmail: false, ...fields });
    const retest = { originalTestDate: '2026-12-20', retestCertificationType: 'pp-initial-asel', portionsRemaining: 'Selected flight tasks' };
    const pending = mock({ serviceType: 'pp-initial-asel', examFee: '950' });
    const beforeQuiet = mailAttempts;
    assert.equal((await correction(pending, { serviceType: 'retest-flight-only', examFee: '500' })).status, 400);
    const flight = (await ok(correction(pending, { ...retest, serviceType: 'retest-flight-only', examFee: '500' }))).booking;
    assert.equal(flight.bookingId, pending.bookingId);
    assert.equal(flight.originalSubmittedServiceType, 'pp-initial-asel');
    assert.equal(flight.serviceCorrections.at(-1).previousFee, '950');
    assert.equal(flight.serviceCorrections.at(-1).updatedFee, '500');
    assert.equal(flight.selectedTime, pending.selectedTime);
    const ground = (await ok(correction(flight, { serviceType: 'retest-ground-flight', examFee: '600' }))).booking;
    assert.equal(ground.retestCertificationType, 'pp-initial-asel');
    assert.equal(mailAttempts, beforeQuiet);
    const initial = mock({ serviceType: 'cp-initial-asel', examFee: '1000', approvedLocation: sample.approvedLocation });
    const confirmed = (await ok(change(initial, 'PUT', '', { status: 'confirmed', sendEmail: false }))).booking;
    const scenario = { basis: 'previous-scenario-basis', draft: { destination: 'LEB' } };
    records.set(confirmed.bookingId, { ...records.get(confirmed.bookingId), scenario, outcome: 'discontinued' });
    const eventId = confirmed.calendarEventId, eventCount = linkedEvents.size;
    const preserved = (await ok(correction(confirmed, { serviceType: 'cp-added-class', examFee: '1000' }))).booking;
    assert.equal(preserved.examFee, '1000');
    assert.equal(preserved.selectedTime, confirmed.selectedTime);
    assert.equal(preserved.calendarEventId, eventId);
    assert.equal(linkedEvents.size, eventCount);
    assert.match(linkedEvents.get(eventId).summary, /Commercial Pilot - Added Category or Class Rating/);
    assert.deepEqual(preserved.scenario, scenario);
    assert.equal(preserved.outcome, 'discontinued');
    assert.ok(preserved.history.some(row => row.action === 'Scenario Needs Review'));
    calendarEvents = [{ start: { dateTime: `${preserved.selectedDate}T15:00:00Z` }, end: { dateTime: `${preserved.selectedDate}T16:00:00Z` } }];
    assert.equal((await correction(preserved, { ...retest, serviceType: 'continuation', examFee: '250', selectedTime: '9:00 AM - 12:00 PM' })).status, 409);
    calendarEvents = [];
    const beforePause = mock({ serviceType: 'pp-initial-asel', examFee: '950', selectedDate: '2027-03-11' });
    const confirmedToPause = (await ok(change(beforePause, 'PUT', '', { status: 'confirmed', sendEmail: false }))).booking;
    const paused = (await ok(change(confirmedToPause, 'POST', '/postpone', { reason: 'weather', sendEmail: false }))).booking;
    const continued = (await ok(correction(paused, { ...retest, serviceType: 'continuation', examFee: '250' }))).booking;
    assert.equal(continued.status, 'awaiting-reschedule');
    assert.equal(continued.selectedDate, '');
    assert.deepEqual(continued.postponement, paused.postponement);
    const admin = mock({ serviceType: 'military', appointmentMode: 'remote', location: ZOOM_LOCATION, rtEligibilityVerified: true, examFee: '250' });
    assert.equal((await correction(admin, { serviceType: 'foreign', examFee: '200' })).status, 400);
    const correctedAdmin = (await ok(correction(admin, { serviceType: 'foreign', appointmentMode: 'in-person', examFee: String(load('scheduling.ts').getService('foreign').fee) }))).booking;
    assert.equal(correctedAdmin.rtEligibilityVerified, false);
    assert.equal(correctedAdmin.appointmentMode, 'in-person');
    assert.equal(mailAttempts, beforeQuiet);

    const alternate = mock({ serviceType: 'cp-initial-asel', examFee: '1000', selectedDate: '2027-03-10',
      approvedLocation: alternateSample.approvedLocation, location: alternateSample.location, travelFeeCents: alternateSample.travelFeeCents });
    records.set(alternate.bookingId, { ...alternate, status: 'confirmed' });
    assert.equal((await correction(alternate, { serviceType: 'cp-added-class', examFee: '850' })).status, 409);
    const send = { serviceType: 'cp-added-class', examFee: '850', action: 'send', actionId: randomUUID(), approveServiceCorrection: true };
    assert.equal((await change(alternate, 'POST', '/proposal', { ...send, sendEmail: false })).status, 409);
    const offer = (await ok(change(alternate, 'POST', '/proposal', { ...send, sendEmail: true }))).booking;
    assert.equal(offer.serviceType, 'cp-initial-asel');
    assert.match(sent.at(-1).html, /Added Category or Class Rating/);
    const [, version, token] = /#booking_[\w-]+\.(\d+)\.([a-f\d]{64})/.exec(sent.at(-1).html);
    assert.ok((await request('POST', '/appointment-proposal', { bookingId: alternate.bookingId, version: Number(version), token, action: 'accept' })).ok);
    const applied = (await ok(change(alternate, 'PUT', '', { applyProposal: true, proposalVersion: Number(version), sendEmail: false }))).booking;
    assert.equal(applied.serviceType, 'cp-added-class');
    assert.equal(applied.travelFeeCents, alternate.travelFeeCents);
    assert.equal(applied.proposal.applied, true);
    testNow = undefined;
  }
  if (process.env.DPE_PRINT_COMMUNICATIONS) {
    for (const [label, { subject, html }] of renders) {
      const text = html.replace(/<\/(?:p|h[12]|div)>/g, '\n\n').replace(/<br>/g, '\n').replace(/<[^>]+>/g, '')
        .replace(/&(amp|lt|gt|quot|#39);/g, (_, entity) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[entity]).trim();
      console.log(`\n--- ${label} ---\nSubject: ${subject}\n${text}`);
    }
  }
  const previewPath = process.env.DPE_CONFIRMATION_PREVIEW_PATH || process.env.DPE_PREVIEW_PATH;
  if (previewPath) {
    const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
    const examples = process.env.DPE_CONFIRMATION_PREVIEW_PATH ? renders.filter(([label]) => [
      'Private at WST', 'Instrument at GON', 'Commercial at Alternate Airport', 'Confirmed After Postponement With an Issued Scenario',
      'Practical Test Without a Required Scenario', 'In-Person Administrative',
    ].includes(label)) : sent.map((mail, index) => [`${index + 1}. ${mail.subject}`, mail]);
    const captures = examples.map(([label, mail]) => {
      const body = mail.html.replace(/(appointment-proposal#[^." ]+\.\d+\.)[a-f0-9]{64}/g, '$1OFFLINE-FICTIONAL-TOKEN');
      return `<details><summary>${esc(label)}</summary><p><b>Subject:</b> ${esc(mail.subject)}<br><b>From:</b> ${esc(mail.from)}<br><b>To:</b> ${esc(mail.to.join(', '))}<br><b>CC:</b> ${esc(mail.cc?.join(', ') || 'None')}<br><b>Reply-To:</b> ${esc(mail.reply_to || 'None')}</p><iframe loading="lazy" sandbox="" title="${esc(mail.subject)}" srcdoc="${esc(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><body>${body}</body>`)}"></iframe><details><summary>Original HTML</summary><pre>${esc(body)}</pre></details></details>`;
    });
    fs.writeFileSync(previewPath, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Appointment Email Previews</title><style>main{max-width:880px;margin:auto;padding:1rem;color:#152b32;font:16px/1.5 system-ui}details{padding:.75rem;border:1px solid #d5dcd7;border-radius:.5rem;margin:.75rem 0}summary{cursor:pointer}iframe{width:100%;height:580px;border:0;background:#faf9f5}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><main><h1>Appointment Email Previews</h1><p>${examples.length} fictional examples. No messages were sent. Any review links use an inert token. Links in sandboxed previews are for inspection only.</p>${captures.join('\n')}</main></html>`);
  }
  console.log(`Booking API regressions passed: full examiner lifecycle, proposals, scenario revisions, digest, outcome completion, historical location verification, and Calendar. ${sent.length} mocked email captures.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
