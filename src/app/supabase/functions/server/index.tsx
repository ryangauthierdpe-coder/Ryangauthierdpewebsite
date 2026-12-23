import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
import { getGoogleAccessToken } from "./google-auth.tsx";
import { BAE_SERVICES, getBaeService, type BaeService } from "./bae-services.ts";
import { availableSlots, bookingDays, easternDate, FOLLOW_UP_TIME, getService, hasOpenTime, isAdministrative, isDate } from "./scheduling.ts";
import { combinedBusy, confirmationProblem } from "./live-availability.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const BOOKING_REPLY_TO = 'RyanGauthierDPE@gmail.com';

// Only use a single, plain mailbox from the booking record as a Reply-To.
// An invalid address must not prevent the internal notification from being sent.
function getApplicantReplyTo(value: unknown): string | undefined {
  if (typeof value !== 'string' || /[\r\n]/.test(value)) return undefined;
  const email = value.trim();
  const mailbox = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
  return email.length <= 254 && email.indexOf('@') <= 64 && mailbox.test(email) ? email : undefined;
}

// Service type labels mapping
const SERVICE_TYPE_LABELS: { [key: string]: string } = {
  'pp-initial-asel': 'Private Pilot - Airplane Single Engine Land (ASEL)',
  'pp-initial-amel': 'Private Pilot - Airplane Multiengine Land (AMEL)',
  'pp-added-class': 'Added Category or Class Rating',
  'ir-airplane': 'Instrument Rating - Airplane',
  'cp-initial-asel': 'Commercial Pilot - Airplane Single Engine Land (ASEL)',
  'cp-initial-amel': 'Commercial Pilot - Airplane Multiengine Land (AMEL)',
  'cp-added-class': 'Added Category or Class Rating',
  'retest-flight-only': 'Retest - Flight Portion Only',
  'retest-ground-flight': 'Retest - Ground and Flight Portion',
  'continuation': 'Continuation After Discontinuance',
  'foreign': 'Foreign Pilot',
  'military': 'Military Competency',
  'cfi-renewal': 'Flight Instructor Recent Experience / Renewal',
  'ground-instructor': 'Ground Instructor',
  ...Object.fromEntries(BAE_SERVICES.map(({ id, name }) => [id, name])),
  'atp': 'ATP Limitation Removals',
};

function formatBaeEmailDetails(service: BaeService) {
  return `<strong>Processing Fee:</strong> $${service.fee}<br>
    <strong>Appointment Options:</strong> ${service.appointment}${service.note ? `<br>${service.note}` : ''}`;
}

// Administrative service types — no flight, so no arrival/prepare/weather in confirmation emails
const ADMINISTRATIVE_SERVICE_TYPES = new Set([
  'foreign', 'military', 'cfi-renewal', 'ground-instructor',
  'sic', 'soe', 'atp', 'remote', 'night',
]);

const isAdministrativeService = (serviceType: string) => ADMINISTRATIVE_SERVICE_TYPES.has(serviceType);

const app = new Hono();
const API = '/make-server-e4d9f7d7';
const authClient = () => createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '');

