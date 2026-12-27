import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { adminCalendarBlocks, combinedBusy } from "./live-availability.ts";
import { easternDate, easternTime, getService, isDate } from "./scheduling.ts";
import { addCivilDays, dayPolicy, publishedDays, uniqueEasternTime } from './availability-policy.ts';
import { getAvailabilityPolicy } from './availability-storage.ts';
import { registerBookingOperations, safeBooking } from "./booking-operations.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { bookingPage } from "./booking-storage.ts";
import { activeNotice, getOperationsSettings } from "./operations-settings.ts";

const app = new Hono();
const API = '/make-server-e4d9f7d7';
const authClient = () => createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '');

function isBookingAdmin(user: { email?: string; app_metadata?: Record<string, unknown> }) {
  const emails = (Deno.env.get('DPE_ADMIN_EMAILS') ?? '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
  return user.app_metadata?.role === 'admin' || Boolean(user.email && emails.includes(user.email.toLowerCase()));
}

// Helper function to safely parse JSON
async function safeJsonParse(c: any) {
  try {
    const contentType = c.req.header('Content-Type') || '';
    if (!contentType.includes('application/json')) {
      return { error: 'Content-Type must be application/json', status: 400 as const };
    }
    
    const text = await c.req.text();
    if (!text || text.trim() === '') {
      return { error: 'Request body is empty', status: 400 as const };
    }
    
    const data = JSON.parse(text);
    return { data };
  } catch (error) {
    return { error: 'Invalid JSON in request body', status: 400 as const };
  }
}

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

app.use('*', async (c, next) => {
  const path = c.req.path.replace(/\/+$/, '');
  const bookings = `${API}/bookings`;
  const protectedRoute = ((path === bookings || path.startsWith(`${bookings}/`)) &&
    !(path === bookings && c.req.method === 'POST')) ||
    path === `${API}/create-admin` || path === `${API}/operations-settings` || path === `${API}/availability-settings`;
  if (!protectedRoute) return next();

  c.header('Cache-Control', 'private, no-store');
  c.header('X-Robots-Tag', 'noindex, nofollow');
  const token = /^Bearer (\S+)$/i.exec(c.req.header('Authorization') ?? '')?.[1];
  if (!token || token === Deno.env.get('SUPABASE_ANON_KEY')) return c.json({ error: 'Admin sign-in required.' }, 401);
  try {
    const { data, error } = await authClient().auth.getUser(token);
    if (error || !data.user) return c.json({ error: 'Admin sign-in required.' }, 401);
    if (!isBookingAdmin(data.user)) return c.json({ error: 'This account is not authorized to manage bookings.' }, 403);
  } catch {
    return c.json({ error: 'Could not verify the admin session.' }, 503);
  }
  return next();
});

// Health check endpoint
app.get("/make-server-e4d9f7d7/health", (c) => {
  return c.json({ status: "ok" });
});

// Create admin user endpoint (one-time setup)
app.post("/make-server-e4d9f7d7/create-admin", async (c) => {
  const parseResult = await safeJsonParse(c);
  if (parseResult.error) {
    return c.json({ error: parseResult.error }, parseResult.status);
  }
  
  const { email, password, name } = parseResult.data;
  
  if (!email || !password) {
    return c.json({ error: 'Email and password are required' }, 400);
  }

  // Import Supabase client
  const { createClient } = await import('npm:@supabase/supabase-js@2');
  
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  );

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    user_metadata: { name: name || 'Admin' },
    // Automatically confirm the user's email since an email server hasn't been configured.
    email_confirm: true
  });

  if (error) {
    return c.json({ error: error.message }, 400);
  }


  return c.json({ 
    success: true, 
    message: 'Admin user created successfully',
    userId: data.user.id
  });
});

// Admin login endpoint
app.post("/make-server-e4d9f7d7/admin-login", async (c) => {
  const parseResult = await safeJsonParse(c);
  if (parseResult.error) {
    return c.json({ error: parseResult.error }, parseResult.status);
  }
  
  const { email, password } = parseResult.data;
  
  if (!email || !password) {
    return c.json({ error: 'Email and password are required' }, 400);
  }

  // Import Supabase client
  const { createClient } = await import('npm:@supabase/supabase-js@2');
  
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_ANON_KEY') || '',
  );

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return c.json({ error: 'Invalid email or password' }, 401);
  }

  if (!data.session || !data.user || !isBookingAdmin(data.user)) return c.json({ error: 'This account is not authorized to manage bookings.' }, 403);


  return c.json({ 
    success: true, 
    session: data.session,
    user: data.user
  });
});

