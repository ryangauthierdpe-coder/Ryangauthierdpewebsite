// Runs against an in-memory DB and a fake Google Calendar. Never calls a live service.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const root = 'supabase/functions/server/';

const records = new Map();
const sent = [];
const calendarWrites = [];
const linkedEvents = new Map();
let calendarEvents = [];
let calendarAvailable = true;
let handler;
const env = { SUPABASE_ANON_KEY: 'anon', DPE_ADMIN_EMAILS: 'admin@example.test', GOOGLE_CALENDAR_ID: 'fixture', GOOGLE_SERVICE_ACCOUNT_EMAIL: 'fixture', GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: 'fixture', RESEND_API_KEY: 'fixture' };
const store = {
  get: async key => records.get(key),
  set: async (key, value) => records.set(key, structuredClone(value)),
  getByPrefix: async prefix => [...records.entries()].filter(([key]) => key.startsWith(prefix)).map(([, value]) => structuredClone(value)),
};
const mockFetch = async (input, options) => {
  const url = new URL(input);
  if (url.hostname === 'api.resend.com') {
    sent.push(JSON.parse(options.body));
    return Response.json({ id: 'synthetic-email' });
  }
  if (url.hostname !== 'www.googleapis.com') throw new Error('Unexpected request to ' + url.hostname);
  if (!calendarAvailable) return Response.json({}, { status: 503 });
  const method = options.method ?? 'GET';
  if (method !== 'GET') {
    const id = method === 'POST' ? `synthetic-calendar-event-${calendarWrites.length}` : url.pathname.split('/').at(-1);
    const body = options.body ? JSON.parse(options.body) : undefined;
    calendarWrites.push({ method, id, body });
    if (method === 'DELETE') {
      linkedEvents.delete(id);
      return new Response(null, { status: 204 });
    }
    linkedEvents.set(id, body);
    return Response.json({ id });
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
    exports, URL, URLSearchParams, fetch: mockFetch,
    Deno: { env: { get: key => env[key] }, serve: fetch => { handler = fetch; } },
    console: { log() {}, warn() {}, error() {} },
    require: name => {
      if (name === './kv_store.tsx') return store;
      if (name === './google-auth.tsx') return { getGoogleAccessToken: async () => 'mock-token' };
      if (name === 'npm:@supabase/supabase-js@2') return { createClient: () => ({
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
const request = (method, route, data, token = 'anon') => handler(new Request(`http://localhost/make-server-e4d9f7d7${route}`, {
  method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(data && { body: JSON.stringify(data) }),
}));
const [day1, day2, day3, day4] = bookingDays();
const fixture = { name: 'Synthetic Applicant', email: 'applicant@example.test', phone: '555-0102', selectedDate: day2, selectedTime: '9:00 AM - 10:00 AM', serviceType: 'soe' };
const last = () => [...records.entries()].at(-1);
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
  assert.equal((await request('PUT', `/bookings/${remoteId}`, { status: 'confirmed', sendEmail: false }, 'admin')).status, 200);
  const remoteEvent = records.get(remoteId).calendarEventId;
  assert.ok(linkedEvents.has(remoteEvent), 'Confirmation should create a linked Google Calendar event even when email is skipped.');
  assert.equal(linkedEvents.get(remoteEvent).start.dateTime, `${day2}T09:00:00`);
  assert.equal(linkedEvents.get(remoteEvent).end.dateTime, `${day2}T10:00:00`);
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
  assert.equal((await request('PUT', `/bookings/${followId}`, { status: 'confirmed', selectedTime: '10:00 AM - 11:15 AM' }, 'admin')).status, 200);
  const exact = bookingRange(day3, '10:00 AM - 11:15 AM');
  const fmt = value => value.replace(/[-:]|\.\d{3}/g, '');
  assert.ok(sent.some(mail => mail.subject.startsWith('Appointment Confirmed') && mail.html.includes(`dates=${fmt(exact.start)}/${fmt(exact.end)}`)));
  assert.ok(applicantMail('Appointment Confirmed').html.includes(preparationHref('/preparation/instrument')));
  assert.equal((await request('POST', `/bookings/${followId}/send-reminder`, undefined, 'admin')).status, 200);
  assert.ok(applicantMail('Appointment Reminder').html.includes(preparationHref('/preparation/instrument')));
  assert.equal((await request('PUT', `/bookings/${remoteId}`, { selectedTime: '9:15 AM - 10:15 AM', sendEmail: true }, 'admin')).status, 200);
  assert.ok(applicantMail('Appointment Updated').html.includes(preparationHref('/#service-soe')));
  assert.equal(records.get(remoteId).calendarEventId, remoteEvent);
  assert.equal(linkedEvents.get(remoteEvent).start.dateTime, `${day2}T09:15:00`);
  assert.equal((await request('PUT', `/bookings/${remoteId}`, { status: 'cancelled', sendEmail: false }, 'admin')).status, 200);
  assert.ok(!linkedEvents.has(remoteEvent));
  assert.equal((await request('POST', '/bookings', fixture)).status, 200);
  calendarAvailable = false;
  assert.equal((await request('GET', '/calendar/busy-times')).status, 503);
  assert.equal((await request('POST', '/bookings', { ...fixture, selectedDate: day4 })).status, 503);
  assert.equal((await request('PUT', `/bookings/${secondId}`, { status: 'confirmed', selectedDate: day4, sendEmail: false }, 'admin')).status, 503);
  console.log('Booking API regressions passed: service resource mapping, applicant email links, admin access, privacy, pending requests, conflicts, RT, continuations, calendar synchronization, and fail-closed availability. All provider traffic was mocked.');
})().catch(error => { console.error(error); process.exitCode = 1; });
