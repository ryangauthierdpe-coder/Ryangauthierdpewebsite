import { useEffect, useRef, useState } from 'react';
import { useRouteError } from 'react-router';
import { ModuleLoadError, newerDeployment } from '../deployment-recovery';
import { primaryLink, secondaryLink, siteWidth } from './site-ui';

export function RouteRecovery({ moduleFailure, destination, onStay }: {
  moduleFailure: boolean;
  destination?: string;
  onStay?: () => void;
}) {
  const [updated, setUpdated] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const Heading = onStay ? 'h2' : 'h1';
  useEffect(() => {
    const previousFocus = document.activeElement;
    heading.current?.focus();
    const controller = new AbortController();
    if (moduleFailure) {
      const marker = document.querySelector<HTMLMetaElement>('meta[name="dpe-build"]');
      void newerDeployment(marker, controller.signal).then(result => {
        if (!controller.signal.aborted) setUpdated(result);
      });
    }
    return () => {
      controller.abort();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [moduleFailure]);
  const openPage = () => {
    if (!window.confirm('Open a fresh copy of the page? Any unsaved changes on this page will be lost. Saved preparation checklist progress will be kept.')) return;
    if (destination && destination !== window.location.href) window.location.assign(destination);
    else window.location.reload();
  };
  return <section aria-labelledby="route-recovery-title" className={`${siteWidth} py-6`}>
    <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-5 text-slate-950">
      <Heading id="route-recovery-title" ref={heading} tabIndex={-1} className="font-display text-2xl focus-visible:outline-2 focus-visible:outline-emerald-800">
        {updated ? 'A Website Update Is Available' : 'This Page Couldn’t Load'}
      </Heading>
      <p role="status" className="text-sm leading-relaxed text-slate-700">
        {updated ? 'Open a fresh copy to continue with the updated website.' : moduleFailure ? 'The page may be temporarily unavailable or the website may have been updated. Check your connection or try opening a fresh copy.' : 'Try refreshing the page. If the problem continues, return to the previous page and try again later.'}
        {' '}Save any work before refreshing. Saved preparation checklist progress will stay on this browser.
      </p>
      <div className="flex flex-wrap gap-3">
        {onStay && <button type="button" className={primaryLink} onClick={onStay}>Keep Working</button>}
        <button type="button" className={onStay ? secondaryLink : primaryLink} onClick={openPage}>{destination ? 'Open a Fresh Copy' : 'Refresh Page'}</button>
        {!onStay && <button type="button" className={secondaryLink} onClick={() => window.history.back()}>Go Back</button>}
      </div>
    </div>
  </section>;
}

export function RouteErrorBoundary() {
  return <RouteRecovery moduleFailure={useRouteError() instanceof ModuleLoadError} />;
}
