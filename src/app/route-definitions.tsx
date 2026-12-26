import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import { Root } from './components/Root';
import { PageLoading } from './components/site-ui';
import type { PublicPath } from './site-metadata';

// These loaders are used by the browser and the build-time renderer.
const publicLoaders = {
  '/': () => import('./components/home-page').then(module => module.HomePage),
  '/about': () => import('./components/about-page').then(module => module.AboutPage),
  '/schedule': () => import('./components/schedule-page').then(module => module.SchedulePage),
  '/preparation': () => import('./components/preparation-center').then(module => module.PreparationCenter),
  '/preparation/private-pilot': () => import('./components/preparation-guide-pages').then(module => module.PrivatePreparationPage),
  '/preparation/instrument': () => import('./components/preparation-guide-pages').then(module => module.InstrumentPreparationPage),
  '/preparation/commercial': () => import('./components/preparation-guide-pages').then(module => module.CommercialPreparationPage),
  '/references': () => import('./components/references-page').then(module => module.ReferencesPage),
  '/faq': () => import('./components/faq-page').then(module => module.FAQPage),
  '/debrief-digest': () => import('./components/debrief-digest-page').then(module => module.DebriefDigestPage),
} satisfies Record<PublicPath, () => Promise<ComponentType>>;

type ReadyPage = { path: PublicPath; Component: ComponentType };

export async function loadPublicRoute(pathname: string): Promise<ReadyPage | undefined> {
  const path = (pathname.toLowerCase().replace(/\/$/, '') || '/') as PublicPath;
  if (!Object.prototype.hasOwnProperty.call(publicLoaders, path)) return;
  return { path, Component: await publicLoaders[path]() };
}

export function createRoutes(readyPage?: ReadyPage, publicOnly = false): RouteObject[] {
  const publicRoutes: RouteObject[] = Object.entries(publicLoaders).map(([path, load]) => {
    const component = readyPage?.path === path
      ? { Component: readyPage.Component }
      : { lazy: async () => ({ Component: await load() }) };
    return path === '/' ? { index: true, ...component } : { path: path.slice(1), ...component };
  });
  return [{
    path: '/',
    Component: Root,
    hydrateFallbackElement: <PageLoading />,
    children: publicOnly ? publicRoutes : [
      ...publicRoutes,
      { path: 'appointment-proposal', lazy: async () => ({ Component: (await import('./components/appointment-proposal-page')).AppointmentProposalPage }) },
      { path: 'admin', element: null },
    ],
  }];
}
