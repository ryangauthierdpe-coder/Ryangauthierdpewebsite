import * as kv from './kv_store.tsx';
import { DEFAULT_BOOKING_WINDOW } from './scheduling.ts';

export const SETTINGS_KEY = 'appointment_operations_settings';
export type OperationsSettings = {
  bookingWindowDays: number; noticeEnabled: boolean; noticeText: string; startsAt: string; endsAt: string; version: string;
};
export async function getOperationsSettings(): Promise<OperationsSettings> {
  return await kv.get(SETTINGS_KEY) ?? {
    bookingWindowDays: DEFAULT_BOOKING_WINDOW, noticeEnabled: Boolean(Deno.env.get('BOOKING_RESPONSE_NOTICE')?.trim()),
    noticeText: Deno.env.get('BOOKING_RESPONSE_NOTICE')?.trim() ?? '', startsAt: '',
    endsAt: Deno.env.get('BOOKING_RESPONSE_NOTICE_UNTIL')?.trim() ?? '', version: '',
  };
}
export function activeNotice(settings: OperationsSettings, now = Date.now()) {
  return settings.noticeEnabled && settings.noticeText &&
    (!settings.startsAt || Date.parse(settings.startsAt) <= now) &&
    (!settings.endsAt || Date.parse(settings.endsAt) > now) ? settings.noticeText : null;
}
