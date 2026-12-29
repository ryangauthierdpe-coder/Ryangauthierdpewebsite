import { lazy, Suspense, useState, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate, useNavigation } from 'react-router';
import { ChatBox } from './chat-box';
import { ArrowRight, CalendarCheck, ChevronDown, Menu, X } from 'lucide-react';
import { primaryLink, siteWidth } from './site-ui';
import { AnalyticsTracker } from './AnalyticsTracker';
import { SpeedInsightsTracker } from './SpeedInsightsTracker';
import { EXAMINER, examinerEmail, getPublicPage, privatePageTitles, publicStructuredData, SITE_NAME } from '../site-metadata';
import { APPOINTMENT_LABELS } from '../booking-copy';
import { resourceNavigation as resourceLinks } from '../applicant-links';
import { importPage, stalledNavigationEvent, type StalledNavigation } from '../deployment-recovery';
import { DisplayBoundary, RouteRecovery } from './route-recovery';

const navLink = 'flex min-h-11 items-center gap-1 rounded-md px-3 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-emerald-300';
const AdminPage = lazy(async () => ({ default: await importPage(() => import('./admin-workspace').then(module => module.AdminPage)) }));
const AdminLogin = lazy(async () => ({ default: await importPage(() => import('./admin-login').then(module => module.AdminLogin)) }));

function readAdminToken() {
  try {
    const session = JSON.parse(sessionStorage.getItem('admin_session') ?? 'null');
    return typeof session?.access_token === 'string' && session.expires_at * 1000 > Date.now() ? session.access_token : '';
  } catch { return ''; }
}