function isBookingAdmin(user: { email?: string; app_metadata?: Record<string, unknown> }) {
  const emails = (Deno.env.get('DPE_ADMIN_EMAILS') ?? '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
  return user.app_metadata?.role === 'admin' || Boolean(user.email && emails.includes(user.email.toLowerCase()));
}

function activeResponseNotice() {
  const message = Deno.env.get('BOOKING_RESPONSE_NOTICE')?.trim();
  const until = Deno.env.get('BOOKING_RESPONSE_NOTICE_UNTIL')?.trim();
  if (!message || (until && (!Number.isFinite(Date.parse(until)) || Date.parse(until) <= Date.now()))) return null;
  return message;
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

async function saveAdminBooking(c: any, id: string, booking: any, check: boolean, ownEvent?: string) {
  if (check) {
    const problem = await confirmationProblem({ ...booking, bookingId: id }, ownEvent);
    if (problem) return c.json({ error: problem.error }, problem.status);
  }
  try {
    await kv.set(id, booking);
  } catch (error) {
    if (String(error).includes('DPE_BOOKING_OVERLAP')) return c.json({ error: 'Another booking has already been confirmed for that time.' }, 409);
    if (String(error).includes('DPE_BOOKING_INVALID_TIME')) return c.json({ error: 'Enter an explicit appointment start and end time.' }, 400);
    throw error;
  }
}

// Helper function to safely parse JSON
async function safeJsonParse(c: any) {
  try {
    const contentType = c.req.header('Content-Type') || '';
    if (!contentType.includes('application/json')) {
      return { error: 'Content-Type must be application/json', status: 400 };
    }
    
    const text = await c.req.text();
    if (!text || text.trim() === '') {
      return { error: 'Request body is empty', status: 400 };
    }
    
    const data = JSON.parse(text);
    return { data };
  } catch (error) {
    console.error('JSON parsing error:', error);
    return { error: 'Invalid JSON in request body', status: 400 };
  }
}

// Helper function to generate Google Calendar URL for email
function generateGoogleCalendarUrlForEmail(booking: any, formattedDate: string, serviceTypeLabel: string): string {
  // Parse the time to extract start hour
  const timeMatch = booking.selectedTime.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!timeMatch) {
    console.error('Failed to parse time:', booking.selectedTime);
    return '';
  }
  
  let startHour = parseInt(timeMatch[1]);
  const startMinutes = parseInt(timeMatch[2]);
  const period = timeMatch[3].toUpperCase();
  
  // Convert to 24-hour format
  if (period === 'PM' && startHour !== 12) {
    startHour += 12;
  } else if (period === 'AM' && startHour === 12) {
    startHour = 0;
  }
  
  // Parse duration from service type (default 6 hours)
  const SERVICE_DURATIONS: { [key: string]: number } = {
    'pp-initial-asel': 6,
    'pp-initial-amel': 6,
    'pp-added-class': 4,
    'ir-airplane': 6,
    'cp-initial-asel': 6,
    'cp-initial-amel': 6,
    'cp-added-class': 4,
    'retest-flight-only': 3,
    'retest-ground-flight': 5,
    'foreign': 1,
    'military': 1,
    'cfi-renewal': 1,
    'ground-instructor': 1,
    'sic': 1,
    'soe': 1,
    'atp': 1,
    'remote': 1,
    'night': 1,
  };
  
  const duration = SERVICE_DURATIONS[booking.serviceType] || 6;
  
  // Create datetime strings for Google Calendar
  // Google Calendar URLs expect UTC time, so we need to convert from Eastern Time
  const [year, month, day] = booking.selectedDate.split('-');
  
  // Create a Date object for the start time in Eastern Time
  // Note: month is 0-indexed in JavaScript Date
  const startDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day), startHour, startMinutes, 0);
  
  // Create end date by adding duration hours
  const endDate = new Date(startDate.getTime() + (duration * 60 * 60 * 1000));
  
  // Format as Google Calendar datetime strings (YYYYMMDDTHHmmssZ in UTC)
  const formatGoogleDateTime = (date: Date) => {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    const h = String(date.getUTCHours()).padStart(2, '0');
    const min = String(date.getUTCMinutes()).padStart(2, '0');
    const s = String(date.getUTCSeconds()).padStart(2, '0');
    return `${y}${m}${d}T${h}${min}${s}Z`;
  };
  
  const startDateTime = formatGoogleDateTime(startDate);
  const endDateTime = formatGoogleDateTime(endDate);
  
  const title = encodeURIComponent(`${serviceTypeLabel} - Checkride`);
  const details = encodeURIComponent(
    `Practical Test Appointment with Ryan Gauthier, DPE\\n\\n` +
    `Service: ${serviceTypeLabel}\\n` +
    `Applicant: ${booking.name}\\n` +
    `IACRA FTN: ${booking.iacraFtn}\\n` +
    `Aircraft: ${booking.aircraftMakeModel}\\n\\n` +
    `For questions, contact:\\n` +
    `Phone: 860-912-3283\\n` +
    `Email: RyanGauthierDPE@gmail.com`
  );
  const location = encodeURIComponent(booking.location || 'Westerly State Airport (WST), 56 Airport Road, Westerly, RI 02891');
  
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startDateTime}/${endDateTime}&details=${details}&location=${location}`;
}

// Enable logger
app.use('*', logger(console.log));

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
    path === `${API}/create-admin` || path === `${API}/calendar/create-event`;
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
    console.error('Error creating admin user:', error);
    return c.json({ error: error.message }, 400);
  }

  console.log('Admin user created successfully:', email);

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
    console.error('Error during admin login:', error);
    return c.json({ error: 'Invalid email or password' }, 401);
  }

  if (!data.session || !data.user || !isBookingAdmin(data.user)) return c.json({ error: 'This account is not authorized to manage bookings.' }, 403);

  console.log('Admin user logged in successfully:', email);

  return c.json({ 
    success: true, 
    session: data.session,
    user: data.user
  });
});

// Create a new booking
app.post("/make-server-e4d9f7d7/bookings", async (c) => {
  const parseResult = await safeJsonParse(c);
  if (parseResult.error) {
    return c.json({ error: parseResult.error }, parseResult.status);
  }
  
  const input = parseResult.data;
  const service = getService(input?.serviceType);
  if (!service) return c.json({ error: 'This service is not available for new bookings.' }, 400);
  const text = (key: string, limit = 180) => typeof input[key] === 'string' ? input[key].trim().slice(0, limit) : '';
  const admin = isAdministrative(service.id);
  const selectedDate = text('selectedDate');
  const appointmentMode = text('appointmentMode') || 'in-person';
  if (appointmentMode !== 'in-person' && !(appointmentMode === 'remote' && service.remote)) {
    return c.json({ error: 'Remote Technology is not available for this service.' }, 400);
  }
  const followUp = service.hours === undefined;
  const originalTestDate = text('originalTestDate');
  const retestCertificationType = text('retestCertificationType');
  const portionsRemaining = text('portionsRemaining', 600);
  const name = text('name');
  const email = getApplicantReplyTo(input.email);
  const phone = text('phone');
  const iacraFtn = text('iacraFtn');
  const aircraftMakeModel = admin ? '' : text('aircraftMakeModel');
  if (!name || !email || !phone || ((!admin || appointmentMode === 'remote') && !iacraFtn) || (!admin && !aircraftMakeModel)) {
    return c.json({ error: 'Please complete the contact and service-specific required fields.' }, 400);
  }
  if (appointmentMode === 'remote' && input.remoteIacraAcknowledged !== true) {
    return c.json({ error: 'Please acknowledge the IACRA and FAA requirements for Remote Technology.' }, 400);
  }
  if (followUp && (!isDate(originalTestDate) || originalTestDate > easternDate() ||
    !getService(retestCertificationType)?.hours || isAdministrative(retestCertificationType) || !portionsRemaining)) {
    return c.json({ error: 'Enter the original test date, certificate or rating, and portions remaining.' }, 400);
  }
  if (!bookingDays().includes(selectedDate)) return c.json({ error: 'Choose a date within the displayed booking window.' }, 400);
  try {
    const now = new Date();
    const busy = await combinedBusy(now, new Date(now.getTime() + 90 * 86400000));
    // A follow-up requests a preferred day only; its duration and exact time are reviewed by Ryan.
    const available = service.hours === undefined ? hasOpenTime(selectedDate, busy, now) :
      availableSlots(selectedDate, service.hours, busy, now).some(slot => slot.label === input.selectedTime);
    if (!available) {
      return c.json({ error: 'That appointment is no longer available. Refresh availability and choose again.' }, 409);
    }
  } catch {
    return c.json({ error: 'Live availability could not be verified. Please try again.' }, 503);
  }
  const bookingData = {
    serviceType: service.id, name, email, phone, iacraFtn, aircraftMakeModel, selectedDate,
    selectedTime: followUp ? FOLLOW_UP_TIME : text('selectedTime'), appointmentMode,
    ...(appointmentMode === 'remote' && { remoteIacraAcknowledged: true }),
    ...(service.fee !== undefined && { examFee: String(service.fee) }),
    ...(followUp && { originalTestDate, retestCertificationType, portionsRemaining }),
    notes: text('notes', 2000),
  };
  const requestDetails = [
    `Requested format: ${appointmentMode === 'remote' ? 'Remote Technology (pending eligibility review)' : 'In Person'}`,
    ...(followUp ? [
      `Original practical test: ${originalTestDate}`,
      `Certificate or rating: ${getService(retestCertificationType)?.name ?? ''}`,
      `Portions remaining: ${portionsRemaining}`,
      'Duration and fee will be confirmed after review.',
    ] : []),
  ].map(escapeHtml).join('<br>');

  // Generate unique booking ID
  const bookingId = `booking_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  // Create booking object with timestamp and status
  const baeService = getBaeService(bookingData?.serviceType);
  const booking = {
    ...bookingData,
    ...(baeService && { examFee: String(baeService.fee) }),
    bookingId,
    createdAt: new Date().toISOString(),
    status: 'pending'
  };
  
  // Save to database
  await kv.set(bookingId, booking);
  
  console.log('New booking created:', bookingId);
  
  // Send notification email to DPE (Ryan)
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  if (resendApiKey) {
    try {
      console.log('📧 Attempting to send notification email to DPE...');
      
      const formattedDate = new Date(booking.selectedDate).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      
      const serviceTypeLabel = SERVICE_TYPE_LABELS[booking.serviceType] || booking.serviceType;
      
      const dpeEmailHtml = `
        <h2>🔔 New Appointment Request</h2>
        <p>You have received a new appointment request from <strong>${escapeHtml(booking.name)}</strong>.</p>
        
        <h3>Appointment Details:</h3>
        <ul>
          <li><strong>Date:</strong> ${formattedDate}</li>
          <li><strong>Time:</strong> ${booking.selectedTime}</li>
          <li><strong>Service:</strong> ${serviceTypeLabel}</li>
        </ul>
        <p>${requestDetails}</p>
        
        <h3>Customer Information:</h3>
        <ul>
          <li><strong>Name:</strong> ${escapeHtml(booking.name)}</li>
          <li><strong>Email:</strong> ${booking.email}</li>
          <li><strong>Phone:</strong> ${escapeHtml(booking.phone)}</li>
          ${booking.iacraFtn ? `<li><strong>IACRA FTN:</strong> ${escapeHtml(booking.iacraFtn)}</li>` : ''}
          ${booking.aircraftMakeModel ? `<li><strong>Aircraft:</strong> ${escapeHtml(booking.aircraftMakeModel)}</li>` : ''}
        </ul>
        
        <p><strong>Booking ID:</strong> ${bookingId}</p>
        <p><strong>Status:</strong> Pending Confirmation</p>
        
        <hr style="margin: 20px 0; border: none; border-top: 2px solid #10b981;">
        
        <p>Please log in to your admin dashboard to confirm or manage this appointment:</p>
        <p><a href="https://dperyan.com/admin" style="background-color: #10b981; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Go to Admin Dashboard</a></p>
      `;
      
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'DPE Booking System <noreply@dperyan.com>',
          reply_to: getApplicantReplyTo(booking.email),
          to: ['ryangauthierdpe@gmail.com'],
          subject: `🔔 New Appointment Request - ${booking.name} on ${formattedDate}`,
          html: dpeEmailHtml,
        }),
      });
      
      const emailResult = await response.json();
      
      if (response.ok) {
        console.log('✅ Notification email sent to DPE for booking:', bookingId, 'Email ID:', emailResult.id);
      } else {
        console.error('❌ Failed to send notification email to DPE. Response:', emailResult);
        console.error('❌ Status:', response.status);
        console.error('❌ Full error details:', JSON.stringify(emailResult, null, 2));
        
        // If domain verification error, try fallback with resend.dev
        if (emailResult.statusCode === 403 && emailResult.message?.includes('not verified')) {
          console.log('⚠️  Attempting fallback with resend.dev domain...');
          try {
            const fallbackResponse = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${resendApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: 'DPE Booking System <noreply@resend.dev>',
                reply_to: getApplicantReplyTo(booking.email),
                to: ['ryangauthierdpe@gmail.com'],
                subject: `🔔 New Appointment Request - ${booking.name} on ${formattedDate}`,
                html: dpeEmailHtml,
              }),
            });
            
            const fallbackResult = await fallbackResponse.json();
            
            if (fallbackResponse.ok) {
              console.log('✅ Notification email sent via fallback for booking:', bookingId, 'Email ID:', fallbackResult.id);
            } else {
              console.error('❌ Fallback notification email also failed:', fallbackResult);
            }
          } catch (fallbackError) {
            console.error('❌ Error sending fallback notification email:', fallbackError);
          }
        }
      }
    } catch (emailError) {
      console.error('❌ Error sending notification email to DPE:', emailError);
      console.error('❌ Error details:', emailError instanceof Error ? emailError.message : String(emailError));
      // Don't fail the booking if email fails
    }

    // Send auto-reply to applicant confirming receipt of their request
    try {
      console.log('📧 Attempting to send auto-reply to applicant...');

      const formattedDate = new Date(booking.selectedDate).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      const serviceTypeLabel = SERVICE_TYPE_LABELS[booking.serviceType] || booking.serviceType;

      const applicantEmailHtml = `
        <p>Dear ${escapeHtml(booking.name)},</p>
        <p>Thank you for submitting your ${admin ? 'administrative service' : 'practical test appointment'} request. This email confirms receipt only; your appointment is not confirmed.</p>

        <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

        <h3>YOUR SUBMITTED REQUEST:</h3>
        <p>
          <strong>Name:</strong> ${escapeHtml(booking.name)}<br>
          <strong>Email:</strong> ${booking.email}<br>
          <strong>Phone:</strong> ${escapeHtml(booking.phone)}<br>
          ${booking.iacraFtn ? `<strong>IACRA FTN:</strong> ${escapeHtml(booking.iacraFtn)}<br>` : ''}
          ${booking.aircraftMakeModel ? `<strong>Aircraft Make/Model:</strong> ${escapeHtml(booking.aircraftMakeModel)}<br>` : ''}
          <strong>Service Type:</strong> ${serviceTypeLabel}<br>
          ${baeService ? `${formatBaeEmailDetails(baeService)}<br>` : ''}
          <strong>Requested Date:</strong> ${formattedDate}<br>
          <strong>Requested Time:</strong> ${booking.selectedTime}
        </p>
        <p>${requestDetails}</p>
        ${booking.notes ? `<p><strong>Notes:</strong><br>${escapeHtml(booking.notes).replace(/\n/g, '<br>')}</p>` : ''}

        <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

        <h3>⚠️ IMPORTANT - NEXT STEPS:</h3>
        <p><strong>Please watch for a confirmation email from Ryan Gauthier, DPE.</strong></p>

        <p>There are several scheduling factors to consider before final confirmation is provided. <strong>Please do not make any travel or logistical arrangements until you have received written confirmation via email that your ${baeService ? 'appointment' : 'practical test'} has been officially scheduled.</strong></p>

        <p>${activeResponseNotice() ? escapeHtml(activeResponseNotice()!) : 'If you do not receive a confirmation email within 24 hours, please email Ryan directly at <a href="mailto:RyanGauthierDPE@gmail.com">RyanGauthierDPE@gmail.com</a> to confirm receipt of your request.'}</p>

        <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

        <p>If you have any questions, please contact:</p>
        <p>
          <strong>Email:</strong> RyanGauthierDPE@gmail.com<br>
          <strong>Phone:</strong> 860-912-3283
        </p>

        <p style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; color: #666;">
          --<br>
          <strong>Ryan Gauthier</strong><br>
          Designated Pilot Examiner (DPE)<br>
          Boston FSDO: EA-61<br>
          Email: RyanGauthierDPE@gmail.com<br>
          Phone: 860-912-3283
        </p>
      `;

      const applicantResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Ryan Gauthier DPE <noreply@dperyan.com>',
          to: [booking.email],
          cc: ['ryangauthierdpe@gmail.com'],
          subject: 'Appointment Request Received - Please Read',
          reply_to: BOOKING_REPLY_TO,
          html: applicantEmailHtml,
        }),
      });

      const applicantResult = await applicantResponse.json();

      if (applicantResponse.ok) {
        console.log('✅ Auto-reply sent to applicant for booking:', bookingId);

        // Add history entry for auto-reply
        booking.history.push({
          timestamp: new Date().toISOString(),
          action: 'Auto-Reply Email Sent',
          details: `Request received confirmation sent to ${booking.email}`
        });
        await kv.set(bookingId, booking);
      } else {
        console.error('❌ Failed to send auto-reply to applicant:', applicantResult);
      }
    } catch (applicantEmailError) {
      console.error('❌ Error sending auto-reply to applicant:', applicantEmailError);
      // Don't fail the booking if email fails
    }
  } else {
    console.error('❌ RESEND_API_KEY not found - cannot send notification email to DPE');
  }
  
  return c.json({ 
    success: true, 
    bookingId,
    message: 'Booking created successfully' 
  });
});

// Get all bookings
app.get("/make-server-e4d9f7d7/bookings", async (c) => {
  try {
    const bookings = await kv.getByPrefix('booking_');
    
    // Sort by creation date (newest first)
    const sortedBookings = bookings.sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    
    return c.json({ bookings: sortedBookings });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    return c.json({ error: 'Failed to fetch bookings', details: error.message }, 500);
  }
});

// Get a specific booking by ID
app.get("/make-server-e4d9f7d7/bookings/:id", async (c) => {
  try {
    const bookingId = c.req.param('id');
    const booking = await kv.get(bookingId);
    
    if (!booking) {
      return c.json({ error: 'Booking not found' }, 404);
    }
    
    return c.json({ booking });
  } catch (error) {
    console.error('Error fetching booking:', error);
    return c.json({ error: 'Failed to fetch booking', details: error.message }, 500);
  }
});

