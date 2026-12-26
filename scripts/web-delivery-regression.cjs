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
const { publications } = load('src/app/official-references.ts');
const { faqSections, searchFaq } = load('src/app/components/faq-content.ts');
const { formatReferenceDate, libraryReview, guideReviews, checklistReviews } = load('src/app/reference-review.ts');
const { publicPageview } = load('src/app/analytics-privacy.ts');
const { createSpeedInsightsSession } = load('src/app/speed-insights-privacy.ts');
const host = JSON.parse(fs.readFileSync('vercel.json'));
assert.equal(host.cleanUrls, true);
assert.equal(host.trailingSlash, false);
assert.ok(!host.rewrites?.some(r => r.source === '/appointment-proposal'));
const buildDir = process.env.WEB_DELIVERY_DIST ?? 'dist';
const cachedAssets = host.headers.find(rule => rule.source === '/assets/:path*');
assert.ok(cachedAssets.headers.some(header => header.key === 'Cache-Control' && header.value === 'public, max-age=31536000, immutable'));
const cachePolicy = source => host.headers.find(rule => rule.source === source)?.headers.find(header => header.key === 'Cache-Control')?.value;
assert.equal(cachePolicy('/site-version.json'), 'no-store');
for (const source of ['/', '/:page(about|schedule|preparation|references|faq|debrief-digest)', '/preparation/:guide(private-pilot|instrument|commercial)']) {
  assert.equal(cachePolicy(source), 'public, max-age=0, must-revalidate');
}
const { version } = JSON.parse(fs.readFileSync(`${buildDir}/site-version.json`, 'utf8'));
assert.match(version, /^[a-f0-9-]{36}$/i);
const hasBuildMarker = html => {
  const marker = html.match(/<meta name="dpe-build" content="([^"]+)" data-manifest="([^"]+)"/);
  assert.equal(marker?.[1], version);
  assert.ok(marker?.[2].endsWith('/site-version.json'));
};
for (const asset of fs.readdirSync(`${buildDir}/assets`)) {
  assert.match(asset, /-[\w-]{8}\.[\w.]+$/, 'Only fingerprinted build files belong under the immutable assets path');
}
const sitemap = fs.readFileSync(`${buildDir}/sitemap.xml`, 'utf8');
const robots = fs.readFileSync(`${buildDir}/robots.txt`, 'utf8');
if (!process.argv.includes('--make-preview') || !/^Disallow: \/$/m.test(robots)) {
  assert.match(robots, /^Sitemap: https:\/\/dperyan\.com\/sitemap\.xml$/m);
  assert.doesNotMatch(robots, /^Disallow:\s*\S/m);
}
assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]), publicPaths.map(route => getPublicPage(route).url));
const normalize = value => value.replaceAll('&amp;', '&');
const titles = new Set(), descriptions = new Set();
const assets = html => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
const faqItems = faqSections.flatMap(section => section.items);
assert.equal(faqSections.length, 7);
assert.equal(new Set([...faqSections, ...faqItems].map(entry => entry.id)).size, faqSections.length + faqItems.length);
for (const [query, expected] of [
  ['XC assignment', 'cross-country-scenario'], ['EFB failure', 'efb-and-automation'], ['FOI exemption', 'instructor-knowledge-tests'],
  ['stall horn', 'slow-flight-and-stalls'], ['weather no fee', 'cancellation-and-weather'], ['Basic Med', 'basicmed'],
  ['AATD LOA', 'training-devices'], ['CMEC', 'basicmed'], ['electronic flight bags', 'efb-and-automation'],
  ['225 headset', 'examiner-loading'], ['written confirmation', 'request-an-appointment'],
]) assert.ok(searchFaq(query).some(section => section.items.some(item => item.id === expected)), `FAQ search failed: ${query}`);
assert.deepEqual(searchFaq('made-up-no-match-xyzw'), []);
const routeContent = {
  '/': 'How It Works', '/about': 'Professional Qualifications', '/schedule': 'Select Service Type',
  '/preparation': 'Where to Meet on Test Day', '/preparation/private-pilot': 'Private Pilot — Airplane Preparation Guide',
  '/preparation/instrument': 'Instrument Rating — Airplane Preparation Guide',
  '/preparation/commercial': 'Commercial Pilot — Airplane Preparation Guide',
  '/references': 'Frequently Used References', '/faq': 'Frequently Asked Questions', '/debrief-digest': 'Why It Matters',
};
const guideStandards = {
  '/preparation/private-pilot': publications['private-pilot-acs'],
  '/preparation/instrument': publications['instrument-airplane-acs'],
  '/preparation/commercial': publications['commercial-pilot-acs'],
};
for (const route of publicPaths) {
  const html = fs.readFileSync(`${buildDir}${route === '/' ? '/index' : route}.html`, 'utf8');
  hasBuildMarker(html);
  const page = getPublicPage(route);
  const title = normalize(html.match(/<title>(.*?)<\/title>/)[1]);
  const description = normalize(html.match(/<meta name="description" content="([^"]*)"/)[1]);
  assert.equal(title, page.title);
  assert.equal(description, page.description);
  assert.ok(html.includes(`rel="canonical" href="${page.url}"`));
  assert.ok(html.includes(`property="og:url" content="${page.url}"`));
  if (['/', '/about', '/schedule', '/preparation'].includes(route)) {
    assert.match(description, /Westerly State Airport \(WST\)/);
    assert.equal(normalize(html.match(/<meta property="og:description" content="([^"]*)"/)[1]), description);
  }
  assert.ok(html.includes('name="referrer" content="strict-origin"'));
  assert.equal((html.match(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?/g) ?? []).length, 1);
  assert.ok(sitemap.includes(`<loc>${page.url}</loc>`));
  assert.ok(assets(html).some(x => x.endsWith('.js')));
  assert.ok(html.includes(`id="root" data-prerendered-path="${route}"`));
  const main = html.match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.equal((main.match(/<h1\b/g) ?? []).length, 1, `${route} must have one H1`);
  assert.ok(normalize(main).includes(routeContent[route]), `${route} missing public content`);
  if (guideStandards[route]) {
    for (const standard of Object.values(guideStandards)) {
      assert.equal(main.includes(`href="${standard.href}"`), standard === guideStandards[route],
        `${route} should link to its matching airplane ACS only`);
    }
    assert.ok(main.includes(`href="${publications['ac-61-65'].pdf}"`), `${route} should link to the cited endorsement edition`);
    const review = guideReviews[route.split('/').at(-1)];
    assert.ok(main.toLowerCase().includes(`guide revision: <time datetime="${review.revisedOn}">${review.revisedOn}</time>`));
    if (review.requirementsReview) assert.ok(main.includes(formatReferenceDate(review.requirementsReview.verifiedOn)));
    else assert.doesNotMatch(main, /Requirements last verified:/);
  }
  if (route === '/') {
    assert.match(main, /href="\/faq#practical-test-credit"/);
    assert.match(main, /A booking does not preserve credit/);
    const verified = Object.values(checklistReviews).filter(review => review.requirementsReview);
    if (!verified.length) assert.doesNotMatch(main, /Requirements last verified:/);
    for (const review of verified) assert.ok(main.includes(formatReferenceDate(review.requirementsReview.verifiedOn)));
  }
  if (route === '/faq') {
    assert.match(main, /aria-label="FAQ categories"/);
    for (const entry of [...faqSections, ...faqItems]) {
      assert.ok(main.includes(`id="${entry.id}"`), `Missing FAQ anchor: ${entry.id}`);
      assert.ok(main.includes(`href="/faq#${entry.id}"`), `Missing FAQ permalink: ${entry.id}`);
    }
    assert.equal((main.match(/<details\b/g) ?? []).length, faqItems.length);
    assert.doesNotMatch(main, />Q: |±100 feet/);
    for (const { href } of faqItems.flatMap(item => [...item.links ?? [], ...item.references ?? []])) {
      if (!href.startsWith('/')) continue;
      const [pagePath, fragment] = href.split('#');
      const target = fs.readFileSync(`${buildDir}${pagePath === '/' ? '/index' : pagePath}.html`, 'utf8');
      if (fragment) assert.ok(target.includes(`id="${fragment}"`), `Broken FAQ resource anchor: ${href}`);
    }
    assert.match(main, /id="practical-test-credit"/);
    assert.match(main, /pass the remaining portion within 60 days/);
    assert.match(main, /two calendar months after the month the test began/);
    assert.match(main, /graduation certificate from an FAA-certificated pilot school/);
    assert.match(main, /within 60 days of hiring/);
    assert.match(main, /refresher training at least every two years/);
    assert.match(main, /at least one year after employment ends/);
    assert.match(main, /at least five years after expiration or discontinuance of use/);
    assert.match(main, /not as a separate FAA eligibility or document-submission requirement/);
    assert.match(main, /confirms or manages through its FTSP Portal account/);
    assert.doesNotMatch(main, /resumed within 60 days in accordance|Must be endorsed by authorized/);
  }
  if (route === '/preparation/instrument') {
    assert.match(main, /preceding the month of application/);
    assert.match(main, /within two calendar months before the practical test date/);
    assert.match(main, /The same qualifying training may satisfy both rules/);
    assert.match(main, /within 2 calendar months preceding the date of the test and has satisfactory knowledge/);
  }
  if (route === '/preparation') {
    const milestones = ['After Confirmation', 'Approximately 10 Days Before', 'About a Week Before', 'Before Test Day'];
    assert.deepEqual(milestones.map(label => main.indexOf(label)).sort((a, b) => a - b), milestones.map(label => main.indexOf(label)));
    assert.ok(milestones.every(label => main.includes(label)));
    assert.match(main, /send it as soon as practical/);
    assert.match(main, /one week before your test/);
    assert.match(main, /actual practical test flight/);
    assert.match(main, /Preparing for Your Practical Test/);
    assert.match(main, /Assigned Cross-Country Scenario/);
    assert.match(main, /Examiner Weight<\/dt><dd[^>]+>225(?:<!-- -->)?\s*<span[^>]*>lbs/);
    assert.match(main, /Headset only/);
    assert.match(main, /Test-Day Essentials/);
    assert.match(main, /Advance Submissions/);
    assert.doesNotMatch(main, /Shared Preparation Timeline/);
    assert.doesNotMatch(main, /Save Draft|Send Scenario|Mark Sent Externally/);
  }
  if (route === '/references') {
    const { comprehensiveReview, latestAudit } = libraryReview;
    const reviewedOn = comprehensiveReview && comprehensiveReview.reviewedOn > latestAudit.reviewedOn
      ? comprehensiveReview.reviewedOn : latestAudit.reviewedOn;
    const label = 'References Last Reviewed:';
    assert.ok(main.includes(label) && main.indexOf(label) < main.indexOf('Frequently Used References'));
    assert.ok(main.toLowerCase().includes(`<time datetime="${reviewedOn}">${formatReferenceDate(reviewedOn).toLowerCase()}</time>`));
    assert.match(main, /review selected references/);
    assert.doesNotMatch(main, /Partial Reference Review|Comprehensive Reference Review/);
    const standard = publications['private-pilot-acs'];
    assert.ok(main.includes(standard.code) && main.toLowerCase().includes(`<time datetime="${standard.effectiveDate}">`));
  }
  if (['/', '/about', '/schedule', '/preparation'].includes(route)) {
    assert.match(main, /Westerly State Airport \(WST\)/);
    assert.doesNotMatch(main, /Other airports are accommodated|alternate testing locations/i);
  }
  assert.ok(!/admin_session|calendar\/busy-times/.test(main), `${route} exposed private data`);
  for (const [field] of main.matchAll(/<input\b[^>]*\bname="(?:name|email|applicantName)"[^>]*>/g)) {
    assert.ok(!/\bvalue="[^"]+"/.test(field), `${route} prefilled a personal field`);
  }
  assert.ok(html.includes('href="/schedule"') && html.includes('href="/preparation"'));
  for (const image of main.matchAll(/<img\b[^>]*>/g)) assert.match(image[0], /\balt="[^"]*"/);
  for (const match of main.matchAll(/srcSet="([^"]+)"/gi)) {
    for (const candidate of match[1].split(',')) assert.ok(fs.existsSync(`${buildDir}${candidate.trim().split(' ')[0]}`));
  }
  if (route === '/') {
    assert.match(main, /dpe-runway-hero-640-[\w-]+\.webp 640w/);
    assert.match(main, /dpe-winged-emblem-384-[\w-]+\.webp 384w/);
    assert.match(main, /<img\b[^>]*dpe-examiner-[^>]*loading="lazy"/);
    assert.match(html, /"@type":"WebSite"/);
  }
  if (route === '/about') assert.match(html, /"@type":"Person".*"jobTitle":"FAA Designated Pilot Examiner"/);
  if (route === '/faq') assert.match(main, /<details\b[\s\S]*?<summary\b[\s\S]*?<\/summary>[\s\S]*?<p\b[^>]*>[^<]+<\/p>/);
  if (route === '/schedule') assert.doesNotMatch(main, /Checking live availability|<form\b|<input\b/);
  assets(html).forEach(asset => assert.ok(fs.existsSync(`${buildDir}${asset}`)));
  titles.add(title); descriptions.add(description);
}
assert.equal(titles.size, publicPaths.length);
assert.equal(descriptions.size, publicPaths.length);
for (const route of ['/admin', '/appointment-proposal']) {
  const html = fs.readFileSync(`${buildDir}${route}.html`, 'utf8');
  hasBuildMarker(html);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /name="referrer" content="no-referrer"/);
  assert.doesNotMatch(html, /rel="canonical"|name="description"|property="og:|application\/ld\+json|data-prerendered-path/);
  assert.match(html, /<div id="root"><\/div>/);
  assert.ok(assets(html).some(x => x.endsWith('.js')));
  assert.ok(!sitemap.includes(route));
}
for (const source of ['/admin/:path*', '/appointment-proposal']) {
  const privateHeaders = host.headers.find(rule => rule.source === source).headers;
  for (const [key, value] of [['X-Robots-Tag', 'noindex, nofollow'], ['Cache-Control', 'no-store'], ['Referrer-Policy', 'no-referrer']]) {
    assert.ok(privateHeaders.some(h => h.key === key && h.value === value));
  }
}
assert.equal(host.rewrites, undefined, 'unmatched URLs must not fall back to public HTML');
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
  console.log('Web delivery checks passed: ten prerendered public pages, two private shells, sitemap, SEO metadata, responsive assets, and telemetry privacy.');
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
