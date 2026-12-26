import { createBrowserRouter } from "react-router";
import { Root } from './components/Root';
import { HomePage } from './components/home-page';
import { PageLoading } from './components/site-ui';
import { legacyHashDestination } from './site-metadata';

const initialDestination = window.location.pathname === '/' ? legacyHashDestination(window.location) : undefined;
if (initialDestination) {
  window.history.replaceState(window.history.state, '', initialDestination);
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    hydrateFallbackElement: <PageLoading />,
    children: [
      { index: true, Component: HomePage },
      { path: "about", lazy: async () => ({ Component: (await import('./components/about-page')).AboutPage }) },
      { path: "schedule", lazy: async () => ({ Component: (await import('./components/schedule-page')).SchedulePage }) },
      { path: "appointment-proposal", lazy: async () => ({ Component: (await import('./components/appointment-proposal-page')).AppointmentProposalPage }) },
      { path: "preparation", lazy: async () => ({ Component: (await import('./components/preparation-center')).PreparationCenter }) },
      { path: "preparation/private-pilot", lazy: async () => ({ Component: (await import('./components/preparation-center')).PrivatePreparationPage }) },
      { path: "preparation/instrument", lazy: async () => ({ Component: (await import('./components/preparation-center')).InstrumentPreparationPage }) },
      { path: "preparation/commercial", lazy: async () => ({ Component: (await import('./components/preparation-center')).CommercialPreparationPage }) },
      { path: "references", lazy: async () => ({ Component: (await import('./components/references-page')).ReferencesPage }) },
      { path: "faq", lazy: async () => ({ Component: (await import('./components/faq-page')).FAQPage }) },
      { path: "debrief-digest", lazy: async () => ({ Component: (await import('./components/debrief-digest-page')).DebriefDigestPage }) },
      { path: "admin", element: null },
    ],
  },
]);

window.addEventListener('hashchange', () => {
  const destination = window.location.pathname === '/' ? legacyHashDestination(window.location) : undefined;
  if (destination) void router.navigate(destination, { replace: true });
});