// Create a manual booking (from admin portal)
app.post("/make-server-e4d9f7d7/bookings/manual", async (c) => {
  const parseResult = await safeJsonParse(c);
  if (parseResult.error) {
    return c.json({ error: parseResult.error }, parseResult.status);
  }
  
  const bookingData = parseResult.data;
  if (bookingData?.serviceType === 'atp') {
    return c.json({ error: 'ATP Limitation Removal is not available for new bookings.' }, 400);
  }
  
  // Generate unique booking ID
  const bookingId = `booking_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  // Create booking object with timestamp and status
  const baeService = getBaeService(bookingData?.serviceType);
  const booking = {
    ...bookingData,
    ...(baeService && { examFee: String(baeService.fee) }),
    bookingId,
    createdAt: new Date().toISOString(),
    status: 'pending', // Manual bookings start as pending, admin confirms them
    manuallyCreated: true
  };
  
  // Save to database
  await kv.set(bookingId, booking);
  
  console.log('Manual booking created:', bookingId);
  
  return c.json({ 
    success: true, 
    bookingId,
    booking 
  });
});

// Update booking status
app.put("/make-server-e4d9f7d7/bookings/:id", async (c) => {
  const parseResult = await safeJsonParse(c);
  if (parseResult.error) {
    return c.json({ error: parseResult.error }, parseResult.status);
  }
  
  const bookingId = c.req.param('id');
  const { status, location, selectedDate, selectedTime, notes, examFee, sendEmail = true } = parseResult.data;

  // Get existing booking
  const existingBooking = await kv.get(bookingId);
  if (!existingBooking) {
    return c.json({ error: 'Booking not found' }, 404);
  }

  // Validate status if provided
  const validStatuses = ['pending', 'confirmed', 'completed', 'cancelled'];
  if (status && !validStatuses.includes(status)) {
    return c.json({ error: 'Invalid status. Must be one of: pending, confirmed, completed, cancelled' }, 400);
  }

  // Check if date or time has changed
  const dateChanged = selectedDate && selectedDate !== existingBooking.selectedDate;
  const timeChanged = selectedTime && selectedTime !== existingBooking.selectedTime;
  const locationChanged = location && location !== existingBooking.location;

  // Check if status is changing
  const statusChanged = status && status !== existingBooking.status;
  const isChangingToConfirmed = statusChanged && status === 'confirmed';
  const isChangingToCancelled = statusChanged && status === 'cancelled';

  // Track changes for history
  const history = existingBooking.history || [];
  const changes = [];

  if (statusChanged) {
    changes.push(`Status changed from "${existingBooking.status}" to "${status}"`);
  }
  if (dateChanged) {
    changes.push(`Date changed to ${selectedDate}`);
  }
  if (timeChanged) {
    changes.push(`Time changed to ${selectedTime}`);
  }
  if (locationChanged) {
    changes.push(`Location updated`);
  }
  if (examFee !== undefined && examFee !== existingBooking.examFee) {
    changes.push(`Exam fee updated`);
  }

  if (changes.length > 0) {
    history.push({
      timestamp: new Date().toISOString(),
      action: 'Booking Updated',
      details: changes.join(', ')
    });
  }

  // Update booking with provided fields
  const updatedBooking = {
    ...existingBooking,
    ...(status && { status }),
    ...(location && { location }),
    ...(selectedDate && { selectedDate }),
    ...(selectedTime && { selectedTime }),
    ...(notes !== undefined && { notes }),
    ...(examFee !== undefined && { examFee }),
    history,
    updatedAt: new Date().toISOString()
  };

  const conflict = await saveAdminBooking(c, bookingId, updatedBooking,
    updatedBooking.status === 'confirmed' && Boolean(isChangingToConfirmed || dateChanged || timeChanged), existingBooking.calendarEventId);
  if (conflict) return conflict;

  console.log(`Booking ${bookingId} updated: ${changes.join(', ') || 'no changes'}`);

  // Send automatic confirmation email to customer if status is "confirmed"
  if (isChangingToConfirmed && sendEmail) {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    const calendarId = Deno.env.get('GOOGLE_CALENDAR_ID');
    const serviceAccountEmail = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
    const serviceAccountKey = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
    
    console.log('🔍 Environment Check:');
    console.log('  - RESEND_API_KEY:', resendApiKey ? '✅ Set' : '❌ Not Set');
    console.log('  - GOOGLE_CALENDAR_ID:', calendarId ? '✅ Set' : '❌ Not Set');
    console.log('  - GOOGLE_SERVICE_ACCOUNT_EMAIL:', serviceAccountEmail ? '✅ Set' : '❌ Not Set');
    console.log('  - GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY:', serviceAccountKey ? `✅ Set (${serviceAccountKey.length} chars)` : '❌ Not Set');
    
    // Create Google Calendar event using Service Account
    if (calendarId && serviceAccountEmail && serviceAccountKey) {
      console.log('🚀 All Google credentials available, proceeding with calendar event creation...');
      try {
        // Get OAuth access token using Service Account
        const accessToken = await getGoogleAccessToken(serviceAccountEmail, serviceAccountKey);
        
        console.log('✅ Successfully obtained Google access token');
        console.log('🔑 Access token (first 20 chars):', accessToken.substring(0, 20) + '...');
        
        // Parse the time range (e.g., "9:00 AM - 3:00 PM")
        // selectedTime could be just start time or a range
        let startTimeStr = updatedBooking.selectedTime;
        let endTimeStr = updatedBooking.selectedTime;
        
        if (updatedBooking.selectedTime.includes(' - ')) {
          const [start, end] = updatedBooking.selectedTime.split(' - ');
          startTimeStr = start.trim();
          endTimeStr = end.trim();
        }
        
        // Parse start time
        const startTimeParts = startTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
        if (!startTimeParts) {
          throw new Error('Invalid start time format');
        }
        
        let startHours = parseInt(startTimeParts[1]);
        const startMinutes = parseInt(startTimeParts[2]);
        const startPeriod = startTimeParts[3].toUpperCase();
        
        // Convert start time to 24-hour format
        if (startPeriod === 'PM' && startHours !== 12) {
          startHours += 12;
        } else if (startPeriod === 'AM' && startHours === 12) {
          startHours = 0;
        }
        
        // Create proper datetime string for start (YYYY-MM-DDTHH:mm:ss)
        const startTimeString = `${startHours.toString().padStart(2, '0')}:${startMinutes.toString().padStart(2, '0')}:00`;
        const dateTimeString = `${updatedBooking.selectedDate}T${startTimeString}`;
        
        // Parse end time
        const endTimeParts = endTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
        if (!endTimeParts) {
          throw new Error('Invalid end time format');
        }
        
        let endHours = parseInt(endTimeParts[1]);
        const endMinutes = parseInt(endTimeParts[2]);
        const endPeriod = endTimeParts[3].toUpperCase();
        
        // Convert end time to 24-hour format
        if (endPeriod === 'PM' && endHours !== 12) {
          endHours += 12;
        } else if (endPeriod === 'AM' && endHours === 12) {
          endHours = 0;
        }
        
        // Create proper datetime string for end
        const [year, month, day] = updatedBooking.selectedDate.split('-').map(Number);
        let endDay = day;
        let endMonth = month;
        let endYear = year;
        
        // Handle day overflow if end time is earlier than start time (next day)
        if (endHours < startHours) {
          endDay += 1;
          // Simple day overflow (not handling month/year overflow for simplicity)
        }
        
        const endTimeString = `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}:00`;
        const endDateTimeString = `${endYear}-${endMonth.toString().padStart(2, '0')}-${endDay.toString().padStart(2, '0')}T${endTimeString}`;
        
        const serviceTypeLabel = SERVICE_TYPE_LABELS[updatedBooking.serviceType] || updatedBooking.serviceType;
        
        const calendarEvent = {
          summary: `Checkride - ${updatedBooking.name}`,
          description: `PRACTICAL TEST APPOINTMENT\n\nApplicant: ${updatedBooking.name}\nEmail: ${updatedBooking.email}\nPhone: ${updatedBooking.phone}\nIACRA FTN: ${updatedBooking.iacraFtn}\nAircraft: ${updatedBooking.aircraftMakeModel}\n\nService: ${serviceTypeLabel}\nBooking ID: ${bookingId}`,
          location: updatedBooking.location || 'Westerly State Airport (WST), 56 Airport Road, Westerly, RI 02891',
          start: {
            dateTime: dateTimeString,
            timeZone: 'America/New_York',
          },
          end: {
            dateTime: endDateTimeString,
            timeZone: 'America/New_York',
          },
          reminders: {
            useDefault: false,
            overrides: [
              { method: 'email', minutes: 24 * 60 }, // 1 day before
              { method: 'popup', minutes: 60 }, // 1 hour before
            ],
          },
        };
        
        // Check if we should update existing event or create new one
        const shouldUpdateExistingEvent = updatedBooking.calendarEventId;
        const calendarUrl = shouldUpdateExistingEvent
          ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${updatedBooking.calendarEventId}`
          : `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
        const calendarMethod = shouldUpdateExistingEvent ? 'PATCH' : 'POST';
        
        console.log(`📅 ${shouldUpdateExistingEvent ? 'Updating existing' : 'Creating new'} Google Calendar event...`);
        if (shouldUpdateExistingEvent) {
          console.log(`  - Existing Event ID: ${updatedBooking.calendarEventId}`);
        }
        
        const calendarResponse = await fetch(
          calendarUrl,
          {
            method: calendarMethod,
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(calendarEvent),
          }
        );
        
        const calendarResult = await calendarResponse.json();
        
        if (calendarResponse.ok) {
          if (shouldUpdateExistingEvent) {
            console.log(`✅ Google Calendar event updated for booking ${bookingId}. Event ID: ${calendarResult.id}`);
          } else {
            console.log(`✅ Google Calendar event created for booking ${bookingId}. Event ID: ${calendarResult.id}`);
            
            // Save the calendar event ID to the booking for future reference (only for new events)
            updatedBooking.calendarEventId = calendarResult.id;
            await kv.set(bookingId, updatedBooking);
          }
        } else {
          console.error('❌ Failed to create/update Google Calendar event:', calendarResult);
          
          // If we tried to update but event not found (404 or 410), create a new one
          if (shouldUpdateExistingEvent && (calendarResponse.status === 404 || calendarResponse.status === 410)) {
            console.log(`⚠️ Calendar event not found (may have been deleted). Creating new event...`);
            
            try {
              const createResponse = await fetch(
                `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
                {
                  method: 'POST',
                  headers: {
                    'Authorization': `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify(calendarEvent),
                }
              );
              
              const createResult = await createResponse.json();
              
              if (createResponse.ok) {
                console.log(`✅ New Google Calendar event created for booking ${bookingId}. Event ID: ${createResult.id}`);
                
                // Save the new calendar event ID
                updatedBooking.calendarEventId = createResult.id;
                await kv.set(bookingId, updatedBooking);
              } else {
                console.error('❌ Failed to create new Google Calendar event:', createResult);
              }
            } catch (createError) {
              console.error('❌ Error creating new Google Calendar event:', createError);
            }
          }
        }
      } catch (calendarError) {
        console.error('❌ Error creating Google Calendar event:', calendarError);
        // Don't fail the confirmation if calendar creation fails
      }
    }
    
    if (resendApiKey) {
      try {
        const formattedDate = new Date(updatedBooking.selectedDate).toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
        
        const serviceTypeLabel = SERVICE_TYPE_LABELS[updatedBooking.serviceType] || updatedBooking.serviceType;
        
        // Use custom location if provided, otherwise default to Westerly State Airport
        const locationForEmail = updatedBooking.location || 'Westerly State Airport (WST) - 56 Airport Road, Westerly, RI 02891';
        
        // Extract just the start time from the selectedTime range (e.g., "9:00 AM - 11:30 AM" -> "9:00 AM")
        const startTimeOnly = updatedBooking.selectedTime.split(' - ')[0];
        
        // Determine arrival instructions based on location (not shown for admin services)
        const isAdmin = isAdministrativeService(updatedBooking.serviceType);
        let arrivalInstructionsHtml = '';
        const location = updatedBooking.location || '';

        if (!isAdmin) {
          if (location.includes('WST') || location.includes('Westerly')) {
            arrivalInstructionsHtml = `
            <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

            <h3>ARRIVAL INFORMATION:</h3>
            <p>Upon arrival at WST on the day of your practical test, please proceed to the Main Terminal building, where we will meet.</p>
            <p>Parking is available on the ramp directly in front of the terminal. Look for spaces marked with a "T" in the center of the ramp and park facing the terminal.</p>
            <p>Enter the building through the door on the left, which is marked "General Aviation." We will meet in the conference room located inside that entrance.</p>
            <p>If you have any difficulty finding the location, feel free to reach out.</p>
            `;
          } else if (location.includes('GON') || location.includes('Groton')) {
            arrivalInstructionsHtml = `
            <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

            <h3>ARRIVAL INFORMATION:</h3>
            <p>Upon arrival at GON on the day of your practical test, please proceed to the Main Terminal building - the brick building adjacent to the control tower.</p>
            <p>Upon landing, advise the Tower controller that you are "parking at Coastal Air to meet Ryan for a checkride." This will ensure they direct you to the correct location.</p>
            <p>Parking is available on the ramp at the base of the Control Tower. You will likely see several Cherokee aircraft parked on the ramp—please park alongside one of them, making sure not to park on the white vehicle lane.</p>
            <p>If you have any difficulty finding the location, feel free to reach out.</p>
            `;
          }
        }

        // Generate Google Calendar URL
        const calendarUrl = generateGoogleCalendarUrlForEmail(updatedBooking, formattedDate, serviceTypeLabel);
        const baeService = getBaeService(updatedBooking.serviceType);

        const confirmationEmailHtml = `
          <p>Dear ${updatedBooking.name},</p>
          <p>Great news! Your appointment with Ryan Gauthier, DPE has been <strong>confirmed</strong>.</p>

          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

          <h3>APPOINTMENT DETAILS:</h3>
          <p>
            <strong>Date:</strong> ${formattedDate}<br>
            <strong>Time:</strong> ${updatedBooking.selectedTime}<br>
            <strong>Location:</strong> ${locationForEmail}<br>
            <strong>Service Type:</strong> ${serviceTypeLabel}${updatedBooking.retestCertType ? `<br><strong>Retest For:</strong> ${updatedBooking.retestCertType}` : ''}<br>
            ${baeService ? formatBaeEmailDetails(baeService) : `<strong>Exam Fee:</strong> $${updatedBooking.examFee || 'TBD'}`}
          </p>

          <div style=\"text-align: center; margin: 20px 0;\">
            <a href=\"${calendarUrl}\" target=\"_blank\" rel=\"noopener noreferrer\" style=\"display: inline-block; background-color: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;\">
              📅 Add to Calendar
            </a>
            <p style=\"font-size: 12px; color: #666; margin-top: 8px;\">Click the button above to add this appointment to your personal calendar</p>
          </div>

          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

          <h3>APPLICANT INFORMATION:</h3>
          <p>
            <strong>Name:</strong> ${updatedBooking.name}<br>
            <strong>Email Address:</strong> ${updatedBooking.email}<br>
            <strong>Phone Number:</strong> ${updatedBooking.phone}<br>
            <strong>IACRA FTN:</strong> ${updatedBooking.iacraFtn}<br>
            <strong>Aircraft:</strong> ${updatedBooking.aircraftMakeModel}
          </p>
          <p>Please advise if any of this information is incorrect.</p>

          ${arrivalInstructionsHtml}

          ${!isAdmin ? `
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

          <h3>WHAT TO PREPARE:</h3>
          <p>Please visit <a href="http://www.DPERyan.com">www.DPERyan.com</a> and navigate to the Preparation page for important information to ensure you are fully prepared for your Practical Test.</p>

          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

          <h3>WEATHER:</h3>
          <p>We cannot begin the exam unless we have a reasonable expectation that we will be able to complete the exam, to include the flight. If you have any concerns that we will not be able to fly on the day of your practical test, please let me know in advance so that we may reschedule.</p>
          ` : ''}

          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">

          <p>If you need to reschedule or have any questions, please contact me:</p>
          <p>
            <strong>Phone:</strong> 860-912-3283<br>
            <strong>Email:</strong> RyanGauthierDPE@gmail.com
          </p>
          
          <p>I look forward to seeing you on ${formattedDate} at ${startTimeOnly}!</p>
          
          <p>All the best,</p>
          <p>Ryan</p>
          
          <div style=\\\"text-align: center; margin: 30px 0;\\\">
            <a href=\\\"${calendarUrl}\\\" target=\\\"_blank\\\" rel=\\\"noopener noreferrer\\\" style=\\\"display: inline-block; background-color: #10b981; color: white; padding: 8px 16px; text-decoration: none; border-radius: 4px; font-weight: 600; font-size: 13px;\\\">
              📅 Add to Calendar
            </a>
          </div>
          
          <p style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; color: #666;">
            --<br>
            <strong>Ryan Gauthier</strong><br>
            Designated Pilot Examiner (DPE)<br>
            Boston FSDO: EA-61<br>
            Email: RyanGauthierDPE@gmail.com<br>
            Phone: 860-912-3283
          </p>
        `;
        
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Ryan Gauthier DPE <noreply@dperyan.com>',
            to: [updatedBooking.email], // Send to the applicant
            cc: ['ryangauthierdpe@gmail.com'], // CC Ryan's email
            subject: `Appointment Confirmed - ${formattedDate} at ${updatedBooking.selectedTime}`,
            reply_to: BOOKING_REPLY_TO,
            html: confirmationEmailHtml,
          }),
        });
        
        const result = await response.json();
        
        if (response.ok) {
          console.log(`✅ Confirmation email sent to ${updatedBooking.email} for booking ${bookingId}`);
        } else {
          console.error('❌ Failed to send confirmation email:', result);
          
          // Check if it's a domain verification error
          if (result.statusCode === 403 && result.message?.includes('verify a domain')) {
            console.error('⚠️  RESEND DOMAIN VERIFICATION REQUIRED:');
            console.error('   1. Go to https://resend.com/domains');
            console.error('   2. Add and verify your domain (dperyan.com)');
            console.error('   3. Update the "from" email to use your verified domain (e.g., noreply@dperyan.com)');
            console.error('   📧 In the meantime, emails can only be sent to: ryangauthierdpe@gmail.com');
            
            // Send a copy to the DPE's email so they have the confirmation details
            try {
              const fallbackResponse = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${resendApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  from: 'Ryan Gauthier DPE <noreply@resend.dev>',
                  to: ['ryangauthierdpe@gmail.com'],
                  subject: `[COPY FOR YOUR RECORDS] Appointment Confirmed - ${updatedBooking.name} on ${formattedDate}`,
                  reply_to: getApplicantReplyTo(updatedBooking.email),
                  html: `
                    <p><strong>⚠️ Note:</strong> This is a copy of the confirmation email that should have been sent to ${updatedBooking.email}. 
                    Please forward this manually or contact the applicant directly.</p>
                    <hr style="margin: 20px 0;">
                    ${confirmationEmailHtml}
                  `,
                }),
              });
              
              if (fallbackResponse.ok) {
                console.log(`✅ Fallback email sent to ryangauthierdpe@gmail.com with confirmation details`);
              }
            } catch (fallbackError) {
              console.error('❌ Failed to send fallback email:', fallbackError);
            }
          }
        }
      } catch (emailError) {
        console.error('Error sending confirmation email:', emailError);
        // Don't fail the status update if email fails
      }
    }
  }
  
  // Delete Google Calendar event if status is changing to cancelled (regardless of sendEmail flag)
  if (isChangingToCancelled) {
    const calendarId = Deno.env.get('GOOGLE_CALENDAR_ID');
    const serviceAccountEmail = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
    const serviceAccountKey = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
    
    if (updatedBooking.calendarEventId && calendarId && serviceAccountEmail && serviceAccountKey) {
      try {
        console.log(`🗑️ Attempting to delete Google Calendar event: ${updatedBooking.calendarEventId}`);
        
        // Get OAuth access token using Service Account
        const accessToken = await getGoogleAccessToken(serviceAccountEmail, serviceAccountKey);
        
        const calendarResponse = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${updatedBooking.calendarEventId}`,
          {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        );
        
        if (calendarResponse.ok || calendarResponse.status === 204) {
          console.log(`✅ Google Calendar event deleted for booking ${bookingId}`);
          updatedBooking.calendarEventId = null; // Clear the event ID
          await kv.set(bookingId, updatedBooking);
        } else {
          const errorText = await calendarResponse.text();
          console.error('❌ Failed to delete Google Calendar event:', errorText);
        }
      } catch (calendarError) {
        console.error('❌ Error deleting Google Calendar event:', calendarError);
        // Don't fail the cancellation if calendar deletion fails
      }
    }
  }
  
  // Send automatic cancellation email to customer if status is "cancelled" and sendEmail is true
  if (isChangingToCancelled && sendEmail) {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    
    if (resendApiKey) {
      try {
        const formattedDate = new Date(updatedBooking.selectedDate).toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
        
        const cancellationEmailHtml = `
          <p>Dear ${updatedBooking.name},</p>
          <p>This email is to inform you that your appointment with Ryan Gauthier, DPE has been <strong>cancelled</strong>.</p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>CANCELLED APPOINTMENT DETAILS:</h3>
          <p>
            <strong>Date:</strong> ${formattedDate}<br>
            <strong>Time:</strong> ${updatedBooking.selectedTime}<br>
            <strong>Location:</strong> Westerly State Airport (WST) - 56 Airport Road, Westerly, RI 02891
          </p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>NEXT STEPS:</h3>
          <p>If you would like to reschedule your appointment, please contact me at your earliest convenience.</p>
          
          <p>
            <strong>Phone:</strong> 860-912-3283<br>
            <strong>Email:</strong> RyanGauthierDPE@gmail.com<br>
            <strong>Website:</strong> <a href="http://www.DPERyan.com">www.DPERyan.com</a>
          </p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <p>If you have any questions about this cancellation or would like to discuss rescheduling, please don't hesitate to reach out.</p>
          
          <p>All the best,</p>
          <p>Ryan</p>
          
          <p style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; color: #666;">
            --<br>
            <strong>Ryan Gauthier</strong><br>
            Designated Pilot Examiner (DPE)<br>
            Boston FSDO: EA-61<br>
            Email: RyanGauthierDPE@gmail.com<br>
            Phone: 860-912-3283
          </p>
        `;
        
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Ryan Gauthier DPE <noreply@dperyan.com>',
            to: [updatedBooking.email], // Send to the applicant
            cc: ['ryangauthierdpe@gmail.com'], // CC Ryan's email
            subject: `Appointment Cancelled - ${formattedDate}`,
            reply_to: BOOKING_REPLY_TO,
            html: cancellationEmailHtml,
          }),
        });
        
        const result = await response.json();
        
        if (response.ok) {
          console.log(`✅ Cancellation email sent to ${updatedBooking.email} for booking ${bookingId}`);
        } else {
          console.error('❌ Failed to send cancellation email:', result);
          
          // Check if it's a domain verification error
          if (result.statusCode === 403 && result.message?.includes('verify a domain')) {
            console.error('⚠️  RESEND DOMAIN VERIFICATION REQUIRED:');
            console.error('   1. Go to https://resend.com/domains');
            console.error('   2. Add and verify your domain (dperyan.com)');
            console.error('   3. Update the "from" email to use your verified domain (e.g., noreply@dperyan.com)');
            console.error('   📧 In the meantime, emails can only be sent to: ryangauthierdpe@gmail.com');
            
            // Send a copy to the DPE's email so they have the cancellation details
            try {
              const fallbackResponse = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${resendApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  from: 'Ryan Gauthier DPE <noreply@resend.dev>',
                  to: ['ryangauthierdpe@gmail.com'],
                  subject: `[COPY FOR YOUR RECORDS] Appointment Cancelled - ${updatedBooking.name} on ${formattedDate}`,
                  reply_to: getApplicantReplyTo(updatedBooking.email),
                  html: `
                    <p><strong>⚠️ Note:</strong> This is a copy of the cancellation email that should have been sent to ${updatedBooking.email}. 
                    Please forward this manually or contact the applicant directly.</p>
                    <hr style="margin: 20px 0;">
                    ${cancellationEmailHtml}
                  `,
                }),
              });
              
              if (fallbackResponse.ok) {
                console.log(`✅ Fallback cancellation email sent to ryangauthierdpe@gmail.com`);
              }
            } catch (fallbackError) {
              console.error('❌ Failed to send fallback cancellation email:', fallbackError);
            }
          }
        }
      } catch (emailError) {
        console.error('Error sending cancellation email:', emailError);
        // Don't fail the status update if email fails
      }
    }
  }
  
  // Update Google Calendar event if date, time, or location changed (regardless of sendEmail flag)
  if ((dateChanged || timeChanged || locationChanged) && !isChangingToConfirmed && !isChangingToCancelled) {
    const calendarId = Deno.env.get('GOOGLE_CALENDAR_ID');
    const serviceAccountEmail = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
    const serviceAccountKey = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
    
    if (updatedBooking.calendarEventId && calendarId && serviceAccountEmail && serviceAccountKey) {
      try {
        console.log(`📅 Updating Google Calendar event: ${updatedBooking.calendarEventId}`);
        
        // Get OAuth access token using Service Account
        const accessToken = await getGoogleAccessToken(serviceAccountEmail, serviceAccountKey);
        
        // Parse the time range
        let startTimeStr = updatedBooking.selectedTime;
        let endTimeStr = updatedBooking.selectedTime;
        
        if (updatedBooking.selectedTime.includes(' - ')) {
          const [start, end] = updatedBooking.selectedTime.split(' - ');
          startTimeStr = start.trim();
          endTimeStr = end.trim();
        }
        
        // Parse start time
        const startTimeParts = startTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
        if (startTimeParts) {
          let startHours = parseInt(startTimeParts[1]);
          const startMinutes = parseInt(startTimeParts[2]);
          const startPeriod = startTimeParts[3].toUpperCase();
          
          if (startPeriod === 'PM' && startHours !== 12) {
            startHours += 12;
          } else if (startPeriod === 'AM' && startHours === 12) {
            startHours = 0;
          }
          
          const startTimeString = `${startHours.toString().padStart(2, '0')}:${startMinutes.toString().padStart(2, '0')}:00`;
          const dateTimeString = `${updatedBooking.selectedDate}T${startTimeString}`;
          
          // Parse end time
          const endTimeParts = endTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
          if (endTimeParts) {
            let endHours = parseInt(endTimeParts[1]);
            const endMinutes = parseInt(endTimeParts[2]);
            const endPeriod = endTimeParts[3].toUpperCase();
            
            if (endPeriod === 'PM' && endHours !== 12) {
              endHours += 12;
            } else if (endPeriod === 'AM' && endHours === 12) {
              endHours = 0;
            }
            
            const [year, month, day] = updatedBooking.selectedDate.split('-').map(Number);
            let endDay = day;
            let endMonth = month;
            let endYear = year;
            
            if (endHours < startHours) {
              endDay += 1;
            }
            
            const endTimeString = `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}:00`;
            const endDateTimeString = `${endYear}-${endMonth.toString().padStart(2, '0')}-${endDay.toString().padStart(2, '0')}T${endTimeString}`;
            
            const serviceTypeLabel = SERVICE_TYPE_LABELS[updatedBooking.serviceType] || updatedBooking.serviceType;
            
            const updatedCalendarEvent = {
              summary: `Checkride - ${updatedBooking.name}`,
              description: `PRACTICAL TEST APPOINTMENT\n\nApplicant: ${updatedBooking.name}\nEmail: ${updatedBooking.email}\nPhone: ${updatedBooking.phone}\nIACRA FTN: ${updatedBooking.iacraFtn}\nAircraft: ${updatedBooking.aircraftMakeModel}\n\nService: ${serviceTypeLabel}\nBooking ID: ${bookingId}`,
              location: updatedBooking.location || 'Westerly State Airport (WST), 56 Airport Road, Westerly, RI 02891',
              start: {
                dateTime: dateTimeString,
                timeZone: 'America/New_York',
              },
              end: {
                dateTime: endDateTimeString,
                timeZone: 'America/New_York',
              },
            };
            
            const calendarResponse = await fetch(
              `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${updatedBooking.calendarEventId}`,
              {
                method: 'PATCH',
                headers: {
                  'Authorization': `Bearer ${accessToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(updatedCalendarEvent),
              }
            );
            
            if (calendarResponse.ok) {
              console.log(`✅ Google Calendar event updated for booking ${bookingId}`);
            } else {
              const errorText = await calendarResponse.text();
              console.error('❌ Failed to update Google Calendar event:', errorText);
              
              // If event not found (404), create a new one
              if (calendarResponse.status === 404 || calendarResponse.status === 410) {
                console.log(`⚠️ Calendar event not found (may have been deleted). Creating new event...`);
                
                const createResponse = await fetch(
                  `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
                  {
                    method: 'POST',
                    headers: {
                      'Authorization': `Bearer ${accessToken}`,
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(updatedCalendarEvent),
                  }
                );
                
                if (createResponse.ok) {
                  const newEvent = await createResponse.json();
                  console.log(`✅ New Google Calendar event created for booking ${bookingId}. Event ID: ${newEvent.id}`);
                  
                  // Save the new calendar event ID
                  updatedBooking.calendarEventId = newEvent.id;
                  await kv.set(bookingId, updatedBooking);
                } else {
                  const createErrorText = await createResponse.text();
                  console.error('❌ Failed to create new Google Calendar event:', createErrorText);
                }
              }
            }
          }
        }
      } catch (calendarError) {
        console.error('❌ Error updating Google Calendar event:', calendarError);
      }
    } else if (!updatedBooking.calendarEventId && calendarId && serviceAccountEmail && serviceAccountKey) {
      // No calendar event exists - create a new one
      try {
        console.log(`📅 No calendar event exists. Creating new Google Calendar event for booking ${bookingId}...`);
        
        // Get OAuth access token using Service Account
        const accessToken = await getGoogleAccessToken(serviceAccountEmail, serviceAccountKey);
        
        // Parse the time range
        let startTimeStr = updatedBooking.selectedTime;
        let endTimeStr = updatedBooking.selectedTime;
        
        if (updatedBooking.selectedTime.includes(' - ')) {
          const [start, end] = updatedBooking.selectedTime.split(' - ');
          startTimeStr = start.trim();
          endTimeStr = end.trim();
        }
        
        // Parse start time
        const startTimeParts = startTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
        if (startTimeParts) {
          let startHours = parseInt(startTimeParts[1]);
          const startMinutes = parseInt(startTimeParts[2]);
          const startPeriod = startTimeParts[3].toUpperCase();
          
          if (startPeriod === 'PM' && startHours !== 12) {
            startHours += 12;
          } else if (startPeriod === 'AM' && startHours === 12) {
            startHours = 0;
          }
          
          const startTimeString = `${startHours.toString().padStart(2, '0')}:${startMinutes.toString().padStart(2, '0')}:00`;
          const dateTimeString = `${updatedBooking.selectedDate}T${startTimeString}`;
          
          // Parse end time
          const endTimeParts = endTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
          if (endTimeParts) {
            let endHours = parseInt(endTimeParts[1]);
            const endMinutes = parseInt(endTimeParts[2]);
            const endPeriod = endTimeParts[3].toUpperCase();
            
            if (endPeriod === 'PM' && endHours !== 12) {
              endHours += 12;
            } else if (endPeriod === 'AM' && endHours === 12) {
              endHours = 0;
            }
            
            const [year, month, day] = updatedBooking.selectedDate.split('-').map(Number);
            let endDay = day;
            let endMonth = month;
            let endYear = year;
            
            if (endHours < startHours) {
              endDay += 1;
            }
            
            const endTimeString = `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}:00`;
            const endDateTimeString = `${endYear}-${endMonth.toString().padStart(2, '0')}-${endDay.toString().padStart(2, '0')}T${endTimeString}`;
            
            const serviceTypeLabel = SERVICE_TYPE_LABELS[updatedBooking.serviceType] || updatedBooking.serviceType;
            
            const newCalendarEvent = {
              summary: `Checkride - ${updatedBooking.name}`,
              description: `PRACTICAL TEST APPOINTMENT\n\nApplicant: ${updatedBooking.name}\nEmail: ${updatedBooking.email}\nPhone: ${updatedBooking.phone}\nIACRA FTN: ${updatedBooking.iacraFtn}\nAircraft: ${updatedBooking.aircraftMakeModel}\n\nService: ${serviceTypeLabel}\nBooking ID: ${bookingId}`,
              location: updatedBooking.location || 'Westerly State Airport (WST), 56 Airport Road, Westerly, RI 02891',
              start: {
                dateTime: dateTimeString,
                timeZone: 'America/New_York',
              },
              end: {
                dateTime: endDateTimeString,
                timeZone: 'America/New_York',
              },
            };
            
            const createResponse = await fetch(
              `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
              {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${accessToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(newCalendarEvent),
              }
            );
            
            if (createResponse.ok) {
              const newEvent = await createResponse.json();
              console.log(`✅ New Google Calendar event created for booking ${bookingId}. Event ID: ${newEvent.id}`);
              
              // Save the new calendar event ID
              updatedBooking.calendarEventId = newEvent.id;
              await kv.set(bookingId, updatedBooking);
            } else {
              const errorText = await createResponse.text();
              console.error('❌ Failed to create new Google Calendar event:', errorText);
            }
          }
        }
      } catch (calendarError) {
        console.error('❌ Error creating Google Calendar event:', calendarError);
      }
    }
  }
  
  // Send "appointment updated" email if date, time, or location changed (and sendEmail is true)
  if ((dateChanged || timeChanged || locationChanged) && !isChangingToConfirmed && !isChangingToCancelled && sendEmail) {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    
    if (resendApiKey) {
      try {
        const formattedDate = new Date(updatedBooking.selectedDate).toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
        
        const serviceTypeLabel = SERVICE_TYPE_LABELS[updatedBooking.serviceType] || updatedBooking.serviceType;
        const locationForEmail = updatedBooking.location || 'Westerly State Airport (WST) - 56 Airport Road, Westerly, RI 02891';
        
        // Extract just the start time from the selectedTime range (e.g., "9:00 AM - 11:30 AM" -> "9:00 AM")
        const startTimeOnly = updatedBooking.selectedTime.split(' - ')[0];
        
        // Highlight style for changed fields
        const highlightStyle = 'background-color: #fef3c7; padding: 2px 6px; border-radius: 3px; font-weight: bold;';
        
        const updateEmailHtml = `
          <p>Dear ${updatedBooking.name},</p>
          <p>This email is to inform you that your appointment with Ryan Gauthier, DPE has been <strong>updated</strong>.</p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>UPDATED APPOINTMENT DETAILS:</h3>
          <p>
            <strong>Service:</strong> ${serviceTypeLabel}<br>
            <strong>Date:</strong> ${dateChanged ? `<span style="${highlightStyle}">${formattedDate}</span>` : formattedDate}<br>
            <strong>Time:</strong> ${timeChanged ? `<span style="${highlightStyle}">${updatedBooking.selectedTime}</span>` : updatedBooking.selectedTime}<br>
            <strong>Location:</strong> ${locationChanged ? `<span style="${highlightStyle}">${locationForEmail}</span>` : locationForEmail}
          </p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>APPLICANT INFORMATION:</h3>
          <p>
            <strong>Name:</strong> ${updatedBooking.name}<br>
            <strong>Email Address:</strong> ${updatedBooking.email}<br>
            <strong>Phone Number:</strong> ${updatedBooking.phone}<br>
            <strong>IACRA FTN:</strong> ${updatedBooking.iacraFtn}<br>
            <strong>Aircraft:</strong> ${updatedBooking.aircraftMakeModel}
          </p>
          <p>Please advise if any of this information is incorrect.</p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>WHAT TO PREPARE:</h3>
          <p>Please visit <a href="http://www.DPERyan.com">www.DPERyan.com</a> and navigate to the Preparation page for important information to ensure you are fully prepared for your Practical Test.</p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <p>If you have any questions about this change or need to discuss further modifications, please contact me:</p>
          <p>
            <strong>Phone:</strong> 860-912-3283<br>
            <strong>Email:</strong> RyanGauthierDPE@gmail.com
          </p>
          
          <p>I look forward to seeing you on ${formattedDate} at ${startTimeOnly}!</p>
          
          <p>All the best,</p>
          <p>Ryan</p>
          
          <p style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; color: #666;">
            --<br>
            <strong>Ryan Gauthier</strong><br>
            Designated Pilot Examiner (DPE)<br>
            Boston FSDO: EA-61<br>
            Email: RyanGauthierDPE@gmail.com<br>
            Phone: 860-912-3283
          </p>
        `;
        
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Ryan Gauthier DPE <noreply@dperyan.com>',
            to: [updatedBooking.email],
            cc: ['ryangauthierdpe@gmail.com'],
            subject: `Appointment Updated - ${formattedDate}`,
            reply_to: BOOKING_REPLY_TO,
            html: updateEmailHtml,
          }),
        });
        
        const result = await response.json();
        
        if (response.ok) {
          console.log(`✅ Appointment update email sent to ${updatedBooking.email} for booking ${bookingId}`);
        } else {
          console.error('❌ Failed to send appointment update email:', result);
          
          // Fallback if domain verification error
          if (result.statusCode === 403 && result.message?.includes('verify a domain')) {
            try {
              const fallbackResponse = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${resendApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  from: 'Ryan Gauthier DPE <noreply@resend.dev>',
                  to: ['ryangauthierdpe@gmail.com'],
                  subject: `[COPY FOR YOUR RECORDS] Appointment Updated - ${updatedBooking.name} on ${formattedDate}`,
                  reply_to: getApplicantReplyTo(updatedBooking.email),
                  html: `
                    <p><strong>⚠️ Note:</strong> This is a copy of the update email that should have been sent to ${updatedBooking.email}. 
                    Please forward this manually or contact the applicant directly.</p>
                    <hr style="margin: 20px 0;">
                    ${updateEmailHtml}
                  `,
                }),
              });
              
              if (fallbackResponse.ok) {
                console.log(`✅ Fallback appointment update email sent to ryangauthierdpe@gmail.com`);
              }
            } catch (fallbackError) {
              console.error('❌ Failed to send fallback appointment update email:', fallbackError);
            }
          }
        }
      } catch (emailError) {
        console.error('Error sending appointment update email:', emailError);
      }
    }
  }
  
  // FINAL CHECK: If booking is confirmed but has no calendar event, create one now
  // This catches cases where the calendar event was manually deleted or never created
  if (updatedBooking.status === 'confirmed' && !updatedBooking.calendarEventId) {
    const calendarId = Deno.env.get('GOOGLE_CALENDAR_ID');
    const serviceAccountEmail = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
    const serviceAccountKey = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
    
    if (calendarId && serviceAccountEmail && serviceAccountKey) {
      try {
        console.log(`📅 Confirmed booking ${bookingId} is missing calendar event. Creating now...`);
        
        // Get OAuth access token using Service Account
        const accessToken = await getGoogleAccessToken(serviceAccountEmail, serviceAccountKey);
        
        // Parse the time range
        let startTimeStr = updatedBooking.selectedTime;
        let endTimeStr = updatedBooking.selectedTime;
        
        if (updatedBooking.selectedTime.includes(' - ')) {
          const [start, end] = updatedBooking.selectedTime.split(' - ');
          startTimeStr = start.trim();
          endTimeStr = end.trim();
        }
        
        // Parse start time
        const startTimeParts = startTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
        if (startTimeParts) {
          let startHours = parseInt(startTimeParts[1]);
          const startMinutes = parseInt(startTimeParts[2]);
          const startPeriod = startTimeParts[3].toUpperCase();
          
          if (startPeriod === 'PM' && startHours !== 12) {
            startHours += 12;
          } else if (startPeriod === 'AM' && startHours === 12) {
            startHours = 0;
          }
          
          const startTimeString = `${startHours.toString().padStart(2, '0')}:${startMinutes.toString().padStart(2, '0')}:00`;
          const dateTimeString = `${updatedBooking.selectedDate}T${startTimeString}`;
          
          // Parse end time
          const endTimeParts = endTimeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
          if (endTimeParts) {
            let endHours = parseInt(endTimeParts[1]);
            const endMinutes = parseInt(endTimeParts[2]);
            const endPeriod = endTimeParts[3].toUpperCase();
            
            if (endPeriod === 'PM' && endHours !== 12) {
              endHours += 12;
            } else if (endPeriod === 'AM' && endHours === 12) {
              endHours = 0;
            }
            
            const [year, month, day] = updatedBooking.selectedDate.split('-').map(Number);
            let endDay = day;
            let endMonth = month;
            let endYear = year;
            
            if (endHours < startHours) {
              endDay += 1;
            }
            
            const endTimeString = `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}:00`;
            const endDateTimeString = `${endYear}-${endMonth.toString().padStart(2, '0')}-${endDay.toString().padStart(2, '0')}T${endTimeString}`;
            
            const serviceTypeLabel = SERVICE_TYPE_LABELS[updatedBooking.serviceType] || updatedBooking.serviceType;
            
            const calendarEvent = {
              summary: `Checkride - ${updatedBooking.name}`,
              description: `PRACTICAL TEST APPOINTMENT\n\nApplicant: ${updatedBooking.name}\nEmail: ${updatedBooking.email}\nPhone: ${updatedBooking.phone}\nIACRA FTN: ${updatedBooking.iacraFtn}\nAircraft: ${updatedBooking.aircraftMakeModel}\n\nService: ${serviceTypeLabel}\nBooking ID: ${bookingId}`,
              location: updatedBooking.location || 'Westerly State Airport (WST), 56 Airport Road, Westerly, RI 02891',
              start: {
                dateTime: dateTimeString,
                timeZone: 'America/New_York',
              },
              end: {
                dateTime: endDateTimeString,
                timeZone: 'America/New_York',
              },
              reminders: {
                useDefault: false,
                overrides: [
                  { method: 'email', minutes: 24 * 60 }, // 1 day before
                  { method: 'popup', minutes: 60 }, // 1 hour before
                ],
              },
            };
            
            const createResponse = await fetch(
              `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
              {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${accessToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(calendarEvent),
              }
            );
            
            if (createResponse.ok) {
              const newEvent = await createResponse.json();
              console.log(`✅ Calendar event created for confirmed booking ${bookingId}. Event ID: ${newEvent.id}`);
              
              // Save the calendar event ID
              updatedBooking.calendarEventId = newEvent.id;
              await kv.set(bookingId, updatedBooking);
            } else {
              const errorText = await createResponse.text();
              console.error('❌ Failed to create calendar event for confirmed booking:', errorText);
            }
          }
        }
      } catch (calendarError) {
        console.error('❌ Error creating missing calendar event:', calendarError);
      }
    }
  }
  
  return c.json({ 
    success: true, 
    booking: updatedBooking,
    message: 'Booking status updated successfully'
  });
});