export function Root() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [showAdminPage, setShowAdminPage] = useState(false);
  const [adminToken, setAdminToken] = useState(readAdminToken);
  const [stalled, setStalled] = useState<StalledNavigation>();
  const location = useLocation();
  const navigation = useNavigation();
  const navigate = useNavigate();
  const adminRoute = /^\/admin\/?$/i.test(location.pathname);
  const proposalRoute = /^\/appointment-proposal\/?$/i.test(location.pathname);
  const adminView = adminRoute || showAdminPage;
  useEffect(() => {
    const pending = (event: Event) => {
      const { detail } = event as CustomEvent<StalledNavigation>;
      event.preventDefault();
      setStalled(detail);
      detail.signal.addEventListener('abort', () => setStalled(current => current === detail ? undefined : current), { once: true });
    };
    window.addEventListener(stalledNavigationEvent, pending);
    return () => window.removeEventListener(stalledNavigationEvent, pending);
  }, []);

  useEffect(() => { setShowAdminPage(false); }, [location.pathname]);

  useEffect(() => {
    const privatePath = adminView ? '/admin' : proposalRoute ? '/appointment-proposal' : undefined;
    const page = privatePath ? undefined : getPublicPage(location.pathname);
    const schema = page && publicStructuredData(location.pathname);
    const existingSchema = document.querySelector('script[data-site-schema]');
    if (schema) {
      const script = existingSchema ?? document.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('data-site-schema', '');
      script.textContent = JSON.stringify(schema);
      if (!script.isConnected) document.head.append(script);
    } else existingSchema?.remove();
    const setMeta = (attribute: string, key: string, content: string) => {
      const meta = document.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`) ?? document.createElement('meta');
      meta.setAttribute(attribute, key);
      meta.content = content;
      if (!meta.isConnected) document.head.append(meta);
      return meta;
    };
    if (privatePath) {
      document.title = privatePageTitles[privatePath];
      setMeta('name', 'robots', 'noindex, nofollow').setAttribute('data-private-robots', '');
      setMeta('name', 'referrer', 'no-referrer').setAttribute('data-private-referrer', '');
      document.querySelectorAll('link[rel="canonical"], meta[name="description"], meta[property^="og:"]').forEach(tag => tag.remove());
      return;
    }
    document.querySelector('[data-private-robots]')?.remove();
    setMeta('name', 'referrer', 'strict-origin').removeAttribute('data-private-referrer');
    if (page) {
      const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]') ?? document.createElement('link');
      canonical.rel = 'canonical';
      canonical.href = page.url;
      if (!canonical.isConnected) document.head.append(canonical);
      for (const [attribute, key, content] of [
        ['name', 'description', page.description],
        ['property', 'og:title', page.title],
        ['property', 'og:description', page.description],
        ['property', 'og:url', page.url],
        ['property', 'og:site_name', SITE_NAME],
        ['property', 'og:type', 'website'],
        ['property', 'og:image', 'https://dperyan.com/brand-icon.png'],
        ['property', 'og:image:width', '512'],
        ['property', 'og:image:height', '512'],
        ['property', 'og:image:alt', 'Ryan Gauthier, DPE winged shield emblem'],
      ]) {
        setMeta(attribute, key, content);
      }
      document.title = page.title;
    }
  }, [location.pathname, adminView, proposalRoute]);

  // Admin page keyboard shortcut (Ctrl+Shift+A)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'A') {
        e.preventDefault();
        setShowAdminPage(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavigation = () => {
    setIsMenuOpen(false);
    setResourcesOpen(false);
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  useEffect(() => {
    if (!location.hash) return;
    const frame = requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [location]);

  const clearAdminSession = () => {
    sessionStorage.removeItem('admin_session');
    setAdminToken('');
  };

  return (
    <div className="min-h-screen bg-white">
      <AnalyticsTracker enabled={!proposalRoute && !adminView} />
      <SpeedInsightsTracker enabled={!proposalRoute && !adminView} />
      <a href="#main-content" className="sr-only z-[60] rounded bg-white px-4 py-3 text-slate-950 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to Content</a>
      <nav aria-label="Main navigation" className="sticky top-0 z-40 border-b border-white/10 bg-[#0f2034] text-white" onKeyDown={event => {
        if (event.key === 'Escape' && (resourcesOpen || isMenuOpen)) {
          document.getElementById(resourcesOpen ? 'resources-trigger' : 'mobile-menu-trigger')?.focus();
          setResourcesOpen(false); setIsMenuOpen(false);
        }
      }}>
        <div className={`${siteWidth} flex min-h-16 items-center justify-between gap-3`}>
          <Link to="/" onClick={handleNavigation} className="flex min-h-11 flex-col justify-center leading-tight"><span className="font-display text-[1.06rem] sm:text-xl">Ryan Gauthier</span><span className="text-sm text-slate-300">Designated Pilot Examiner</span></Link>
          <div className="hidden items-center gap-2 lg:flex">
            <Link className={navLink} to="/#services-section" onClick={handleNavigation}>Services</Link>
            <Link className={navLink} to="/preparation" onClick={handleNavigation}>Preparation</Link>
            <div className="relative" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setResourcesOpen(false); }}>
              <button type="button" id="resources-trigger" className={navLink} aria-expanded={resourcesOpen} aria-controls="resource-links" onClick={() => setResourcesOpen(!resourcesOpen)}>Resources <ChevronDown size={16} aria-hidden="true" /></button>
              {resourcesOpen && <div id="resource-links" className="absolute left-0 top-full min-w-48 rounded-md border border-slate-200 bg-white p-1 text-slate-950 shadow-md">
                {resourceLinks.map(([label,path]) => <Link className="flex min-h-11 items-center rounded px-3 text-sm font-semibold hover:bg-stone-100" key={path} to={path} onClick={handleNavigation}>{label}</Link>)}
              </div>}
            </div>
            <Link className={navLink} to="/about" onClick={handleNavigation}>About</Link>
            <Link className={`${primaryLink} ml-2`} to="/schedule" onClick={handleNavigation}>{APPOINTMENT_LABELS.availability} <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <div className="flex shrink-0 gap-1 lg:hidden">
            <Link className="grid size-11 place-items-center rounded-md bg-emerald-800 hover:bg-emerald-950" to="/schedule" onClick={handleNavigation} aria-label={APPOINTMENT_LABELS.availability}><CalendarCheck size={21} aria-hidden="true" /></Link>
            <button id="mobile-menu-trigger" type="button" aria-expanded={isMenuOpen} aria-controls="mobile-navigation" aria-label={isMenuOpen ? 'Close Menu' : 'Open Menu'} onClick={() => setIsMenuOpen(!isMenuOpen)} className="grid size-11 place-items-center rounded-md hover:bg-white/10">{isMenuOpen ? <X size={22} /> : <Menu size={22} />}</button>
          </div>
        </div>
        {isMenuOpen && <div id="mobile-navigation" className={`${siteWidth} max-h-[calc(100dvh-4rem)] space-y-1 overflow-y-auto border-t border-white/15 py-3 lg:hidden`}>
          {[['Services','/#services-section'], ['Preparation','/preparation'], ...resourceLinks, ['About','/about'], [APPOINTMENT_LABELS.availability,'/schedule']].map(([label,path]) => <Link to={path} key={path} onClick={handleNavigation} className={`${navLink} w-full`}>{label}</Link>)}
        </div>}
        {!stalled && !adminView && navigation.state === 'loading' && <div role="status" className="pointer-events-none absolute inset-x-0 top-full h-0.5 bg-emerald-500">
          <span className="sr-only">Loading page…</span>
        </div>}
      </nav>

      <main id="main-content" tabIndex={-1} className="scroll-mt-16">
        {stalled && <RouteRecovery moduleFailure
          destination={stalled.url + (navigation.location?.hash ?? '')}
          onStay={() => {
            setStalled(undefined);
            void navigate(location.pathname + location.search + location.hash, { replace: true, state: location.state, preventScrollReset: true });
          }} />}
        {adminView ? <DisplayBoundary key={location.pathname} fallback={<RouteRecovery admin moduleFailure={false} />}>
          <Suspense fallback={<p className={`${siteWidth} py-10`} role="status">Loading admin access…</p>}>
          {adminToken ? <AdminPage accessToken={adminToken} onSessionExpired={clearAdminSession} onLogout={() => {
            clearAdminSession();
            setShowAdminPage(false);
            if (adminRoute) void navigate('/');
          }} /> : <AdminLogin onLoginSuccess={() => setAdminToken(readAdminToken())} />}
          </Suspense>
        </DisplayBoundary> : <Outlet />}
      </main>

      {!proposalRoute && !adminView && !/^\/preparation\/(?:private-pilot|instrument|commercial)\/?$/.test(location.pathname) && <ChatBox />}

      <footer className="border-t border-white/10 bg-[#0f2034] text-slate-200">
        <div className={`${siteWidth} grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr]`}>
          <div><p className="font-display text-xl text-white">{SITE_NAME}</p><p className="mt-3 text-sm leading-relaxed">FAA Designated Pilot Examiner · {EXAMINER.fsdo}<br />Office: {EXAMINER.officeAddress}</p><Link to="/preparation#meeting-location" onClick={handleNavigation} className="inline-flex min-h-11 items-center text-sm underline">Practical Test Meeting Location</Link></div>
          <div><p className="font-semibold text-white">Contact</p><a href={EXAMINER.phoneHref} className="flex min-h-11 items-center text-sm underline">{EXAMINER.phone}</a><a href={examinerEmail()} className="flex min-h-11 items-center break-all text-sm underline">{EXAMINER.email}</a></div>
          <nav aria-label="Footer navigation"><p className="font-semibold text-white">Plan Your Appointment</p><div className="grid grid-cols-2 gap-x-3">{[[APPOINTMENT_LABELS.availability,'/schedule'],['Services','/#services-section'],['Preparation','/preparation'],...resourceLinks].map(([label,path]) => <Link to={path} onClick={handleNavigation} key={path} className="flex min-h-11 items-center text-sm underline">{label}</Link>)}</div></nav>
        </div>
        <p className={`${siteWidth} border-t border-white/15 py-4 text-sm text-slate-300`}>© 2026 Ryan Gauthier, DPE. All rights reserved.</p>
      </footer>
    </div>
  );
}
