// Runs against an in-memory DB and a fake Google Calendar. Never calls a live service.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto, randomUUID } = require('node:crypto');
const ts = require('typescript');
const root = 'supabase/functions/server/';

const records = new Map();
const sent = [];
const calendarWrites = [];
const linkedEvents = new Map();
let calendarEvents = [];
let calendarAvailable = true;
let failCalendarWrite = false;
let rejectSender = false;
let uncertainSend = false;
let leaseErrorCode = '';
let handler;
const leases = new Map();
const env = { SUPABASE_URL: 'https://db.example.test', SUPABASE_SERVICE_ROLE_KEY: 'fixture', SUPABASE_ANON_KEY: 'anon', DPE_ADMIN_EMAILS: 'admin@example.test', GOOGLE_CALENDAR_ID: 'fixture', GOOGLE_SERVICE_ACCOUNT_EMAIL: 'fixture', GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: 'fixture', RESEND_API_KEY: 'fixture' };
const store = {
  get: async key => structuredClone(records.get(key)),
  set: async (key, value) => records.set(key, structuredClone(value)),
  del: async key => records.delete(key),
  getByPrefix: async prefix => [...records.entries()].filter(([key]) => key.startsWith(prefix)).map(([, value]) => structuredClone(value)),
};
const mockFetch = async (input, options) => {
  const url = new URL(input);
  if (url.hostname === 'api.resend.com') {
    const envelope = JSON.parse(options.body);
    if (uncertainSend && envelope.to.includes('uncertain@example.test')) throw new Error('Synthetic provider timeout');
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
    calendarWrites.push({ method, id, body });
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
    exports, URL, URLSearchParams, TextEncoder, AbortSignal, crypto: webcrypto, fetch: mockFetch,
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
            eq(key, value) { filters.push(b => b[key.split('->>')[1]] === value); return this; },
            gte(key, value) { filters.push(b => b[key.split('->>')[1]] >= value); return this; },
            lte(key, value) { filters.push(b => b[key.split('->>')[1]] <= value); return this; },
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
const { applicantResource } = load('applicant-resources.ts');
const { easternDateTimeInput, easternTimestamp, parseEasternDeadline, PROPOSAL_VALIDITY_MS } = load('appointment-policy.ts');
assert.equal(parseEasternDeadline('2027-01-05T10:30'), Date.parse('2027-01-05T15:30Z'));
assert.equal(parseEasternDeadline('2027-07-05T10:30'), Date.parse('2027-07-05T14:30Z'));
assert.ok(Number.isNaN(parseEasternDeadline('2027-03-14T02:30')));
assert.ok(Number.isNaN(parseEasternDeadline('2027-11-07T01:30')));
assert.equal(easternDate(new Date('2026-08-04T03:30:00Z')), '2026-08-03');
assert.equal(bookingRange('2026-07-06', '9:00 AM - 3:00 PM').start, '2026-07-06T13:00:00.000Z');
assert.equal(bookingRange('2026-12-07', '9:00 AM - 3:00 PM').start, '2026-12-07T14:00:00.000Z');
const fixedNow = new Date('2026-07-05T16:00:00Z');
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
const request = (method, route, data, token = 'anon') => {
  const editing = method === 'PUT' && /^\/bookings\/booking_[^/]+(?:\/update-full)?$/.test(route);
  if (editing && data && !Object.hasOwn(data, 'expectedVersion')) {
    const b = records.get(route.split('/')[2]);
    if (b) data = { ...data, expectedVersion: b.recordVersion ?? `legacy:${b.updatedAt ?? b.createdAt ?? ''}:${b.revision ?? 0}` };
  }
  return handler(new Request(`http://localhost/make-server-e4d9f7d7${route}`, {
  method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(data && { body: JSON.stringify(data) }),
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
  assert.match(applicantMail('Appointment Confirmed').html, /conducted remotely via Zoom/);
  assert.doesNotMatch(applicantMail('Appointment Confirmed').html, /56 Airport Road|58 Airport Road|fixture-ftn/);
  const atAdmin = (method, route, data) => request(method, route, data, 'admin');
  let count = sent.length;
  assert.equal((await atAdmin('POST', `/bookings/${remoteId}/zoom`, { action: 'save', zoomLink: 'https://zoom.us/j/123456789', zoomInstructions: 'Have your materials ready.' })).status, 200);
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
  assert.match(applicantMail('Pending Appointment Request Updated').html, /not a confirmed appointment/);
  assert.equal((await atAdmin('PUT', `/bookings/${secondId}`, { status: 'cancelled' })).status, 200);
  assert.match(applicantMail('Appointment Request Declined').html, /not confirmed/);

  const dedupInput = { ...fixture, serviceType: 'pp-initial-asel', selectedDate: day4, selectedTime: '9:00 AM - 3:00 PM',
    requestId: randomUUID(), iacraFtn: 'fictional-ftn', aircraftMakeModel: 'Cessna 172S', requestedLocationChoice: 'alternate',
    requestedAirport: 'Fictional Regional Airport', notes: '<b>Fictional applicant note</b>' };
  count = sent.length;
  const submission = await Promise.all([request('POST', '/bookings', dedupInput), request('POST', '/bookings', dedupInput)]);
  assert.ok(submission.every(value => [200, 409].includes(value.status)) && submission.some(value => value.ok));
  const { bookingId: alternateId } = await submission.find(value => value.ok).json();
  assert.equal((await request('POST', '/bookings', dedupInput)).status, 200);
  assert.equal(sent.length, count + 2);
  assert.ok(sent.some(mail => mail.html.includes('&lt;b&gt;Fictional applicant note&lt;/b&gt;')));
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
  assert.match(sent.at(-1).html, /Proposal expires/);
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
  assert.equal((await act(changed, 'accept')).status, 200);
  const badCalendar = await atAdmin('POST', `${route}/send-reminder`);
  assert.equal(badCalendar.status, 409);
  rejectSender = true;
  failCalendarWrite = true;
  const confirmed = await atAdmin('PUT', route, { status: 'confirmed', applyProposal: true, proposalVersion: changed.version });
  assert.equal(confirmed.status, 200, await confirmed.clone().text());
  const result = await confirmed.json();
  assert.ok(result.warning);
  assert.ok(result.calendarWarning);
  assert.equal(result.booking.status, 'confirmed');
  assert.equal(result.booking.examFee, '975');
  assert.equal(result.booking.travelFeeCents, 15000);
  assert.equal(result.booking.communications.at(-1).status, 'fallback');
  assert.deepEqual(sent.at(-1).to, ['RyanGauthierDPE@gmail.com']);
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
      ...(index === 0 && { approvedLocation: { kind: 'GON', address: '100 Fictional Hangar Road', instructions: 'Meet at the named hangar.' } }) };
    const response = await atAdmin('PUT', `/bookings/${bookingId}`, data);
    assert.equal(response.status, 200, await response.clone().text());
    const confirmed = (await response.json()).booking;
    assert.equal(confirmed.status, 'confirmed');
    assert.match(confirmed.location, index === 0 ? /Groton/ : serviceType === 'foreign' ? /58 Airport Road/ : /56 Airport Road/);
    assert.doesNotMatch(sent.at(-1).html, /Travel fee|fixture-ftn|\$TBD/);
  }
  const past = { ...fixture, bookingId: 'booking_past_fixture', location: 'Historic Airport', examFee: '$125.00', status: 'confirmed', selectedDate: '2026-01-01' };
  const legacy = { ...past, bookingId: 'booking_legacy_fixture', selectedDate: bookingDays()[12], calendarEventId: 'legacy-calendar', travelFeeCents: 12300 };
  await store.set(past.bookingId, past);
  await store.set(legacy.bookingId, legacy);
  assert.equal((await atAdmin('POST', `/bookings/${past.bookingId}/send-reminder`)).status, 409);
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
    const failedMove = await atAdmin('DELETE', `${manualRoute}?version=${corrected.recordVersion}&sendEmail=true`);
    assert.equal(failedMove.status, 503);
    const message = (await failedMove.json()).error;
    assert.match(message, guidance);
    assert.match(message, /did not change the booking, send email, or update Google Calendar/);
    assert.doesNotMatch(message, /Internal fixture diagnostic/);
    assert.deepEqual(records.get(manualBooking.bookingId), beforeLockError);
    assert.equal(records.has(`deleted_${manualBooking.bookingId}`), false);
    assert.equal(sent.length, emailCount);
    assert.equal(calendarWrites.length, calendarCount);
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
  for (let i = 0; i < 205; i++) await store.set(`booking_page_${i}`, { ...past, bookingId: `booking_page_${i}` });
  const page = (await (await atAdmin('GET', '/bookings')).json());
  assert.equal(page.bookings.length, 200);
  assert.ok(page.next);
  const next = (await (await atAdmin('GET', `/bookings?after=${page.next}`)).json());
  assert.ok(next.bookings.length > 5);
  assert.ok(next.bookings.every(b => !page.bookings.some(first => first.bookingId === b.bookingId)));
  for (let i = 0; i < 205; i++) await store.del(`booking_page_${i}`);

  calendarAvailable = false;
  assert.equal((await request('GET', '/calendar/busy-times')).status, 503);
  assert.equal((await request('POST', '/bookings', { ...fixture, selectedDate: day4 })).status, 503);
  if (process.env.DPE_PREVIEW_PATH) {
    const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
    const captures = sent.map((mail, index) => {
      const body = mail.html.replace(/(appointment-proposal#[^." ]+\.\d+\.)[a-f0-9]{64}/g, '$1OFFLINE-FICTIONAL-TOKEN');
      return `<details><summary>${index + 1}. ${esc(mail.subject)}</summary><p><b>From:</b> ${esc(mail.from)}<br><b>To:</b> ${esc(mail.to.join(', '))}<br><b>CC:</b> ${esc(mail.cc?.join(', ') || 'None')}<br><b>Reply-To:</b> ${esc(mail.reply_to || 'None')}</p><iframe loading="lazy" sandbox="" title="${esc(mail.subject)}" srcdoc="${esc(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><body>${body}</body>`)}"></iframe><details><summary>Original HTML</summary><pre>${esc(body)}</pre></details></details>`;
    });
    fs.writeFileSync(process.env.DPE_PREVIEW_PATH, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Appointment Email Previews</title><style>main{max-width:880px;margin:auto;padding:1rem;color:#152b32;font:16px/1.5 system-ui}details{padding:.75rem;border:1px solid #d5dcd7;border-radius:.5rem;margin:.75rem 0}summary{cursor:pointer}iframe{width:100%;height:580px;border:0;background:#faf9f5}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><main><h1>Appointment Email Previews</h1><p>${sent.length} provider captures from fictional end-to-end scenarios. No messages were sent. Review links use an inert token. Links in sandboxed previews are for inspection only.</p>${captures.join('')}</main></html>`);
  }
  console.log(`Booking API regressions passed: appointment and proposal lifecycle, RT/Zoom, safeguards, fallback, feedback, and Calendar. ${sent.length} mocked email captures.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
