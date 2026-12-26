// Local report only. Does not write source files, set verification dates, or publish.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const app = path.join(root, 'src/app');
const modules = new Map();
function load(stem) {
  const file = ['', '.ts', '.tsx'].map(ext => stem + ext).find(candidate => fs.existsSync(candidate));
  assert.ok(file, `Missing module: ${stem}`);
  if (modules.has(file)) return modules.get(file).exports;
  const module = { exports: {} };
  modules.set(file, module);
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  new Function('module', 'exports', 'require', outputText)(module, module.exports,
    name => load(path.resolve(path.dirname(file), name)));
  return module.exports;
}
const catalog = load(path.join(app, 'official-references'));
const { libraryReview, guideReviews, checklistReviews } = load(path.join(app, 'reference-review'));
const { referenceResources } = load(path.join(app, 'reference-library'));
const inventory = new Map();
const linkOwners = new Map();
const record = (id, data) => {
  if (!inventory.has(id)) inventory.set(id, { id, ...data, urls: new Set(), uses: new Map() });
  return inventory.get(id);
};
const official = href => {
  try {
    const url = new URL(href);
    return url.protocol === 'https:' && /(^|\.)(faa\.gov|ecfr\.gov|govinfo\.gov|federalregister\.gov|aviationweather\.gov|weather\.gov)$/i.test(url.hostname);
  } catch { return false; }
};
const canonical = href => {
  const url = new URL(href);
  return url.origin + url.pathname.toLowerCase().replace(/\/$/, '') + url.search;
};
function addLink(item, href) {
  if (!official(href)) return;
  const key = canonical(href);
  const owners = linkOwners.get(key) ?? new Set();
  owners.add(item.id);
  linkOwners.set(key, owners);
  item.urls.add(href.split('#')[0]);
}
function addUse(item, use) {
  const key = `${use.location} ${use.section}`;
  if (!item.uses.has(key) || use.basis === 'link') item.uses.set(key, use);
}
for (const item of referenceResources) {
  const { id, href, title, code, issuedDate, effectiveDate, revision, source, verification, applicability } = item;
  const entry = record(id, { href, title, code, issuedDate, effectiveDate, revision, source, verification, applicability });
  addUse(entry, { location: `/references#resource-${id}`, section: title, basis: 'library' });
  addLink(entry, href);
  for (const link of item.links ?? []) addLink(entry, link.href);
}
for (const [id, publication] of Object.entries(catalog.publications)) {
  const already = inventory.get(id);
  if (already) for (const key of ['href', 'title', 'revision', 'issuedDate', 'effectiveDate', 'verification']) {
    assert.deepEqual(already[key], publication[key], `${id}: library metadata diverges (${key})`);
  }
  const entry = record(id, publication);
  addLink(entry, publication.href);
  addLink(entry, publication.pdf);
  addLink(entry, publication.verification?.source);
}
for (const { id, title, href, ...review } of catalog.targetedReferenceChecks) {
  const entry = record(id, { title, href });
  entry.targetedChecks = [...(entry.targetedChecks ?? []), { href, ...review }];
  addLink(entry, href);
  addLink(entry, review.source);
}
for (const item of referenceResources) for (const link of item.links ?? []) {
  if (official(link.href)) for (const id of linkOwners.get(canonical(link.href)) ?? []) {
    addUse(inventory.get(id), { location: `/references#resource-${item.id}`, section: item.title, basis: 'library link' });
  }
}
function cfr(number) {
  const id = `section-${number.replace('.', '-')}`;
  const entry = record(id, { title: `14 CFR § ${number}`, href: catalog.CFR_SECTION(number), source: 'Regulation' });
  addLink(entry, entry.href);
  return entry;
}
function fromLink(href, use) {
  const owners = new Set(linkOwners.get(canonical(href)));
  const url = new URL(href);
  if (url.hostname.endsWith('ecfr.gov') && url.pathname.includes('/title-14/')) {
    const section = /\/section-(\d+\.\d+)/.exec(url.pathname)?.[1];
    const part = /\/part-(\d+)/.exec(url.pathname)?.[1] ?? section?.split('.')[0];
    if (section) owners.add(cfr(section).id);
    if (part && inventory.has(`part-${part}`)) owners.add(`part-${part}`);
  }
  for (const [pattern, id] of [
    [/\/phak\/chapter-/i, 'phak'], [/\/airplane_handbook\//i, 'afh'],
    [/\/instrument_procedures_handbook\//i, 'iph'], [/\/aviation_instructors_handbook\//i, 'instructor-handbook'],
    [/\/atpubs\/aim_html\//i, 'aim'],
  ]) if (pattern.test(url.pathname)) owners.add(id);
  if (!owners.size) {
    const id = `link:${canonical(href)}`;
    record(id, { href, title: url.pathname.split('/').filter(Boolean).at(-1) ?? url.hostname });
    owners.add(id);
  }
  for (const id of owners) {
    const item = inventory.get(id);
    addUse(item, { ...use, basis: 'link' });
    addLink(item, href);
  }
}
function inspect(data, location, section) {
  const use = { location, section };
  function visit(value) {
    if (typeof value === 'string') {
      const links = value.match(/https:\/\/[^\s"'<>`]+/g) ?? [];
      for (const href of links) if (official(href)) fromLink(href, use);
      const text = value.replace(/https:\/\/[^\s"'<>`]+/g, '');
      for (const [match] of text.matchAll(/\b(?:1|14|39|43|45|47|61|67|68|71|91|97|107|141)\.\d{1,4}\b/g)) {
        addUse(cfr(match), { ...use, basis: 'citation or numeric candidate' });
        const part = inventory.get(`part-${match.split('.')[0]}`);
        if (part) addUse(part, { ...use, basis: 'section citation' });
      }
      for (const [id, pattern] of [
        ['private-pilot-acs', /\b(?:FAA-S-ACS-6[A-Z]?|PA\.[IVX]+\.[A-Z])\b/i],
        ['instrument-airplane-acs', /\b(?:FAA-S-ACS-8[A-Z]?|IR\.[IVX]+\.[A-Z])\b/i],
        ['commercial-pilot-acs', /\b(?:FAA-S-ACS-7[A-Z]?|CA\.[IVX]+\.[A-Z])\b/i],
        ['ac-61-65', /\bAC 61-65[A-Z]?\b|\bA\.\d{1,3}\b/i],
        ['ac-91-67a', /\bAC 91-67[A-Z]?\b/i],
        ['order-8900-1-5-2-23', /\b8900\.1\b/],
        ['ac-61-135', /\bAC 61-135[A-Z]?\b/i],
        ['faa-easa-tipl', /\bTIP-L\b/],
        ['iacra', /\bIACRA\b/],
      ]) if (pattern.test(text)) addUse(inventory.get(id), { ...use, basis: 'citation or text candidate' });
    } else if (value && typeof value === 'object') for (const child of Object.values(value)) visit(child);
  }
  visit(data);
}

for (const [rating, stem, key, acs] of [
  ['private-pilot', 'private-pilot', 'guideSections', 'private-pilot-acs'],
  ['instrument', 'instrument', 'instrumentSections', 'instrument-airplane-acs'],
  ['commercial', 'commercial', 'commercialSections', 'commercial-pilot-acs'],
]) {
  const route = `/preparation/${rating}`;
  const content = load(path.join(app, 'components', `${stem}-guide-content`))[key];
  assert.ok(content.length, `${rating}: no guide sections discovered`);
  addUse(inventory.get(acs), { location: route, section: 'Applicable ACS and guide overview', basis: 'editorial dependency' });
  for (const section of content) inspect(section, `${route}#${rating}-${section.id}`, section.title);
}
const { adminChecklists, foreignBilateralChecklists } = load(path.join(app, 'components/admin-checklist-content'));
for (const [id, checklist] of [...Object.entries(adminChecklists), ...foreignBilateralChecklists.map(item => ['foreign', item])]) {
  const { steps, ...introAndReferences } = checklist;
  inspect(introAndReferences, `/#service-${id}`, checklist.title);
  for (const step of steps) inspect(step, `/#service-${id}`, `${checklist.title} — ${step.title}`);
}
const { observationById } = load(path.join(app, 'components/digest-search'));
for (const item of observationById.values()) inspect(item, `/debrief-digest#${item.id}`, item.title);
for (const [location, file] of [
  ['/faq', 'components/faq-page.tsx'], ['/', 'components/home-page.tsx'], ['/schedule', 'components/schedule-page.tsx'],
  ['/preparation', 'components/preparation-center.tsx'], ['/ (retest pricing and review)', 'retest-policy.ts'],
  ['/preparation (shared guide material)', 'components/preparation-shared.ts'],
  ['/ → administrative service checklists', 'components/admin-service-checklist.tsx'],
  ['/ → administrative service eligibility and format', 'supabase/functions/server/scheduling.ts'],
]) inspect(fs.readFileSync(path.join(app, file), 'utf8'), location, file);
// Prose or process dependencies without a linked document. Review and extend this
// mapping when changing an assertion, not merely when adding another hyperlink.
for (const [id, location, section] of [
  ['section-61-43', '/', 'Retest fees and link to FAA practical test credit'],
  ['section-61-43', '/schedule', 'Retest and continuation service information'],
  ['section-61-39', '/faq', 'Separate practical test increments'],
  ['knowledge-testing-matrix', '/faq', 'Initial FOI and FIA testing and retests'],
  ...['3', '7', '13', '15'].map(section => [`title49-section-1552-${section}`, '/faq', 'TSA Flight Training Security Program']),
  ['ac-61-65', '/faq', 'Endorsements Reference and logbook preparation'],
  ['knowledge-testing-matrix', '/faq', 'Flight Instructor Knowledge Tests'],
  ['ac-61-65', '/preparation', 'Shared Appendix A sample quotations in all three guides'],
  ['iacra', '/#administrative-services', 'Service-specific RT eligibility, format labels and application process'],
  ['iacra', '/schedule', 'Eligibility text and RT option for administrative requests'],
  ['section-61-43', '/faq', 'Practical test retests and continuations'],
  ['section-61-49', '/faq', 'Retesting after failure'],
  ['section-61-49', '/schedule', 'Retest intake and recommending instructor review'],
  ['section-61-49', '/', 'Retest pricing and service selection (examiner policy, not the regulation)'],
]) {
  const entry = inventory.get(id) ?? cfr(id.replace('section-', '').replace('-', '.'));
  addUse(entry, { location, section, basis: 'editorial dependency' });
}

function validDate(value) {
  if (!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) return false;
  const full = value.length === 4 ? `${value}-01-01` : value.length === 7 ? `${value}-01` : value;
  const timestamp = Date.parse(full);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === full;
}
function checkMetadata() {
  const reviewDate = (date, label) => {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/, label);
    assert.ok(validDate(date), label);
  };
  const reviewEvidence = (evidence, label) => {
    assert.match(evidence, /^docs\/[\w/-]+\.md$/, label);
    assert.ok(fs.existsSync(path.join(root, evidence)), label);
  };
  for (const audit of [libraryReview.latestAudit, libraryReview.comprehensiveReview].filter(Boolean)) {
    reviewDate(audit.reviewedOn, 'Library review must have an explicit valid date');
    reviewEvidence(audit.evidence, 'Library review must cite a repository audit');
  }
  assert.ok(libraryReview.latestAudit.scope.trim());
  const checklistKeys = new Set([...Object.keys(adminChecklists), ...foreignBilateralChecklists.map(item => item.reviewKey)]);
  assert.ok(foreignBilateralChecklists.every(item => item.reviewKey));
  for (const id of Object.keys(checklistReviews)) assert.ok(checklistKeys.has(id), `Unknown checklist review key: ${id}`);
  for (const [id, content] of [...Object.entries(guideReviews), ...Object.entries(checklistReviews)]) {
    if (content.revisedOn) reviewDate(content.revisedOn, `${id}: invalid website revision date`);
    if (content.requirementsReview) {
      reviewDate(content.requirementsReview.verifiedOn, `${id}: invalid requirements verification date`);
      reviewEvidence(content.requirementsReview.evidence, `${id}: requirements review must cite a repository audit`);
    }
  }
  for (const item of inventory.values()) {
    for (const check of item.targetedChecks ?? []) {
      reviewDate(check.date, `${item.id}: invalid targeted review date`);
      reviewEvidence(check.evidence, `${item.id}: targeted review must cite a repository audit`);
      assert.ok(official(check.href) && official(check.source) && check.scope.trim(), `${item.id}: incomplete targeted review evidence`);
    }
    const { id, href, issuedDate, effectiveDate, verification } = item;
    for (const date of [issuedDate, effectiveDate, verification?.date]) {
      if (date !== undefined) assert.ok(validDate(date), `${id}: invalid date ${date}`);
    }
    if (effectiveDate && issuedDate) assert.ok(effectiveDate.slice(0, issuedDate.length) >= issuedDate, `${id}: effective date precedes issue date`);
    if (verification) {
      assert.ok(official(verification.source), `${id}: verification must cite an official source`);
      assert.match(verification.date, /^\d{4}-\d{2}-\d{2}$/);
      if (effectiveDate && verification.status === 'current') assert.ok(effectiveDate <= verification.date, `${id}: not yet effective when verified`);
      if (verification.status === 'future-effective') assert.ok(effectiveDate && effectiveDate > verification.date, `${id}: missing or inconsistent future effective date`);
    }
    if (catalog.publications[id]) assert.ok(official(href), `${id}: shared publication lacks an official link`);
  }
  for (const rating of ['private-pilot', 'instrument', 'commercial']) {
    assert.ok([...inventory.get('ac-61-65').uses.values()].some(use => use.location.startsWith(`/preparation/${rating}#`)));
  }
  assert.ok([...inventory.get('ac-91-67a').uses.values()].some(use => use.location.startsWith('/debrief-digest#')));
}
checkMetadata();

const args = process.argv.slice(2);
const ids = args.filter(arg => !arg.startsWith('--'));
const matches = ids.length ? ids.map(id => {
  const entry = inventory.get(id);
  assert.ok(entry, `Unknown reference ID ${id}. Run without IDs to list the inventory.`);
  return entry;
}) : [...inventory.values()].sort((a, b) => a.id.localeCompare(b.id));
function report() {
  if (args.includes('--json')) {
    console.log(JSON.stringify(matches.map(item => ({ ...item, urls: [...item.urls], uses: [...item.uses.values()] })), null, 2));
  } else for (const item of matches) {
    console.log(`\n${item.id} — ${item.title}${item.code ? ` (${catalog.publicationCode(item)})` : ''}\n  ${item.href}`);
    if (item.issuedDate || item.effectiveDate) console.log(`  Issued: ${item.issuedDate ?? 'not recorded'} · Effective: ${item.effectiveDate ?? 'not recorded'}`);
    console.log(item.verification
      ? `  Source checked ${item.verification.date}${item.verification.status ? ` · ${item.verification.status} at review` : ' · status not established'}: ${item.verification.source}`
      : '  No source verification recorded.');
    for (const check of item.targetedChecks ?? []) {
      console.log(`  Targeted check ${check.date}: ${check.scope}\n    Current reference: ${check.href}\n    Evidence consulted: ${check.source} · ${check.evidence}`);
    }
    for (const { location, section, basis } of item.uses.values()) console.log(`  ${location} — ${section} [${basis}]`);
  }
}
async function checkLinks() {
  // curl follows redirects and observes the environment's proxy policy. Limit
  // concurrency and download size; an HTTP success is never an edition check.
  const urls = [...new Set(matches.flatMap(item => [...item.urls]))].filter(official);
  const run = promisify(execFile);
  let next = 0, broken = 0, inconclusive = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < urls.length) {
      const href = urls[next++];
      try {
        const { stdout } = await run('curl', ['-sSL', '--max-time', '12', '--max-redirs', '5', '--range', '0-4095',
          '--proto', '=https', '--proto-redir', '=https', '-o', '/dev/null', '-w', '%{http_code}\t%{url_effective}\t%{content_type}', '--', href]);
        const [status, target, mime = ''] = stdout.trim().split('\t');
        const denied = !official(target) || /unblock\.federalregister\.gov|\/(?:access-denied|captcha)(?:[/?]|$)/i.test(target);
        const missing = !denied && /^(?:404|410)$/.test(status);
        const available = /^2/.test(status) && !denied && (!new URL(href).pathname.endsWith('.pdf') || mime.includes('application/pdf'));
        if (missing) broken++;
        else if (!available) inconclusive++;
        console.log(`${missing ? 'BROKEN' : available ? 'REACHABLE' : 'REVIEW'} ${status} ${href}${target !== href ? ` → ${target}` : ''}`);
      } catch (error) {
        inconclusive++;
        console.log(`REVIEW ${href} (connection, timeout or redirect error: ${error.code ?? 'unknown'})`);
      }
    }
  }));
  console.log(`${urls.length} unique official URLs checked: ${broken} broken, ${inconclusive} inconclusive. No content or effective-date verification implied.`);
  if (broken) process.exitCode = 1;
}

if (args.includes('--check-links')) checkLinks().catch(error => { console.error(error); process.exitCode = 1; });
else if (args.includes('--validate')) console.log(`Reference metadata and preparation dependencies passed (${inventory.size} inventory entries).`);
else report();
