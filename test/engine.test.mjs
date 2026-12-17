import test from 'node:test';
import assert from 'node:assert/strict';
await import('../src/search-engine.js');
const { createSearchEngine } = globalThis.JARVIS_SEARCH_ENGINE;

const people = { id: 'people', label: 'Personnes', kind: 'jarvis', groups: { people: 'Personnes / CRM' },
  search: () => [{ type: 'people', title: 'Éloïse Tremblay', detail: 'Cliente · Laval' }, { type: 'people', title: 'Marc Roy', detail: 'Prospect' }] };
const docs = { id: 'documents', label: 'Documents', kind: 'documents', groups: { dropbox: 'Documents WFG' },
  search: async q => [{ type: 'dropbox', title: 'Guide réclamation.pdf', detail: '… formulaire bénéficiaire …', matched: true, path: 'a/Guide réclamation.pdf' }] };

test('no provider: nothing to search, no error', async () => {
  const s = createSearchEngine();
  assert.deepEqual(s.scopes(), ['all']);
  const r = await s.query('eloise');
  assert.equal(r.results.length, 0); assert.deepEqual(r.providers, []);
});

test('Search alone: only the modules present are searched, accent-insensitive', async () => {
  const s = createSearchEngine(); s.register(people);
  assert.deepEqual(s.scopes(), ['all'], 'no Documents scope without Documents');
  const r = await s.query('eloise');
  assert.deepEqual(r.results.map(x => x.title), ['Éloïse Tremblay']);
  assert.equal(r.results[0].provider, 'people');
});

test('Documents alone: document search works through the engine', async () => {
  const s = createSearchEngine(); s.register(docs);
  assert.deepEqual(s.scopes(), ['all']);
  const r = await s.query('beneficiaire');
  assert.equal(r.results[0].title, 'Guide réclamation.pdf');
});

test('both: "Documents uniquement" vs "Tout JARVIS"', async () => {
  const s = createSearchEngine(); s.register(people); s.register(docs);
  assert.deepEqual(s.scopes(), ['all', 'documents']);
  const all = await s.query('e');
  assert.ok(all.results.some(r => r.provider === 'people') && all.results.some(r => r.provider === 'documents'));
  const only = await s.query('e', { scope: 'documents' });
  assert.ok(only.results.length && only.results.every(r => r.provider === 'documents'));
  assert.deepEqual(only.providers.map(p => p.id), ['documents'], 'other modules are not even called');
  assert.equal(s.groupLabel('dropbox'), 'Documents WFG');
});

test('a failing or slow provider never breaks the others; its state is reported', async () => {
  const s = createSearchEngine(); s.register(people);
  s.register({ id: 'broken', kind: 'other', search: () => { throw Error('403 accès refusé'); } });
  s.register({ id: 'slow', kind: 'other', search: () => new Promise(() => {}) });
  const r = await s.query('marc', { timeoutMs: 50 });
  assert.deepEqual(r.results.map(x => x.title), ['Marc Roy']);
  const st = Object.fromEntries(r.providers.map(p => [p.id, p.state]));
  assert.deepEqual(st, { people: 'ok', broken: 'error', slow: 'timeout' });
  assert.match(r.providers.find(p => p.id === 'broken').reason, /accès refusé/);
});

test('providers decide access: an unavailable provider is not called', async () => {
  const s = createSearchEngine(); let called = 0;
  s.register({ id: 'private', kind: 'jarvis', available: () => false, search: () => { called++; return [{ title: 'secret' }]; } });
  s.register(people);
  const r = await s.query('secret');
  assert.equal(called, 0); assert.equal(r.results.length, 0);
});

test('open() delegates to the provider; invalid providers refused; unregister', async () => {
  const s = createSearchEngine(); const opened = [];
  s.register({ ...docs, open: row => opened.push(row.path) });
  const r = await s.query('guide');
  assert.equal(s.open(r.results[0]), true); assert.deepEqual(opened, ['a/Guide réclamation.pdf']);
  assert.throws(() => s.register({ id: 'Bad Id', search() {} }));
  assert.throws(() => s.register({ id: 'x' }));
  s.unregister('documents'); assert.equal(s.has('documents'), false);
});