// Get all bookings
app.get("/make-server-e4d9f7d7/bookings", async (c) => {
  try {
    const after = c.req.query('after') || '';
    if (after && !/^booking_[a-zA-Z0-9_-]{4,100}$/.test(after)) return c.json({ error: 'Invalid page cursor.' }, 400);
    const page = await bookingPage(false, after);
    return c.json({ bookings: page.values.map(safeBooking), next: page.next });
  } catch {
    return c.json({ error: 'Failed to fetch bookings' }, 500);
  }
});

app.get(`${API}/bookings/calendar-blocks`, async (c) => {
  const from = c.req.query('from'), to = c.req.query('to');
  if (!isDate(from) || !isDate(to) || from >= to || Date.parse(to) - Date.parse(from) > 42 * 86400000) {
    return c.json({ error: 'Select an Eastern Time date range of up to 42 days.' }, 400);
  }
  try {
    return c.json({ blocks: await adminCalendarBlocks(new Date(easternTime(from)), new Date(easternTime(to))) });
  } catch {
    return c.json({ error: 'Google Calendar busy blocks are unavailable. Empty time is not verified availability.' }, 503);
  }
});

// Get all deleted bookings
app.get("/make-server-e4d9f7d7/bookings/deleted/all", async (c) => {
  try {
    const after = c.req.query('after') || '';
    if (after && !/^deleted_booking_[a-zA-Z0-9_-]{4,100}$/.test(after)) return c.json({ error: 'Invalid page cursor.' }, 400);
    const page = await bookingPage(true, after);
    return c.json({ bookings: page.values.map(safeBooking), next: page.next });
  } catch {
    return c.json({ error: 'Failed to fetch deleted bookings' }, 500);
  }
});

// Get busy times from Google Calendar
app.get("/make-server-e4d9f7d7/calendar/busy-times", async (c) => {
  c.header('Cache-Control', 'no-store');
  try {
    const serviceId = c.req.query('service');
    const service = getService(serviceId);
    if (serviceId !== undefined && !service) return c.json({ error: 'Choose a valid service.' }, 400);
    const settings = await getOperationsSettings();
    const now = new Date();
    const responseNotice = activeNotice(settings);
    const end = addCivilDays(easternDate(now), settings.bookingWindowDays + 1);
    const snapshot = await Promise.all([getAvailabilityPolicy(), combinedBusy(now, new Date(easternTime(end)))]).catch(() => null);
    const nextNoticeUpdate = settings.noticeEnabled ? [settings.startsAt, settings.endsAt].map(t => Date.parse(t))
      .filter(t => t > Date.now()).sort((a, b) => a - b)[0] : undefined;
    if (!snapshot) return c.json({ error: 'Live availability is temporarily unavailable.', responseNotice, nextNoticeUpdate }, 503);
    const [policy, busy] = snapshot;
    if (service) return c.json({ days: publishedDays(policy, service.hours, busy, now, settings.bookingWindowDays), responseNotice, nextNoticeUpdate });
    // Older clients can only display legacy hours. Give them anonymous busy
    // intervals for any configured closures, without publishing rule metadata.
    const busyTimes = [...busy];
    for (let day = easternDate(now); day < end; day = addCivilDays(day, 1)) {
      const { blocks, hours, constrained, audience } = dayPolicy(policy, day);
      busyTimes.push(...blocks);
      if (constrained) {
        const start = hours && audience === 'public' ? uniqueEasternTime(day, hours.start) : NaN;
        const finish = hours && audience === 'public' ? uniqueEasternTime(day, hours.end) : NaN;
        const midnight = new Date(easternTime(day)).toISOString();
        const next = new Date(easternTime(addCivilDays(day, 1))).toISOString();
        if (!(start < finish) || !hours?.start.endsWith(':00')) busyTimes.push({ start: midnight, end: next });
        else {
          if (Date.parse(midnight) < start) busyTimes.push({ start: midnight, end: new Date(start).toISOString() });
          busyTimes.push({ start: new Date(finish).toISOString(), end: next });
        }
      }
    }
    return c.json({ busyTimes: busyTimes.map(({ start, end }) => ({ start, end, summary: 'Busy' })), responseNotice, nextNoticeUpdate, bookingWindowDays: settings.bookingWindowDays });
  } catch {
    return c.json({ error: 'Live availability is temporarily unavailable.' }, 503);
  }
});

registerBookingOperations(app, API);
Deno.serve(app.fetch);
