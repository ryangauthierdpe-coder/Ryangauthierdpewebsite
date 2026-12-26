import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { analyticsPath, publicPageview } from '../analytics-privacy';
import { SITE_URL } from '../site-metadata';

export function AnalyticsTracker({ enabled }: { enabled: boolean }) {
  const { pathname } = useLocation();
  const path = enabled ? analyticsPath(pathname) : undefined;
  const last = useRef<string | undefined>(undefined);
  const permitted = useRef(enabled);
  permitted.current = enabled;

  useEffect(() => {
    if (!path) { last.current = undefined; return; }
    if (!import.meta.env.PROD || window.location.origin !== new URL(SITE_URL).origin) return;
    let active = true;
    void import('@vercel/analytics').then(({ inject, pageview }) => {
      if (!active || !permitted.current || analyticsPath(window.location.pathname) !== path || last.current === path) return;
      inject({
        framework: 'react', disableAutoTrack: true,
        beforeSend: event => permitted.current ? publicPageview(event, window.location.href, document.referrer) : null,
      });
      last.current = path;
      pageview({ path, route: path });
    });
    return () => { active = false; };
  }, [path]);

  return null;
}
