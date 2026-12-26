import { useLayoutEffect } from 'react';
import { useLocation, useNavigation } from 'react-router';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { analyticsPath } from '../analytics-privacy';
import { createSpeedInsightsSession } from '../speed-insights-privacy';

// Use the document's real entry URL, not the router's current URL: a client
// transition from a private page must never start the collector.
const session = import.meta.env.PROD
  ? createSpeedInsightsSession(performance.getEntriesByType('navigation')[0]?.name ?? '')
  : null;
let started = false;

export function SpeedInsightsTracker({ enabled }: { enabled: boolean }) {
  const { pathname } = useLocation();
  const pendingPath = useNavigation().location?.pathname;

  useLayoutEffect(() => {
    if (!session) return;
    const onEntryRoute = analyticsPath(pathname) === session.route &&
      (pendingPath === undefined || analyticsPath(pendingPath) === session.route);
    if (!session.canReport(window.location.href, enabled && onEntryRoute) || started) return;
    started = true;
    injectSpeedInsights({ framework: 'react', ...session.options(() => window.location.href) });
  }, [enabled, pathname, pendingPath]);

  // An unmatched route may unmount Root altogether; don't resume on return.
  useLayoutEffect(() => () => session?.stop(), []);
  return null;
}
