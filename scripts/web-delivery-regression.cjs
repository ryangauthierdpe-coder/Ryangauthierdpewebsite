// Checks production artifacts and Vercel telemetry privacy without network calls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file) {
  const source = fs.readFileSync(file, 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, name => load(path.resolve(path.dirname(file), name.endsWith('.ts') ? name : name + '.ts')));
  return mod.exports;
}
const { publicPaths, getPublicPage, SITE_URL } = load('src/app/site-metadata.ts');
const { publicPageview } = load('src/app/analytics-privacy.ts');
const { createSpeedInsightsSession } = load('src/app/speed-insights-privacy.ts');
const host = JSON.parse(fs.readFileSync('vercel.json'));
assert.equal(host.cleanUrls, true);
assert.equal(host.trailingSlash, false);
assert.ok(!host.rewrites?.some(r => r.source === '/appointment-proposal'));
const sitemap = fs.readFileSync('dist/sitemap.xml', 'utf8');
const normalize = value => value.replaceAll('&amp;', '&');
const titles = new Set(), descriptions = new Set();
const assets = html => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
for (const route of publicPaths) {
  const html = fs.readFileSync(`dist${route === '/' ? '/index' : route}.html`, 'utf8');
  const page = getPublicPage(route);
  const title = normalize(html.match(/<title>(.*?)<\/title>/)[1]);
  const description = normalize(html.match(/<meta name="description" content="([^"]*)"/)[1]);
  assert.equal(title, page.title);
  assert.equal(description, page.description);
  assert.ok(html.includes(`rel="canonical" href="${page.url}"`));
  assert.ok(html.includes(`property="og:url" content="${page.url}"`));
  assert.ok(html.includes('name="referrer" content="strict-origin"'));
  assert.ok(sitemap.includes(`<loc>${page.url}</loc>`));
  assert.ok(assets(html).some(x => x.endsWith('.js')));
  assert.equal(html.includes('data-home-hero'), route === '/');
  if (route === '/') assert.match(html, /href="\/assets\/dpe-runway-hero-[\w-]+\.webp" data-home-hero/);
  assets(html).forEach(asset => assert.ok(fs.existsSync(`dist${asset}`)));
  titles.add(title); descriptions.add(description);
}
assert.equal(titles.size, publicPaths.length);
assert.equal(descriptions.size, publicPaths.length);
for (const route of ['/admin', '/appointment-proposal']) {
  const html = fs.readFileSync(`dist${route}.html`, 'utf8');
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /name="referrer" content="no-referrer"/);
  assert.doesNotMatch(html, /rel="canonical"|name="description"|property="og:|application\/ld\+json|data-home-hero/);
  assert.ok(assets(html).some(x => x.endsWith('.js')));
  assert.ok(!sitemap.includes(route));
}
const privateHeaders = host.headers.find(rule => rule.source === '/appointment-proposal').headers;
for (const [key, value] of [['X-Robots-Tag', 'noindex, nofollow'], ['Cache-Control', 'no-store'], ['Referrer-Policy', 'no-referrer']]) {
  assert.ok(privateHeaders.some(h => h.key === key && h.value === value));
}
const fake = 'fixture@example.test';
const sample = new URL(`/references/?q=${encodeURIComponent(fake)}#fixture-token`, SITE_URL).href;
assert.deepEqual(publicPageview({ type: 'pageview', url: sample, payload: { ftn: 'fictional' } }, sample, 'https://www.google.com/'), {
  type: 'pageview', url: 'https://dperyan.com/references',
});
assert.equal(publicPageview({ type: 'event', url: sample }, sample), null);
assert.equal(publicPageview({ type: 'pageview', url: sample }, sample, `https://example.test/?q=${fake}`), null);
for (const route of ['/admin', '/appointment-proposal#fixture-token', '/bookings/fictional', '/email-preview', '/references/unknown']) {
  const privateUrl = new URL(route, SITE_URL).href;
  assert.equal(publicPageview({ type: 'pageview', url: privateUrl }, privateUrl), null);
  assert.equal(publicPageview({ type: 'pageview', url: sample }, privateUrl), null);
  assert.equal(createSpeedInsightsSession(privateUrl), null);
}
assert.equal(publicPageview({ type: 'pageview', url: sample }, 'https://staging.example.test/references'), null);
assert.equal(createSpeedInsightsSession('https://staging.example.test/references'), null);
assert.equal(createSpeedInsightsSession(''), null);

async function verifySpeedInsights() {
  const { injectSpeedInsights } = await import('@vercel/speed-insights');
  let currentUrl = sample;
  const session = createSpeedInsightsSession(sample);
  const vital = { type: 'vital', url: sample, route: '/references' };
  const scripts = [];
  // Exercise the real SDK's script configuration and callback registration
  // without loading a remote script or transmitting any metrics.
  global.window = {};
  global.document = {
    createElement: () => ({ dataset: {} }),
    head: { querySelector: () => scripts[0], appendChild: script => scripts.push(script) },
  };
  try {
    const options = session.options(() => currentUrl);
    injectSpeedInsights({ framework: 'react', ...options });
    injectSpeedInsights({ framework: 'react', ...options });
    assert.equal(scripts.length, 1);
    assert.equal(scripts[0].src, '/_vercel/speed-insights/script.js');
    assert.equal(scripts[0].dataset.endpoint, '/_vercel/speed-insights/vitals');
    assert.equal(scripts[0].dataset.route, '/references');
    assert.equal(scripts[0].dataset.softNavs, 'false');
    assert.equal(window.siq.length, 1);
    const [action, beforeSend] = window.siq[0];
    assert.equal(action, 'beforeSend');
    const canonical = { type: 'vital', route: '/references', url: 'https://dperyan.com/references' };
    assert.deepEqual(beforeSend({ ...vital, extra: fake }), canonical);
    assert.equal(beforeSend({ ...vital, route: `/references?q=${fake}` }), null);
    assert.equal(beforeSend({ ...vital, type: 'pageview' }), null);
    assert.equal(beforeSend({ ...vital, url: 'https://example.test/references' }), null);
    assert.equal(beforeSend({ ...vital, url: `${SITE_URL}appointment-proposal#fixture-token` }), null);
    currentUrl = `${SITE_URL}references?q=another-test#anchor`;
    assert.deepEqual(beforeSend(vital), canonical);
    currentUrl = `${SITE_URL}appointment-proposal#fixture-token`;
    assert.equal(beforeSend(vital), null);
    currentUrl = sample;
    assert.equal(beforeSend(vital), null, 'must not resume after leaving the entry route');

    const adminOverlay = createSpeedInsightsSession(sample);
    assert.equal(adminOverlay.canReport(sample, false), false);
    assert.equal(adminOverlay.options(() => sample).beforeSend(vital), null);
    const publicTransition = createSpeedInsightsSession(sample);
    assert.equal(publicTransition.canReport(`${SITE_URL}schedule`), false);
    assert.equal(publicTransition.options(() => sample).beforeSend(vital), null);
  } finally {
    delete global.window;
    delete global.document;
  }
}

verifySpeedInsights().then(() => {
  console.log('Web delivery checks passed: 12 direct route artifacts, private headers, SEO metadata, and canonical Analytics and Speed Insights payloads.');
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
