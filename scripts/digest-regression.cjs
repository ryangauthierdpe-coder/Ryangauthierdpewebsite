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

const { filterDigest, emptyFilters, observationById, latestCount, digestFilterSearch, readDigestFilters } =
  load(path.resolve(__dirname, '../src/app/components/digest-search'));
const { legacyTopics } = load(path.resolve(__dirname, '../src/app/components/digest-topics'));
const results = patch => filterDigest({ ...emptyFilters, ...patch });
const ids = patch => results(patch).categories.flatMap(category => category.items.map(item => item.id));
const matches = (query, id) => assert.ok(ids({ query }).includes(id), `Expected ${query} to find ${id}`);

assert.equal(results({}).total, 51);
assert.equal(observationById.size, 51);
assert.equal(new Set(ids({})).size, 51);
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
assert.ok(latestCount > 0 && latestCount < 51);
assert.ok(results({ rating: 'general' }).total < 51);
assert.equal(results({ query: 'ELT', topic: 'airworthiness-systems', rating: 'commercial' }).total, 1);
assert.equal(results({ query: 'ELT', topic: 'eligibility-documentation', rating: 'commercial' }).total, 0);
assert.equal(results({ query: 'Power Off 180', rating: 'private' }).total, 0);
assert.equal(results({ query: 'Power Off 180', rating: 'commercial', aircraft: 'AMEL' }).total, 0);
assert.equal(results({ query: 'Power Off 180', rating: 'commercial', aircraft: 'ASEL' }).total, 1);
assert.equal(results({ query: 'OEI', rating: 'instrument', aircraft: 'AMEL' }).total, 1);
const combined = { ...emptyFilters, query: 'W&B', rating: 'private', aircraft: 'ASEL', topic: 'flight-planning-navigation', latest: true };
assert.deepEqual(readDigestFilters(digestFilterSearch(combined)), combined);
console.log('Digest regressions passed: 51 stable observations, nine populated topics, related links, search aliases, and combined filters.');
