import type { SpeedInsightsProps } from '@vercel/speed-insights';
import { analyticsPath } from './analytics-privacy';
import { SITE_URL } from './site-metadata';

const origin = new URL(SITE_URL).origin;

function publicPath(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.origin === origin ? analyticsPath(parsed.pathname) : undefined;
  } catch {
    return undefined;
  }
}

export function createSpeedInsightsSession(entryUrl: string) {
  const route = publicPath(entryUrl);
  if (!route) return null;

  let stopped = false;
  const stop = () => { stopped = true; };
  const canReport = (currentUrl: string, enabled = true) => {
    if (!enabled || publicPath(currentUrl) !== route) stop();
    return !stopped;
  };

  return {
    route,
    stop,
    canReport,
    options(currentUrl: () => string): SpeedInsightsProps {
      return {
        route,
        scriptSrc: '/_vercel/speed-insights/script.js',
        endpoint: '/_vercel/speed-insights/vitals',
        // A single document can display private UI. Don't attribute buffered
        // document vitals to any subsequent client-side route.
        softNavs: false,
        beforeSend(event) {
          if (!canReport(currentUrl()) || event.type !== 'vital' ||
              event.route !== route || publicPath(event.url) !== route) return null;
          // Only the fixed allowlist path is used as a route label. Rebuild
          // the URL rather than forwarding any part of the untrusted input.
          return { type: 'vital', route, url: new URL(route, origin).href };
        },
      };
    },
  };
}
