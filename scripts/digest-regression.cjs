const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Load the same TypeScript data and search functions as the client, without a browser or network.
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

const { filterDigest, emptyFilters, observationById, latestCount, isNewObservation, digestFilterSearch, readDigestFilters } =
  load(path.resolve(__dirname, '../src/app/components/digest-search'));
const { legacyTopics } = load(path.resolve(__dirname, '../src/app/components/digest-topics'));
const { existingObservations } = load(path.resolve(__dirname, '../src/app/components/digest-observations'));
const { expandedObservations } = load(path.resolve(__dirname, '../src/app/components/digest-expansion'));
const results = patch => filterDigest({ ...emptyFilters, ...patch });
const ids = patch => results(patch).categories.flatMap(category => category.items.map(item => item.id));
const matches = (query, id) => assert.ok(ids({ query }).includes(id), `Expected ${query} to find ${id}`);

assert.equal(existingObservations.length, 51);
assert.equal(expandedObservations.length, 37);
assert.equal(results({}).total, 88);
assert.equal(observationById.size, 88);
assert.equal(new Set(ids({})).size, 88);
for (const { id } of existingObservations) assert.ok(observationById.has(id), `Missing original anchor: ${id}`);
assert.equal(results({}).categories.length, 9);
for (const theme of Object.values(legacyTopics)) assert.ok(results({ topic: theme }).total);
for (const item of observationById.values()) {
  assert.ok(item.notes.references.length, `Missing references: ${item.id}`);
  for (const id of item.related ?? []) assert.ok(id !== item.id && observationById.has(id), `Broken related fragment: ${id}`);
}

for (const [variants, id] of [
  [['ELT', 'Emergency Locator Transmitter', '91.207'], 'oral-and-ground-private-pilot-elt-inspection-requirements'],
  [['AD', 'Airworthiness Directive'], 'maintenance-records-and-airworthiness-directives'],
  [['SRM', 'Single-Pilot Resource Management', 'ADM'], 'flight-private-pilot-single-pilot-resource-management-breaking-the-chain'],
  [['W&B', 'Weight and Balance'], 'oral-and-ground-private-pilot-navigation'],
  [['Lost Comms', 'Lost Communications', '91.185', 'IR.VII.A'], 'oral-and-ground-instrument-rating-emergency-procedures'],
  [['Power-Off 180', 'Power Off 180', 'Accuracy Landing', 'CA.IV.M'], 'power-off-180-accuracy-approach'],
  [['FAA-S-ACS-7B', 'Energy Management'], 'power-off-180-accuracy-approach'],
]) for (const query of variants) matches(query, id);
assert.deepEqual(ids({ query: 'TAA' }), ids({ query: 'Technically Advanced Airplane' }));
assert.equal(results({ query: 'unmatchable test string' }).total, 0);
assert.equal(results({ latest: true }).total, latestCount);
assert.equal(latestCount, 45);
const latest = results({ latest: true }).items;
assert.deepEqual(latest.slice(0, 37).map(item => item.id), expandedObservations.map(item => item.id).sort((a, b) => a.localeCompare(b)));
assert.ok(latest.slice(0, 37).every(item => item.added === '2026-12-25'));
assert.ok(latest.slice(37).every(item => item.added === '2026-12-23'));
assert.equal(existingObservations.filter(item => !item.added).length, 43);
assert.equal(isNewObservation('2026-12-25', Date.parse('2026-12-24T23:59:59.999Z')), false);
assert.equal(isNewObservation('2026-12-25', Date.parse('2026-12-25T00:00:00Z')), true);
assert.equal(isNewObservation('2026-12-25', Date.parse('2027-01-23T23:59:59.999Z')), true);
assert.equal(isNewObservation('2026-12-25', Date.parse('2027-01-24T00:00:00Z')), false);
assert.equal(isNewObservation(undefined, Date.parse('2026-12-25')), false);
assert.equal(results({ rating: 'general' }).total, [...observationById.values()].filter(item => item.appliesTo === 'general').length);
assert.ok(results({ rating: 'general' }).total < results({}).total);
assert.equal(results({ query: 'ELT', topic: 'airworthiness-systems', rating: 'commercial' }).total, 1);
assert.equal(results({ query: 'ELT', topic: 'eligibility-documentation', rating: 'commercial' }).total, 0);
assert.equal(results({ query: 'Power Off 180', rating: 'private' }).total, 0);
assert.equal(results({ query: 'Power Off 180', rating: 'commercial', aircraft: 'AMEL' }).total, 0);
assert.equal(results({ query: 'Power Off 180', rating: 'commercial', aircraft: 'ASEL' }).total, 1);
assert.ok(ids({ query: 'OEI', rating: 'instrument', aircraft: 'AMEL' }).includes('multiengine-directional-control-engine-identification'));
assert.deepEqual(ids({ query: 'Instructor Perspective' }).sort(), expandedObservations.filter(item => item.instructor).map(item => item.id).sort());
for (const rating of ['private', 'commercial', 'instrument']) {
  assert.ok(ids({ rating, aircraft: 'AMEL' }).includes('vmc-and-critical-engine'));
}
assert.ok(!ids({ aircraft: 'ASEL' }).includes('vmc-and-critical-engine'));
for (const aircraft of ['ASEL', 'AMEL']) {
  const classResult = results({ aircraft });
  assert.deepEqual(classResult.items.map(item => item.id), results({}).items
    .filter(item => !item.aircraft?.length || item.aircraft.includes(aircraft)).map(item => item.id));
  assert.equal(classResult.categories.reduce((sum, { items }) => sum + items.length, 0), classResult.total);
  assert.equal(results({ query: 'ELT', topic: 'airworthiness-systems', rating: 'commercial', aircraft, latest: true }).total, 1);
}
for (const item of expandedObservations) assert.equal(ids({ latest: true }).includes(item.id), Boolean(item.added));
const combined = { ...emptyFilters, query: 'W&B', rating: 'private', aircraft: 'ASEL', topic: 'flight-planning-navigation', latest: true };
assert.deepEqual(readDigestFilters(digestFilterSearch(combined)), combined);
console.log('Digest regressions passed: 51 original observations, 37 new observations, nine topics, stable links, latest additions, search aliases, and combined filters.');
