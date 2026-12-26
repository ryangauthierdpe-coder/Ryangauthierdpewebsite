const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const ts = require('typescript');
const { createMemoryRouter } = require('react-router');

const moduleExports = {};
const source = fs.readFileSync('src/app/deployment-recovery.ts', 'utf8');
new Function('exports', ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText)(moduleExports);
const { importPage, loadNavigationPage, ModuleLoadError, newerDeployment, stalledNavigationEvent } = moduleExports;

const deployA = randomUUID(), deployB = randomUUID();
const apps = new Map([
  [deployA, { '/assets/faq-old.js': 'Old FAQ' }],
  [deployB, { '/assets/faq-new.js': 'Updated FAQ', '/assets/references-new.js': 'References' }],
]);
let active = deployA;
const fetchAsset = async path => {
  const file = apps.get(active)[path];
  if (file) return file;
  throw new TypeError(`Failed to fetch dynamically imported module: https://fixture.test${path}`);
};
const routes = (assets, events) => [
  { path: '/preparation', Component: () => null },
  { path: '/schedule', Component: () => null },
  ...Object.entries(assets).map(([path, asset]) => ({
    path, Component: () => null, loader: ({ request }) => loadNavigationPage(() => fetchAsset(asset), request, events),
  })),
];
const marker = content => ({ content, dataset: { manifest: '/site-version.json' } });
const aborted = new AbortController();
const atFailure = target => new Promise(resolve => target.addEventListener(stalledNavigationEvent, event => {
  event.preventDefault();
  resolve(event.detail);
}, { once: true }));

(async () => {
  const before = global.fetch;
  try {
    global.fetch = async (url, init) => {
      assert.equal(url, '/site-version.json');
      assert.equal(init.cache, 'no-store');
      return Response.json({ version: active });
    };
    const events = new EventTarget();
    const oldRoutes = routes({ '/faq': '/assets/faq-old.js' }, events);
    const initial = createMemoryRouter(oldRoutes, { initialEntries: ['/preparation'] });
    await initial.navigate('/faq');
    assert.ok(Object.values(initial.state.loaderData).includes('Old FAQ'));
    initial.dispose();
    const old = createMemoryRouter(oldRoutes, { initialEntries: ['/preparation#meeting-location'] });
    assert.equal(await newerDeployment(marker(deployA), aborted.signal), false);
    active = deployB;
    const failed = atFailure(events);
    const pending = old.navigate('/faq?q=fixture#credit');
    const failure = await failed;
    assert.equal(old.state.location.pathname, '/preparation', 'Failed import must leave the existing route mounted');
    assert.equal(old.state.location.hash, '#meeting-location');
    assert.equal(old.state.navigation.location.hash, '#credit');
    assert.match(failure.url, /\/faq\?q=fixture$/);
    assert.equal(await newerDeployment(marker(deployA), aborted.signal), true);
    assert.equal(old.state.errors, null, 'Do not replace the current screen with the router error boundary');

    // Keeping work cancels the failed navigation rather than reloading.
    await old.navigate('/preparation#meeting-location', { replace: true });
    await pending;
    assert.ok(failure.signal.aborted);
    assert.equal(old.state.navigation.state, 'idle');
    old.dispose();

    const form = createMemoryRouter(oldRoutes, { initialEntries: ['/schedule'] });
    const formFailed = atFailure(events);
    const formNav = form.navigate('/faq');
    await formFailed;
    assert.equal(form.state.matches.at(-1).route.path, '/schedule');
    assert.equal(form.state.errors, null);
    form.dispose();
    await formNav;

    // Only an explicit fresh document creates a router using the new chunks.
    const fresh = createMemoryRouter(routes({ '/faq': '/assets/faq-new.js' }, events), { initialEntries: ['/preparation'] });
    await fresh.navigate('/faq?q=fixture#credit');
    assert.equal(fresh.state.location.hash, '#credit');
    assert.ok(Object.values(fresh.state.loaderData).includes('Updated FAQ'));
    assert.equal(await newerDeployment(marker(deployB), aborted.signal), false);
    fresh.dispose();

    // Offline or invalid responses never claim a new version. Boot failures
    // without a mounted shell and unrelated app errors still reject normally.
    global.fetch = async () => { throw new TypeError('Offline'); };
    assert.equal(await newerDeployment(marker(deployA), aborted.signal), false);
    await assert.rejects(loadNavigationPage(() => fetchAsset('/assets/faq-old.js'), new Request('https://fixture.test/faq'), new EventTarget()), ModuleLoadError);
    await assert.rejects(importPage(async () => { throw new TypeError('Cannot read properties of undefined'); }), /Cannot read properties/);
    await assert.rejects(importPage(async () => { throw new TypeError('Unable to preload CSS'); }), ModuleLoadError);
    console.log('Deployment recovery passed: older routes across asset replacement, in-place recovery, explicit fresh navigation, and offline fallback.');
  } finally { global.fetch = before; }
})().catch(error => { console.error(error); process.exitCode = 1; });
