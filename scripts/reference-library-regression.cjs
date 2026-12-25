const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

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

const { libraryCategories, legacyReferenceAnchors, referenceResources, quickReferences, searchReferenceLibrary } =
  load(path.resolve(__dirname, '../src/app/reference-library'));
const all = searchReferenceLibrary('', 'all');
const ids = new Set(referenceResources.map(item => item.id));
assert.equal(all.length, 11);
assert.ok(all.every(group => group.items.length));
assert.equal(ids.size, referenceResources.length);
assert.equal(new Set(referenceResources.map(item => item.href)).size, referenceResources.length);
assert.equal(all.flatMap(group => group.items).length, referenceResources.length);
assert.equal(quickReferences.length, 8);
for (const { resource } of quickReferences) assert.ok(referenceResources.includes(resource));
for (const target of Object.values(legacyReferenceAnchors)) assert.ok(target === 'frequently-used-references' || libraryCategories.some(([id]) => id === target));
assert.ok(referenceResources.filter(item => ['pilot-certification', 'aircraft-operation'].includes(item.group)).length >= 59);

const found = (q, audience = 'all') => searchReferenceLibrary(q, audience).flatMap(group => group.items.map(item => item.id));
for (const [query, id] of [
  ['FAR', 'federal-aviation-regulations'], ['ACS', 'acs-directory'], ['PHAK', 'phak'],
  ['AFH', 'afh'], ['AIM', 'aim'], ['AFD', 'chart-supplement'], ['ELT', 'section-91-207'],
  ['BasicMed', 'basicmed'], ['61.129', 'section-61-129'], ['commercial instrument training', 'hartzell-2010'],
  ['endorsements', 'ac-61-65'], ['AC 61-65K', 'ac-61-65'], ['airworthiness directives', 'airworthiness-directives'],
]) assert.ok(found(query).includes(id), `Expected "${query}" to find ${id}`);
assert.equal(found('query without a match ubxzz').length, 0);
assert.ok(found('ACS', 'private').includes('private-pilot-acs'));
assert.ok(found('PTS').includes('pts-directory'));
assert.ok(found('PTS', 'instructor').includes('pts-directory'));
for (const audience of ['private', 'instrument', 'commercial']) assert.ok(!found('', audience).includes('pts-directory'));
assert.equal(referenceResources.find(item => item.id === 'pts-directory')?.href, 'https://www.faa.gov/training_testing/testing/test_standards');
assert.ok(!found('ACS', 'private').includes('commercial-pilot-acs'));
assert.ok(found('PHAK', 'commercial').includes('phak'));
assert.ok(found('foreign license', 'administrative').includes('foreign-license-verification'));
assert.ok(searchReferenceLibrary('ELT', 'instrument').find(group => group.id === 'federal-aviation-regulations')
  .items.some(item => item.id === 'section-91-207'));
console.log(`Reference Library regressions passed: ${referenceResources.length} unique resources, 11 categories, shared quick links, and combined search and audience filters.`);
