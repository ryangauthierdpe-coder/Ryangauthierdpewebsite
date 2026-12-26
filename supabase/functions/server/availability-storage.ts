import * as kv from './kv_store.tsx';
import { defaultPolicy, validatePolicy, type AvailabilityPolicy } from './availability-policy.ts';

export const AVAILABILITY_KEY = 'examiner_availability';

export async function getAvailabilityPolicy(): Promise<AvailabilityPolicy> {
  const value = await kv.get(AVAILABILITY_KEY);
  if (value == null) return defaultPolicy();
  if (typeof value.version !== 'string') throw new Error('Invalid saved availability.');
  return { ...validatePolicy(value), version: value.version };
}

export function saveAvailabilityPolicy(policy: AvailabilityPolicy) {
  return kv.set(AVAILABILITY_KEY, policy);
}
