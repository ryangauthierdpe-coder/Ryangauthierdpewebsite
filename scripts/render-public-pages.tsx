import { writeFile } from 'node:fs/promises';
import { renderToString } from 'react-dom/server';
import { createMemoryRouter } from 'react-router';
import App from '../src/app/App';
import { createRoutes, loadPublicRoute } from '../src/app/route-definitions';
import { publicPaths } from '../src/app/site-metadata';

// This isolated build process must not load live data. Browser effects and
// handlers never run here; any accidental render-time fetch fails the build.
globalThis.fetch = () => { throw new Error('Public prerender must not fetch live data'); };

async function renderPublicPages() {
  const pages: Record<string, string> = {};
  for (const path of publicPaths) {
    const ready = await loadPublicRoute(path);
    if (!ready) throw new Error(`Missing public route: ${path}`);
    const router = createMemoryRouter(createRoutes(ready, true), { initialEntries: [path] });
    try {
      const html = renderToString(<App router={router} />);
      if (!/<main\b/.test(html) || !/<h1\b/.test(html)) throw new Error(`Public page did not render: ${path}`);
      pages[path] = html;
    } finally {
      router.dispose();
    }
  }
  await writeFile(process.argv[2], JSON.stringify(pages));
}

// Start after this module can finish evaluation: lazy Rollup chunks may
// import shared definitions from the entry chunk.
void renderPublicPages().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
