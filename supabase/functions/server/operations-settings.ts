import * as kv from './kv_store.tsx';
import { DEFAULT_BOOKING_WINDOW } from './scheduling.ts';
import type { GonMeeting } from './appointment-policy.ts';

export const SETTINGS_KEY = 'appointment_operations_settings';
const DEFAULT_GON_MEETING: GonMeeting = {
  address: '155 Tower Avenue, Room 125, Groton, CT 06340',
  instructions: 'Meet in Room 125 in the main terminal, the brick building near the control tower.',
};
export type OperationsSettings = {
  bookingWindowDays: number; noticeEnabled: boolean; noticeText: string; startsAt: string; endsAt: string; version: string;
  gonMeeting?: GonMeeting;
};
export async function getOperationsSettings(): Promise<OperationsSettings> {
  const settings: OperationsSettings = await kv.get(SETTINGS_KEY) ?? {
    bookingWindowDays: DEFAULT_BOOKING_WINDOW, noticeEnabled: Boolean(Deno.env.get('BOOKING_RESPONSE_NOTICE')?.trim()),
    noticeText: Deno.env.get('BOOKING_RESPONSE_NOTICE')?.trim() ?? '', startsAt: '',
    endsAt: Deno.env.get('BOOKING_RESPONSE_NOTICE_UNTIL')?.trim() ?? '', version: '',
  };
  return { ...settings, gonMeeting: settings.gonMeeting ?? DEFAULT_GON_MEETING };
}
export function activeNotice(settings: OperationsSettings, now = Date.now()) {
  return settings.noticeEnabled && settings.noticeText &&
    (!settings.startsAt || Date.parse(settings.startsAt) <= now) &&
    (!settings.endsAt || Date.parse(settings.endsAt) > now) ? settings.noticeText : null;
}
