import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partyLink, parseParty, joinAll, deckItem, cleanMessage, tally, newParty } from '../js/party.js';
import { split } from '../js/pair.js';

test('party links', () => {
  const s = newParty();
  const url = partyLink('https://example.org/app/', s);
  assert.deepEqual(parseParty(new URL(url).hash), s);
  assert.equal(parseParty('#pair=cine-abc.def'), null);
});

test('every complete send is reassembled, in order', () => {
  const a = split('x'.repeat(7000), 'aaa');
  const b = split('hello', 'bbb');
  const out = joinAll([a[0], b[0], a[2], 'junk', a[1]]);
  assert.deepEqual(out.map((o) => o.id), ['aaa', 'bbb']);
  assert.equal(out[0].text.length, 7000);
  assert.deepEqual(joinAll([a[0], a[1]]), []);
});

test('received messages are validated', () => {
  assert.equal(cleanMessage({ k: 'nope' }), null);
  assert.equal(cleanMessage({ k: 'votes', who: '<b>' }), null);
  const v = cleanMessage({ k: 'votes', who: 'guest-1234', name: 'x'.repeat(50), likes: ['movie:1', 'movie:1', 'evil'], nopes: 'x', done: 'yes' });
  assert.deepEqual(v, { k: 'votes', who: 'guest-1234', name: 'x'.repeat(30), likes: ['movie:1'], nopes: [], done: false });
  const d = cleanMessage({ k: 'deck', items: [{ id: 5, media_type: 'tv', name: 'Show', poster_path: 'javascript:x', vote_average: 99 }, { id: 0, title: 'bad' }] });
  assert.deepEqual(d.items, [{ id: 5, media_type: 'tv', title: 'Show', date: '', poster_path: null, vote_average: 10, overview: '' }]);
  assert.equal(deckItem({ id: 1, media_type: 'movie', title: 'A', overview: 'y'.repeat(500), poster_path: '/a.jpg' }).overview.length, 280);
});

test('tally: latest votes per guest, ranking and matches', () => {
  const deck = { k: 'deck', items: [1, 2, 3].map((id) => deckItem({ id, media_type: 'movie', title: `T${id}`, vote_average: id })) };
  const one = tally([deck, { k: 'votes', who: 'aaaa', name: 'A', likes: ['movie:1', 'movie:2'], nopes: [], done: false }]);
  assert.deepEqual(one.matches, [], 'no match with a single guest');
  assert.deepEqual(one.ranked.map((it) => it.id), [2, 1]);
  const all = tally([
    deck,
    { k: 'votes', who: 'aaaa', name: 'A', likes: ['movie:1'], nopes: [], done: false },
    { k: 'votes', who: 'bbbb', name: 'B', likes: ['movie:1', 'movie:3'], nopes: ['movie:2'], done: true },
    { k: 'votes', who: 'aaaa', name: 'A', likes: ['movie:1', 'movie:3'], nopes: ['movie:2'], done: true },
  ]);
  assert.deepEqual(all.matches.map((it) => it.id), [3, 1]);
  assert.deepEqual(all.guests, [{ who: 'aaaa', name: 'A', voted: 3, done: true }, { who: 'bbbb', name: 'B', voted: 3, done: true }]);
});
