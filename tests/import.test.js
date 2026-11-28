import { test } from 'node:test';
import assert from 'node:assert/strict';

// Minimal localStorage to test store.js under Node
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const store = await import('../js/store.js');

test('imported entries keep only expected fields and types', () => {
  const c = store.cleanEntry('movie:42', { status: 'seen', rating: 9, title: 'X', poster_path: '/a.jpg', date: '2020-01-02', vote_average: '7.5', genre_ids: [35, '18', 'x', -1], updatedAt: 3, extra: '<img src=x onerror=alert(1)>' });
  assert.deepEqual(c, { id: 42, media_type: 'movie', title: 'X', poster_path: '/a.jpg', date: '2020-01-02', vote_average: 7.5, genre_ids: [35, 18], status: 'seen', updatedAt: 3 });
  assert.equal(store.cleanEntry('tv:7', { status: 'seen', rating: 4 }).rating, 4);
});

test('malformed entries are dropped', () => {
  assert.equal(store.cleanEntry('person:1', { status: 'seen' }), null);
  assert.equal(store.cleanEntry('movie:1"><b>', { status: 'seen' }), null);
  assert.equal(store.cleanEntry('movie:1', { status: 'evil' }), null);
  assert.equal(store.cleanEntry('movie:1', null), null);
  assert.equal(store.cleanEntry('movie:1', { status: 'towatch', poster_path: 'https://evil.example/x.png' }).poster_path, null);
});

test('backup import filters the list', () => {
  mem.clear();
  const n = store.importData(JSON.stringify({ list: { 'movie:1': { status: 'towatch', title: 'A' }, 'bad': { status: 'seen' }, 'tv:2': { status: 'seen', rating: 'x' } } }));
  assert.equal(n, 2);
  assert.deepEqual(Object.keys(store.getList()).sort(), ['movie:1', 'tv:2']);
  assert.equal(store.getList()['tv:2'].rating, undefined);
});

test('QR transfer import validates settings', () => {
  mem.clear();
  store.importTransfer({ v: 1, key: 'k', lang: '<script>', region: 'FR', providers: { FR: [8, '119', 'x"><b>'], bad: [1] }, list: { 'movie:5': { status: 'seen', rating: 5, updatedAt: 1 } } });
  assert.equal(store.getLang(), '');
  assert.deepEqual(store.getProviders('FR'), [8, 119]);
  assert.deepEqual(JSON.parse(mem.get('cine.providers')), { FR: [8, 119] });
  assert.equal(store.getList()['movie:5'].rating, 5);
  store.importTransfer({ v: 1, lang: 'de' });
  assert.equal(store.getLang(), 'de');
});