// Send email reminder for a booking
app.post("/make-server-e4d9f7d7/bookings/:id/send-reminder", async (c) => {
  try {
    const bookingId = c.req.param('id');
    const booking = await kv.get(bookingId);
    
    if (!booking) {
      return c.json({ error: 'Booking not found' }, 404);
    }
    
    // Check if Resend API key is available
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) {
      return c.json({ error: 'Email service not configured. Please add RESEND_API_KEY environment variable.' }, 500);
    }
    
    // Format the date
    const formattedDate = new Date(booking.selectedDate).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    
    // Extract just the start time from the selectedTime range (e.g., "9:00 AM - 11:30 AM" -> "9:00 AM")
    const startTimeOnly = booking.selectedTime.split(' - ')[0];
    
    const locationForEmail = booking.location || 'Westerly State Airport (WST) - 56 Airport Road, Westerly, RI 02891';
    
    // Determine arrival instructions based on location
    let arrivalInstructionsHtml = '';
    const location = booking.location || '';
    
    if (location.includes('WST') || location.includes('Westerly')) {
      arrivalInstructionsHtml = `
      <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
      
      <h3>ARRIVAL INFORMATION:</h3>
      <p>Upon arrival at WST on the day of your practical test, please proceed to the Main Terminal building, where we will meet.</p>
      <p>Parking is available on the ramp directly in front of the terminal. Look for spaces marked with a "T" in the center of the ramp and park facing the terminal.</p>
      <p>Enter the building through the door on the left, which is marked "General Aviation." We will meet in the conference room located inside that entrance.</p>
      <p>If you have any difficulty finding the location, feel free to reach out.</p>
      `;
    } else if (location.includes('GON') || location.includes('Groton')) {
      arrivalInstructionsHtml = `
      <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
      
      <h3>ARRIVAL INFORMATION:</h3>
      <p>Upon arrival at GON on the day of your practical test, please proceed to the Main Terminal building - the brick building adjacent to the control tower.</p>
      <p>Upon landing, advise the Tower controller that you are "parking at Coastal Air to meet Ryan for a checkride." This will ensure they direct you to the correct location.</p>
      <p>Parking is available on the ramp at the base of the Control Tower. You will likely see several Cherokee aircraft parked on the ramp—please park alongside one of them, making sure not to park on the white vehicle lane.</p>
      <p>If you have any difficulty finding the location, feel free to reach out.</p>
      `;
    }
    
    // Prepare email content
    const emailHtml = `
      <p>Dear ${booking.name},</p>
      <p>This is a reminder of your upcoming appointment with Ryan Gauthier, DPE.</p>
      
      <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
      
      <h3>APPOINTMENT DETAILS:</h3>
      <p>
        <strong>Date:</strong> ${formattedDate}<br>
        <strong>Time:</strong> ${booking.selectedTime}<br>
        <strong>Location:</strong> ${locationForEmail}
      </p>
      
      ${arrivalInstructionsHtml}
      
      <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
      
      <h3>WHAT TO PREPARE:</h3>
      <p>Please visit <a href="http://www.DPERyan.com">www.DPERyan.com</a> and navigate to the Preparation page for important information to ensure you are fully prepared for your Practical Test.</p>
      
      <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
      
      <h3>WEATHER:</h3>
      <p>We cannot begin the exam unless we have a reasonable expectation that we will be able to complete the exam, to include the flight. If you have any concerns that we will not be able to fly on the day of your practical test, please let me know in advance so that we may reschedule.</p>
      
      <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
      
      <p>If you have any questions or concerns, please contact me:</p>
      <p>
        <strong>Phone:</strong> 860-912-3283<br>
        <strong>Email:</strong> RyanGauthierDPE@gmail.com
      </p>
      
      <p>I look forward to seeing you on ${formattedDate} at ${startTimeOnly}!</p>
      
      <p>All the best,</p>
      <p>Ryan</p>
      
      <p style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; color: #666;">
        --<br>
        <strong>Ryan Gauthier</strong><br>
        Designated Pilot Examiner (DPE)<br>
        Boston FSDO: EA-61<br>
        Email: RyanGauthierDPE@gmail.com<br>
        Phone: 860-912-3283
      </p>
    `;
    
    // Send email using Resend API
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Ryan Gauthier DPE <noreply@dperyan.com>',
        to: [booking.email],
        subject: `Appointment Reminder - ${formattedDate} at ${booking.selectedTime}`,
        reply_to: BOOKING_REPLY_TO,
        html: emailHtml,
      }),
    });
    
    const result = await response.json();
    
    if (!response.ok) {
      console.error('Resend API error:', result);
      return c.json({ error: 'Failed to send email', details: result }, 500);
    }
    
    console.log(`Email reminder sent for booking ${bookingId} to ${booking.email}`);
    
    return c.json({ 
      success: true, 
      message: 'Email reminder sent successfully',
      emailId: result.id
    });
  } catch (error) {
    console.error('Error sending email reminder:', error);
    return c.json({ error: 'Failed to send email reminder', details: error.message }, 500);
  }
});

