import type { BeforeSendEvent } from '@vercel/analytics';
import { publicPaths, SITE_URL } from './site-metadata';

const origin = new URL(SITE_URL).origin;
const allowedPaths = new Set<string>(publicPaths);
export function analyticsPath(pathname: string) {
  const path = pathname === '/' ? pathname : pathname.toLowerCase().replace(/\/$/, '');
  return allowedPaths.has(path) ? path : undefined;
}

export function publicPageview(event: BeforeSendEvent, currentUrl: string, referrer = ''): BeforeSendEvent | null {
  if (event.type !== 'pageview') return null;
  try {
    const current = new URL(currentUrl);
    const candidate = new URL(event.url, origin);
    const path = analyticsPath(current.pathname);
    if (current.origin !== origin || candidate.origin !== origin || !path || analyticsPath(candidate.pathname) !== path) return null;
    // The vendor may add document.referrer independently of beforeSend. Permit
    // only origin-only referrers or known public URLs without query/fragment.
    if (referrer) {
      const previous = new URL(referrer);
      if (previous.username || previous.password || previous.search || previous.hash ||
        (previous.pathname !== '/' && (previous.origin !== origin || !analyticsPath(previous.pathname)))) return null;
    }
    return { type: 'pageview', url: new URL(path, origin).href };
  } catch {
    return null;
  }
}
