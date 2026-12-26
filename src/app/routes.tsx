import { createBrowserRouter } from 'react-router';
import { createRoutes, loadPublicRoute } from './route-definitions';
import { legacyHashDestination } from './site-metadata';

export async function createSiteRouter(prerenderedPath?: string) {
  const { location, history } = window;
  const initialDestination = location.pathname === '/' ? legacyHashDestination(location) : undefined;
  if (initialDestination) history.replaceState(history.state, '', initialDestination);

  const readyPage = await loadPublicRoute(location.pathname);
  const hydrate = !location.search && !location.hash && prerenderedPath === readyPage?.path && Boolean(readyPage);
  const router = createBrowserRouter(createRoutes(readyPage));
  window.addEventListener('hashchange', () => {
    const destination = location.pathname === '/' ? legacyHashDestination(location) : undefined;
    if (destination) void router.navigate(destination, { replace: true });
  });
  return { router, hydrate };
}