// Delete a booking
app.delete("/make-server-e4d9f7d7/bookings/:id", async (c) => {
  try {
    const bookingId = c.req.param('id');
    const sendEmail = c.req.query('sendEmail') !== 'false'; // Default to true unless explicitly set to 'false'
    const booking = await kv.get(bookingId);
    
    if (!booking) {
      return c.json({ error: 'Booking not found' }, 404);
    }
    
    // Delete Google Calendar event if it exists
    const calendarId = Deno.env.get('GOOGLE_CALENDAR_ID');
    const serviceAccountEmail = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
    const serviceAccountKey = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
    
    if (booking.calendarEventId && calendarId && serviceAccountEmail && serviceAccountKey) {
      try {
        console.log(`🗑️ Attempting to delete Google Calendar event: ${booking.calendarEventId}`);
        
        // Get OAuth access token using Service Account
        const accessToken = await getGoogleAccessToken(serviceAccountEmail, serviceAccountKey);
        
        const calendarResponse = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${booking.calendarEventId}`,
          {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
            },
          }
        );
        
        if (calendarResponse.ok || calendarResponse.status === 204) {
          console.log(`✅ Google Calendar event deleted for booking ${bookingId}`);
        } else {
          const errorText = await calendarResponse.text();
          console.error('❌ Failed to delete Google Calendar event:', errorText);
        }
      } catch (calendarError) {
        console.error('❌ Error deleting Google Calendar event:', calendarError);
        // Don't fail the deletion if calendar deletion fails
      }
    }
    
    // Send cancellation email to applicant
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (resendApiKey && sendEmail) {
      try {
        const formattedDate = new Date(booking.selectedDate).toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
        
        const serviceTypeLabel = SERVICE_TYPE_LABELS[booking.serviceType] || booking.serviceType;
        const locationForEmail = booking.location || 'Westerly State Airport (WST) - 56 Airport Road, Westerly, RI 02891';
        
        const cancellationEmailHtml = `
          <p>Dear ${booking.name},</p>
          <p>This email is to inform you that your appointment with Ryan Gauthier, DPE has been <strong>cancelled</strong>.</p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>CANCELLED APPOINTMENT DETAILS:</h3>
          <p>
            <strong>Service:</strong> ${serviceTypeLabel}<br>
            <strong>Date:</strong> ${formattedDate}<br>
            <strong>Time:</strong> ${booking.selectedTime}<br>
            <strong>Location:</strong> ${locationForEmail}
          </p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>NEXT STEPS:</h3>
          <p>If you would like to reschedule your appointment, please contact me at your earliest convenience.</p>
          
          <p>
            <strong>Phone:</strong> 860-912-3283<br>
            <strong>Email:</strong> RyanGauthierDPE@gmail.com<br>
            <strong>Website:</strong> <a href="http://www.DPERyan.com">www.DPERyan.com</a>
          </p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <p>If you have any questions about this cancellation or would like to discuss rescheduling, please don't hesitate to reach out.</p>
          
          <p>All the best,</p>
          <p>Ryan</p>
          
          <p style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; color: #666;">
            --<br>
            <strong>Ryan Gauthier</strong><br>
            Designated Pilot Examiner (DPE)<br>
            Boston FSDO: EA-61<br>
            Email: RyanGauthierDPE@gmail.com<br>
            Phone: 860-912-3283
          </p>
        `;
        
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Ryan Gauthier DPE <noreply@dperyan.com>',
            to: [booking.email], // Send to the applicant
            cc: ['ryangauthierdpe@gmail.com'], // CC Ryan's email
            subject: `Appointment Cancelled - ${formattedDate}`,
            reply_to: BOOKING_REPLY_TO,
            html: cancellationEmailHtml,
          }),
        });
        
        const result = await response.json();
        
        if (response.ok) {
          console.log(`✅ Cancellation email sent to ${booking.email} for deleted booking ${bookingId}`);
        } else {
          console.error('❌ Failed to send cancellation email:', result);
          
          // Try with fallback domain if verification error
          if (result.statusCode === 403 && result.message?.includes('verify a domain')) {
            try {
              const fallbackResponse = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${resendApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  from: 'Ryan Gauthier DPE <noreply@resend.dev>',
                  to: ['ryangauthierdpe@gmail.com'],
                  subject: `[COPY FOR YOUR RECORDS] Appointment Cancelled - ${booking.name} on ${formattedDate}`,
                  reply_to: getApplicantReplyTo(booking.email),
                  html: `
                    <p><strong>⚠️ Note:</strong> This is a copy of the cancellation email that should have been sent to ${booking.email}. 
                    Please forward this manually or contact the applicant directly.</p>
                    <hr style="margin: 20px 0;">
                    ${cancellationEmailHtml}
                  `,
                }),
              });
              
              if (fallbackResponse.ok) {
                console.log(`✅ Fallback cancellation email sent to ryangauthierdpe@gmail.com`);
              }
            } catch (fallbackError) {
              console.error('❌ Failed to send fallback cancellation email:', fallbackError);
            }
          }
        }
      } catch (emailError) {
        console.error('Error sending cancellation email:', emailError);
        // Don't fail the deletion if email fails
      }
    }
    
    // Move the booking to deleted storage with a timestamp
    const deletedBooking = {
      ...booking,
      deletedAt: new Date().toISOString()
    };
    
    // Store in deleted prefix
    await kv.set(`deleted_${bookingId}`, deletedBooking);
    
    // Remove from active bookings
    await kv.del(bookingId);
    
    console.log(`Booking ${bookingId} moved to deleted storage and cancellation email sent`);
    
    return c.json({ 
      success: true, 
      message: 'Booking deleted successfully (moved to trash)',
      deletedBookingId: bookingId
    });
  } catch (error) {
    console.error('Error deleting booking:', error);
    return c.json({ error: 'Failed to delete booking', details: error.message }, 500);
  }
});

// Get all deleted bookings
app.get("/make-server-e4d9f7d7/bookings/deleted/all", async (c) => {
  try {
    const deletedBookings = await kv.getByPrefix('deleted_booking_');
    
    // Sort by deletion date (newest first)
    const sortedBookings = deletedBookings.sort((a, b) => {
      return new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime();
    });
    
    console.log(`Retrieved ${deletedBookings.length} deleted bookings`);
    
    return c.json({ bookings: sortedBookings });
  } catch (error) {
    console.error('Error fetching deleted bookings:', error);
    return c.json({ error: 'Failed to fetch deleted bookings', details: error.message }, 500);
  }
});

// Restore a deleted booking
app.post("/make-server-e4d9f7d7/bookings/:id/restore", async (c) => {
  try {
    const bookingId = c.req.param('id');
    const deletedBooking = await kv.get(`deleted_${bookingId}`);
    
    if (!deletedBooking) {
      return c.json({ error: 'Deleted booking not found' }, 404);
    }
    
    // Remove the deletedAt field and restore to active bookings
    const { deletedAt, ...restoredBooking } = deletedBooking;
    restoredBooking.restoredAt = new Date().toISOString();
    
    // Save back to active bookings
    const conflict = await saveAdminBooking(c, bookingId, restoredBooking, restoredBooking.status === 'confirmed', restoredBooking.calendarEventId);
    if (conflict) return conflict;
    
    // Remove from deleted storage
    await kv.del(`deleted_${bookingId}`);
    
    console.log(`Booking ${bookingId} restored from deleted storage`);
    
    return c.json({ 
      success: true, 
      message: 'Booking restored successfully',
      booking: restoredBooking
    });
  } catch (error) {
    console.error('Error restoring booking:', error);
    return c.json({ error: 'Failed to restore booking', details: error.message }, 500);
  }
});

// Permanently delete a booking
app.delete("/make-server-e4d9f7d7/bookings/:id/permanent", async (c) => {
  try {
    const bookingId = c.req.param('id');
    const deletedBooking = await kv.get(`deleted_${bookingId}`);
    
    if (!deletedBooking) {
      return c.json({ error: 'Deleted booking not found' }, 404);
    }
    
    // Permanently remove from deleted storage
    await kv.del(`deleted_${bookingId}`);
    
    console.log(`Booking ${bookingId} permanently deleted`);
    
    return c.json({ 
      success: true, 
      message: 'Booking permanently deleted'
    });
  } catch (error) {
    console.error('Error permanently deleting booking:', error);
    return c.json({ error: 'Failed to permanently delete booking', details: error.message }, 500);
  }
});

// Get busy times from Google Calendar
app.get("/make-server-e4d9f7d7/calendar/busy-times", async (c) => {
  c.header('Cache-Control', 'no-store');
  try {
    const now = new Date();
    const busyTimes = await combinedBusy(now, new Date(now.getTime() + 90 * 86400000));
    return c.json({ busyTimes: busyTimes.map(({ start, end }) => ({ start, end, summary: 'Busy' })), responseNotice: activeResponseNotice() });
  } catch {
    return c.json({ error: 'Live availability is temporarily unavailable.', responseNotice: activeResponseNotice() }, 503);
  }
});

// Create a manual calendar event
app.post("/make-server-e4d9f7d7/calendar/create-event", async (c) => {
  const parseResult = await safeJsonParse(c);
  if (parseResult.error) {
    return c.json({ error: parseResult.error }, parseResult.status);
  }
  
  const { title, date, startTime, endTime, description } = parseResult.data;
  
  // Validate input
  if (!title || !date || !startTime || !endTime) {
    return c.json({ error: 'Title, date, start time, and end time are required' }, 400);
  }
  
  try {
    const calendarId = Deno.env.get('GOOGLE_CALENDAR_ID');
    const serviceAccountEmail = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_EMAIL');
    const serviceAccountKey = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY');
    
    if (!calendarId || !serviceAccountEmail || !serviceAccountKey) {
      return c.json({ 
        error: 'Google Calendar not configured. Please add GOOGLE_CALENDAR_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY environment variables.' 
      }, 500);
    }
    
    // Get Google access token
    const accessToken = await getGoogleAccessToken(serviceAccountEmail, serviceAccountKey);
    
    // Parse date and times to create ISO datetime strings
    // startTime and endTime are in format "HH:MM" (24-hour)
    const [startHour, startMinute] = startTime.split(':').map(Number);
    const [endHour, endMinute] = endTime.split(':').map(Number);
    
    const startDateTime = new Date(date);
    startDateTime.setHours(startHour, startMinute, 0, 0);
    
    const endDateTime = new Date(date);
    endDateTime.setHours(endHour, endMinute, 0, 0);
    
    // Create event object for Google Calendar
    const event = {
      summary: title,
      description: description || '',
      start: {
        dateTime: startDateTime.toISOString(),
        timeZone: 'America/New_York',
      },
      end: {
        dateTime: endDateTime.toISOString(),
        timeZone: 'America/New_York',
      },
    };
    
    console.log('Creating calendar event:', event);
    
    // Create the event in Google Calendar
    const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(event),
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      console.error('Google Calendar API error:', data);
      return c.json({ 
        error: 'Failed to create calendar event', 
        details: data.error?.message || 'Unknown error' 
      }, 500);
    }
    
    console.log('Calendar event created successfully:', data.id);
    
    return c.json({ 
      success: true, 
      eventId: data.id,
      htmlLink: data.htmlLink,
      message: 'Event created successfully' 
    });
  } catch (error) {
    console.error('Error creating calendar event:', error);
    return c.json({ error: 'Failed to create calendar event', details: error.message }, 500);
  }
});

// Send message from chat box
app.post("/make-server-e4d9f7d7/send-message", async (c) => {
  const parseResult = await safeJsonParse(c);
  if (parseResult.error) {
    return c.json({ error: parseResult.error }, parseResult.status);
  }
  
  const { name, email, message } = parseResult.data;
  
  // Validate input
  if (!name || !email || !message) {
    return c.json({ error: 'Name, email, and message are required' }, 400);
  }
  
  // Check if Resend API key is available
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  if (!resendApiKey) {
    return c.json({ error: 'Email service not configured' }, 500);
  }
  
  // Prepare email content to Ryan
  const emailHtml = `
    <h2>💬 New Message from Website</h2>
    <p>You have received a new message from <strong>${name}</strong>.</p>
    
    <h3>Contact Information:</h3>
    <p>
      <strong>Name:</strong> ${name}<br>
      <strong>Email:</strong> ${email}
    </p>
    
    <h3>Message:</h3>
    <div style="background-color: #f5f5f5; padding: 15px; border-left: 4px solid #10b981; margin: 20px 0;">
      ${message.replace(/\n/g, '<br>')}
    </div>
    
    <hr style="margin: 20px 0; border: none; border-top: 2px solid #10b981;">
    
    <p><strong>Reply To:</strong> <a href="mailto:${email}">${email}</a></p>
    
    <p style="color: #666; font-size: 0.9em;">
      <em>To reply, simply respond to this email or send a new email to ${email}</em>
    </p>
  `;
  
  // Send email using Resend API
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'DPE Website Contact <noreply@dperyan.com>',
      reply_to: email,
      to: ['ryangauthierdpe@gmail.com'],
      subject: `💬 New Message from ${name}`,
      html: emailHtml,
    }),
  });
  
  const result = await response.json();
  
  if (!response.ok) {
    console.error('Resend API error while sending message:', result);
    return c.json({ error: 'Failed to send message', details: result }, 500);
  }
  
  console.log(`Message sent from ${name} (${email}). Email ID: ${result.id}`);
  
  return c.json({ 
    success: true, 
    message: 'Message sent successfully',
    emailId: result.id
  });
});

// Contact form endpoint (from Contact Ryan modal)
app.post("/make-server-e4d9f7d7/contact", async (c) => {
  const parseResult = await safeJsonParse(c);
  if (parseResult.error) {
    return c.json({ error: parseResult.error }, parseResult.status);
  }
  
  const { name, email, phone, message, subject } = parseResult.data;
  
  // Validate required fields
  if (!name || !email || !phone || !message) {
    return c.json({ error: 'All fields are required' }, 400);
  }
  
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  
  if (!resendApiKey) {
    console.error('RESEND_API_KEY environment variable is not set');
    return c.json({ error: 'Email service not configured' }, 500);
  }
  
  // Create HTML email for Ryan
  const emailHtml = `
    <h2 style="color: #10b981;">New Contact Form Submission</h2>
    
    <p><strong>Subject:</strong> ${subject || 'General Inquiry'}</p>
    
    <hr style="margin: 20px 0; border: none; border-top: 2px solid #10b981;">
    
    <p><strong>From:</strong> ${name}</p>
    <p><strong>Email:</strong> <a href="mailto:${email}">${email}</a></p>
    <p><strong>Phone:</strong> ${phone}</p>
    
    <h3>Message:</h3>
    <div style="background-color: #f5f5f5; padding: 15px; border-left: 4px solid #10b981; margin: 20px 0;">
      ${message.replace(/\n/g, '<br>')}
    </div>
    
    <hr style="margin: 20px 0; border: none; border-top: 2px solid #10b981;">
    
    <p style="color: #666; font-size: 0.9em;">
      <em>Reply directly to this email to respond to ${name}</em>
    </p>
  `;
  
  // Send email using Resend API
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'DPE Website Contact <noreply@dperyan.com>',
      reply_to: email,
      to: ['ryangauthierdpe@gmail.com'],
      subject: `📧 ${subject || 'Contact Form'} - ${name}`,
      html: emailHtml,
    }),
  });
  
  const result = await response.json();
  
  if (!response.ok) {
    console.error('Resend API error while sending contact form:', result);
    return c.json({ error: 'Failed to send message', details: result }, 500);
  }
  
  console.log(`Contact form submitted by ${name} (${email}, ${phone}). Email ID: ${result.id}`);
  
  return c.json({ 
    success: true, 
    message: 'Message sent successfully',
    emailId: result.id
  });
});

// Full booking update endpoint
app.put("/make-server-e4d9f7d7/bookings/:id/update-full", async (c) => {
  const parseResult = await safeJsonParse(c);
  if (parseResult.error) {
    return c.json({ error: parseResult.error }, parseResult.status);
  }
  
  const bookingId = c.req.param('id');
  const { sendEmail: sendUpdateEmail = true, ...updatedData } = parseResult.data;

  // Get existing booking
  const existingBooking = await kv.get(bookingId);
  if (!existingBooking) {
    return c.json({ error: 'Booking not found' }, 404);
  }

  // Keep existing ATP bookings editable without allowing other bookings to switch to ATP.
  if (updatedData.serviceType === 'atp' && existingBooking.serviceType !== 'atp') {
    return c.json({ error: 'ATP Limitation Removal is not available for new bookings.' }, 400);
  }

  // Check what changed
  const dateChanged = updatedData.selectedDate !== undefined && existingBooking.selectedDate !== updatedData.selectedDate;
  const timeChanged = updatedData.selectedTime !== undefined && existingBooking.selectedTime !== updatedData.selectedTime;
  const locationChanged = updatedData.location !== undefined && existingBooking.location !== updatedData.location;
  
  // Merge the updated data with existing booking
  const updatedBooking = {
    ...existingBooking,
    ...updatedData,
    updatedAt: new Date().toISOString()
  };
  
  const conflict = await saveAdminBooking(c, bookingId, updatedBooking,
    updatedBooking.status === 'confirmed' && (existingBooking.status !== 'confirmed' || dateChanged || timeChanged), existingBooking.calendarEventId);
  if (conflict) return conflict;

  console.log(`Booking ${bookingId} fully updated`);
  
  // Send update email if date, time, or location changed (only for confirmed bookings, and only if requested)
  if (sendUpdateEmail && (dateChanged || timeChanged || locationChanged) && updatedBooking.status === 'confirmed') {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    
    if (resendApiKey) {
      try {
        const formattedDate = new Date(updatedBooking.selectedDate).toLocaleDateString('en-US', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
        
        const serviceTypeLabel = SERVICE_TYPE_LABELS[updatedBooking.serviceType] || updatedBooking.serviceType;
        const locationForEmail = updatedBooking.location || 'Westerly State Airport (WST) - 56 Airport Road, Westerly, RI 02891';
        
        // Extract just the start time from the selectedTime range (e.g., "9:00 AM - 11:30 AM" -> "9:00 AM")
        const startTimeOnly = updatedBooking.selectedTime.split(' - ')[0];
        
        // Determine arrival instructions based on location
        let arrivalInstructionsHtml = '';
        const location = updatedBooking.location || '';
        
        if (location.includes('WST') || location.includes('Westerly')) {
          arrivalInstructionsHtml = `
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>ARRIVAL INFORMATION:</h3>
          <p>Upon arrival at WST on the day of your practical test, please proceed to the Main Terminal building, where we will meet.</p>
          <p>Parking is available on the ramp directly in front of the terminal. Look for spaces marked with a "T" in the center of the ramp and park facing the terminal.</p>
          <p>Enter the building through the door on the left, which is marked "General Aviation." We will meet in the conference room located inside that entrance.</p>
          <p>If you have any difficulty finding the location, feel free to reach out.</p>
          `;
        } else if (location.includes('GON') || location.includes('Groton')) {
          arrivalInstructionsHtml = `
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>ARRIVAL INFORMATION:</h3>
          <p>Upon arrival at GON on the day of your practical test, please proceed to the Main Terminal building - the brick building adjacent to the control tower.</p>
          <p>Upon landing, advise the Tower controller that you are "parking at Coastal Air to meet Ryan for a checkride." This will ensure they direct you to the correct location.</p>
          <p>Parking is available on the ramp at the base of the Control Tower. You will likely see several Cherokee aircraft parked on the ramp—please park alongside one of them, making sure not to park on the white vehicle lane.</p>
          <p>If you have any difficulty finding the location, feel free to reach out.</p>
          `;
        }
        
        // Highlight style for changed fields
        const highlightStyle = 'background-color: #fef3c7; padding: 2px 6px; border-radius: 3px; font-weight: bold;';
        
        const updateEmailHtml = `
          <p>Dear ${updatedBooking.name},</p>
          <p>This email is to inform you that your appointment with Ryan Gauthier, DPE has been <strong>updated</strong>.</p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>UPDATED APPOINTMENT DETAILS:</h3>
          <p>
            <strong>Service:</strong> ${serviceTypeLabel}<br>
            <strong>Date:</strong> ${dateChanged ? `<span style="${highlightStyle}">${formattedDate}</span>` : formattedDate}<br>
            <strong>Time:</strong> ${timeChanged ? `<span style="${highlightStyle}">${updatedBooking.selectedTime}</span>` : updatedBooking.selectedTime}<br>
            <strong>Location:</strong> ${locationChanged ? `<span style="${highlightStyle}">${locationForEmail}</span>` : locationForEmail}
          </p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>APPLICANT INFORMATION:</h3>
          <p>
            <strong>Name:</strong> ${updatedBooking.name}<br>
            <strong>Email Address:</strong> ${updatedBooking.email}<br>
            <strong>Phone Number:</strong> ${updatedBooking.phone}<br>
            <strong>IACRA FTN:</strong> ${updatedBooking.iacraFtn}<br>
            <strong>Aircraft:</strong> ${updatedBooking.aircraftMakeModel}
          </p>
          <p>Please advise if any of this information is incorrect.</p>
          
          ${arrivalInstructionsHtml}
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <h3>WHAT TO PREPARE:</h3>
          <p>Please visit <a href="http://www.DPERyan.com\">www.DPERyan.com</a> and navigate to the Preparation page for important information to ensure you are fully prepared for your Practical Test.</p>
          
          <hr style="border: none; border-top: 2px solid #10b981; margin: 20px 0;">
          
          <p>If you have any questions about this change or need to discuss further modifications, please contact me:</p>
          <p>
            <strong>Phone:</strong> 860-912-3283<br>
            <strong>Email:</strong> RyanGauthierDPE@gmail.com
          </p>
          
          <p>I look forward to seeing you on ${formattedDate} at ${startTimeOnly}!</p>
          
          <p>All the best,</p>
          <p>Ryan</p>
          
          <p style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; color: #666;">
            --<br>
            <strong>Ryan Gauthier</strong><br>
            Designated Pilot Examiner (DPE)<br>
            Boston FSDO: EA-61<br>
            Email: RyanGauthierDPE@gmail.com<br>
            Phone: 860-912-3283
          </p>
        `;
        
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Ryan Gauthier DPE <noreply@dperyan.com>',
            to: [updatedBooking.email],
            cc: ['ryangauthierdpe@gmail.com'],
            subject: `Appointment Updated - ${formattedDate}`,
            reply_to: BOOKING_REPLY_TO,
            html: updateEmailHtml,
          }),
        });
        
        const result = await response.json();
        
        if (response.ok) {
          console.log(`✅ Appointment update email sent to ${updatedBooking.email} for booking ${bookingId}`);
        } else {
          console.error('❌ Failed to send appointment update email:', result);
          
          // Fallback if domain verification error
          if (result.statusCode === 403 && result.message?.includes('verify a domain')) {
            try {
              const fallbackResponse = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${resendApiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  from: 'Ryan Gauthier DPE <noreply@resend.dev>',
                  to: ['ryangauthierdpe@gmail.com'],
                  subject: `[COPY FOR YOUR RECORDS] Appointment Updated - ${updatedBooking.name} on ${formattedDate}`,
                  reply_to: getApplicantReplyTo(updatedBooking.email),
                  html: `
                    <p><strong>⚠️ Note:</strong> This is a copy of the update email that should have been sent to ${updatedBooking.email}. 
                    Please forward this manually or contact the applicant directly.</p>
                    <hr style="margin: 20px 0;">
                    ${updateEmailHtml}
                  `,
                }),
              });
              
              if (fallbackResponse.ok) {
                console.log(`✅ Fallback appointment update email sent to ryangauthierdpe@gmail.com`);
              }
            } catch (fallbackError) {
              console.error('❌ Failed to send fallback appointment update email:', fallbackError);
            }
          }
        }
      } catch (emailError) {
        console.error('Error sending appointment update email:', emailError);
        // Don't fail the update if email fails
      }
    }
  }
  
  return c.json({ 
    success: true, 
    message: 'Booking updated successfully',
    booking: updatedBooking 
  });
});

Deno.serve(app.fetch);
