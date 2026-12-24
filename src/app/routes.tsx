import { createBrowserRouter } from "react-router";
import { Root } from './components/Root';
import { HomePage } from './components/home-page';
import { legacyHashDestination } from './site-metadata';

const initialDestination = legacyHashDestination(window.location);
if (initialDestination) {
  window.history.replaceState(window.history.state, '', initialDestination);
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    hydrateFallbackElement: <p className="mx-auto max-w-6xl px-5 py-10 text-slate-700" role="status">Loading page…</p>,
    children: [
      { index: true, Component: HomePage },
      { path: "about", lazy: async () => ({ Component: (await import('./components/about-page')).AboutPage }) },
      { path: "schedule", lazy: async () => ({ Component: (await import('./components/schedule-page')).SchedulePage }) },
      { path: "preparation", lazy: async () => ({ Component: (await import('./components/preparation-page')).PreparationPage }) },
      { path: "references", lazy: async () => ({ Component: (await import('./components/references-page')).ReferencesPage }) },
      { path: "faq", lazy: async () => ({ Component: (await import('./components/faq-page')).FAQPage }) },
      { path: "debrief-digest", lazy: async () => ({ Component: (await import('./components/debrief-digest-page')).DebriefDigestPage }) },
      { path: "admin", element: null },
    ],
  },
]);

window.addEventListener('hashchange', () => {
  const destination = legacyHashDestination(window.location);
  if (destination) void router.navigate(destination, { replace: true });
});
