import { useState, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { ChatBox } from './chat-box';
import { Menu, X, CalendarCheck } from 'lucide-react';
import { AdminPage } from './admin-page';
import { AdminLogin } from './admin-login';
import { PrivacyNotice } from './privacy-notice';
import { AnalyticsTracker } from './AnalyticsTracker';
import { getPublicPage, SITE_NAME } from '../site-metadata';

function readAdminToken() {
  try {
    const session = JSON.parse(sessionStorage.getItem('admin_session') ?? 'null');
    return typeof session?.access_token === 'string' && session.expires_at * 1000 > Date.now() ? session.access_token : '';
  } catch { return ''; }
}

export function Root() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showAdminPage, setShowAdminPage] = useState(false);
  const [adminToken, setAdminToken] = useState(readAdminToken);
  const location = useLocation();
  const navigate = useNavigate();
  const adminRoute = /^\/admin\/?$/i.test(location.pathname);
  const adminView = adminRoute || showAdminPage;

  const currentPath = location.pathname.replace(/^\/|\/$/g, '') || 'home';

  useEffect(() => {
    const page = getPublicPage(location.pathname);
    if (page && !adminRoute) {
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
      ]) {
        const meta = document.querySelector(`meta[${attribute}="${key}"]`) ?? document.createElement('meta');
        meta.setAttribute(attribute, key);
        meta.setAttribute('content', content);
        if (!meta.isConnected) document.head.append(meta);
      }
    }
    if (!adminRoute) document.querySelector('[data-admin-robots]')?.remove();

    if (adminView) {
      document.title = `Admin Dashboard | ${SITE_NAME}`;
      if (document.querySelector('[data-admin-robots]')) return;
      const noIndex = document.createElement('meta');
      noIndex.name = 'robots';
      noIndex.content = 'noindex, nofollow';
      document.head.append(noIndex);
      return () => noIndex.remove();
    }
    if (page) document.title = page.title;
  }, [location.pathname, adminView, adminRoute]);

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
    setShowAdminPage(false);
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
      <AnalyticsTracker />
      <nav className="bg-slate-900 text-white shadow-lg sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center gap-3 h-16">
            <Link
              to="/"
              onClick={handleNavigation}
              className="flex-shrink-0 hover:opacity-80 transition-opacity cursor-pointer flex items-center gap-3"
            >
              <h1 className="text-lg sm:text-2xl font-bold tracking-wider font-sans">Ryan Gauthier, DPE</h1>
            </Link>

            <div className="hidden items-center gap-1 lg:flex">
              {[['Schedule', '/schedule'], ['Services', '/#services-section'], ['Preparation', '/preparation'], ['FAQ', '/faq']].map(([title, path]) => (
                <Link key={path} to={path} onClick={title === 'Services' ? () => setIsMenuOpen(false) : handleNavigation}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold text-slate-100 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-300">
                  {title}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-1 sm:gap-4">
              <Link
                to="/schedule"
                onClick={handleNavigation}
                className="grid h-11 w-11 place-items-center bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-emerald-300"
                aria-label="Schedule Appointment"
              >
                <CalendarCheck className="w-5 h-5" />
              </Link>

              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="grid h-11 w-11 place-items-center rounded-md hover:bg-slate-800 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-300"
                aria-label="Toggle menu"
                aria-expanded={isMenuOpen}
              >
                {isMenuOpen ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </button>
            </div>
          </div>

          {/* Dropdown Menu */}
          {isMenuOpen && (
            <div className="absolute top-16 right-0 w-64 bg-slate-800 shadow-lg rounded-bl-lg border-t-2 border-emerald-400 overflow-hidden">
              <div className="py-2">
                <Link
                  to="/"
                  onClick={handleNavigation}
                  className={`block w-full text-left px-4 py-3 transition-colors ${
                    currentPath === 'home'
                      ? 'bg-emerald-400/20 text-emerald-300 border-l-4 border-emerald-400'
                      : 'text-gray-300 hover:bg-emerald-400/10 hover:text-emerald-300'
                  }`}
                >
                  Home
                </Link>
                <Link
                  to="/about"
                  onClick={handleNavigation}
                  className={`block w-full text-left px-4 py-3 transition-colors ${
                    currentPath === 'about'
                      ? 'bg-emerald-400/20 text-emerald-300 border-l-4 border-emerald-400'
                      : 'text-gray-300 hover:bg-emerald-400/10 hover:text-emerald-300'
                  }`}
                >
                  About
                </Link>
                <Link
                  to="/schedule"
                  onClick={handleNavigation}
                  className={`block w-full text-left px-4 py-3 transition-colors ${
                    currentPath === 'schedule'
                      ? 'bg-emerald-400/20 text-emerald-300 border-l-4 border-emerald-400'
                      : 'text-gray-300 hover:bg-emerald-400/10 hover:text-emerald-300'
                  }`}
                >
                  Schedule
                </Link>
                <Link
                  to="/#services-section"
                  onClick={() => { setIsMenuOpen(false); setShowAdminPage(false); }}
                  className="block w-full text-left px-4 py-3 transition-colors text-gray-300 hover:bg-emerald-400/10 hover:text-emerald-300"
                >
                  Services
                </Link>
                <Link
                  to="/preparation"
                  onClick={handleNavigation}
                  className={`block w-full text-left px-4 py-3 transition-colors ${
                    currentPath === 'preparation'
                      ? 'bg-emerald-400/20 text-emerald-300 border-l-4 border-emerald-400'
                      : 'text-gray-300 hover:bg-emerald-400/10 hover:text-emerald-300'
                  }`}
                >
                  Preparation
                </Link>
                <Link
                  to="/references"
                  onClick={handleNavigation}
                  className={`block w-full text-left px-4 py-3 transition-colors ${
                    currentPath === 'references'
                      ? 'bg-emerald-400/20 text-emerald-300 border-l-4 border-emerald-400'
                      : 'text-gray-300 hover:bg-emerald-400/10 hover:text-emerald-300'
                  }`}
                >
                  References
                </Link>
                <Link
                  to="/faq"
                  onClick={handleNavigation}
                  className={`block w-full text-left px-4 py-3 transition-colors ${
                    currentPath === 'faq'
                      ? 'bg-emerald-400/20 text-emerald-300 border-l-4 border-emerald-400'
                      : 'text-gray-300 hover:bg-emerald-400/10 hover:text-emerald-300'
                  }`}
                >
                  FAQ
                </Link>
                <Link
                  to="/debrief-digest"
                  onClick={handleNavigation}
                  className={`block w-full text-left px-4 py-3 transition-colors ${
                    currentPath === 'debrief-digest'
                      ? 'bg-emerald-400 text-emerald-900 font-semibold'
                      : 'text-gray-300 hover:bg-emerald-400/10 hover:text-emerald-300'
                  }`}
                >
                  Debrief Digest
                </Link>
              </div>
            </div>
          )}
        </div>
      </nav>

      <main>
        {adminView ? (
          adminToken ? <AdminPage accessToken={adminToken} onSessionExpired={clearAdminSession} onLogout={() => {
            clearAdminSession();
            setShowAdminPage(false);
            if (adminRoute) void navigate('/');
          }} /> : <AdminLogin onLoginSuccess={() => setAdminToken(readAdminToken())} />
        ) : (
          <Outlet />
        )}
      </main>

      <ChatBox />

      <footer className="bg-slate-900 text-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <PrivacyNotice context="footer" />
            <p className="text-gray-400">© 2026 Ryan Gauthier, DPE. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
