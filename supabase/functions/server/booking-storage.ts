import { createClient } from 'npm:@supabase/supabase-js@2';

export function bookingStorage() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Booking storage is not configured.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function bookingPage(deleted: boolean, after = '', availability?: { from: string; to?: string; status?: 'pending' | 'confirmed'; postponedHolds?: boolean }) {
  const prefix = deleted ? 'deleted_booking_' : 'booking_';
  let query = bookingStorage().from('kv_store_e4d9f7d7').select('key,value').like('key', `${prefix.replaceAll('_', '\\_')}%`);
  if (after) query = query.gt('key', after);
  if (availability) {
    const date = availability.postponedHolds ? 'value->postponement->>selectedDate' : 'value->>selectedDate';
    query = availability.postponedHolds ? query.eq('value->calendarSync->>status', 'failed') : query.eq('value->>status', availability.status ?? 'confirmed');
    query = query.gte(date, availability.from);
    if (availability.to) query = query.lte(date, availability.to);
  }
  const { data, error } = await query.order('key').limit(200);
  if (error || !data) throw new Error('Could not load bookings.');
  return { values: data.map(row => ({
    ...row.value, bookingId: deleted ? row.key.slice('deleted_'.length) : row.key,
    ...(deleted && !row.value.deletedAt && { deletedAt: 'legacy-trash' }),
  })), next: data.length === 200 ? data[199].key : null };
}

export async function moveBooking(id: string, toTrash: boolean, booking: Record<string, unknown>) {
  const { error } = await bookingStorage().rpc('dpe_move_booking', { p_booking: id, p_to_trash: toTrash, p_value: booking });
  if (error) throw new Error('Booking movement could not be verified. Refresh before retrying.');
}
