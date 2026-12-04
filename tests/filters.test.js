import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ERAS, ERA_KEYS, cleanFilters, activeCount, releaseRange, discoverParams, inRelease, sortItems } from '../js/filters.js';

const TODAY = new Date('2026-12-04T12:00:00Z');

test('filters read from storage are validated', () => {
  assert.deepEqual(cleanFilters(null), { release: 'any', era: 'any', sort: 'auto' });
  assert.deepEqual(cleanFilters({ release: '1990', era: 'middleAges', sort: 'newest' }), { release: '1990', era: 'middleAges', sort: 'newest' });
  assert.deepEqual(cleanFilters({ release: '1991', era: 'toString', sort: 'x' }), { release: 'any', era: 'any', sort: 'auto' });
  assert.equal(activeCount(cleanFilters({ release: '2000', sort: 'oldest' })), 2);
});

test('every era is a non-empty list of TMDB keyword ids, without duplicates', () => {
  assert.equal(ERA_KEYS.length, 10);
  const all = Object.values(ERAS).flat();
  assert.ok(all.every((id) => Number.isInteger(id) && id > 0));
  assert.equal(new Set(all).size, all.length);
});

test('release periods', () => {
  assert.deepEqual(releaseRange('recent', TODAY), { from: '2023-01-01', to: '2026-12-04' });
  assert.deepEqual(releaseRange('1980', TODAY), { from: '1980-01-01', to: '1989-12-31' });
  assert.deepEqual(releaseRange('old', TODAY), { from: undefined, to: '1969-12-31' });
  assert.deepEqual(releaseRange('any', TODAY), { from: undefined, to: undefined });
});

test('TMDB parameters: decade, era and date sorts, for movies and series', () => {
  const base = { with_genres: '35', sort_by: 'popularity.desc', 'vote_count.gte': 200 };
  const p = discoverParams('movie', { release: '1990', era: 'middleAges', sort: 'auto' }, base, TODAY);
  assert.equal(p['primary_release_date.gte'], '1990-01-01');
  assert.equal(p['primary_release_date.lte'], '1999-12-31');
  assert.equal(p.with_keywords, ERAS.middleAges.join('|'));
  assert.equal(p['vote_count.gte'], 50, 'lower threshold with an era');
  assert.equal(p.sort_by, 'popularity.desc');
  assert.equal(p.with_genres, '35');

  const tv = discoverParams('tv', { release: 'any', era: 'any', sort: 'newest' }, base, TODAY);
  assert.equal(tv.sort_by, 'first_air_date.desc');
  assert.equal(tv['first_air_date.lte'], '2026-12-04', 'no upcoming titles');

  const old = discoverParams('movie', { release: 'any', era: 'any', sort: 'oldest' }, base, TODAY);
  assert.equal(old.sort_by, 'primary_release_date.asc');
  assert.equal(old['primary_release_date.gte'], '1900-01-01');

  const top = discoverParams('movie', { release: 'any', era: 'future', sort: 'rating' }, base, TODAY);
  assert.equal(top.sort_by, 'vote_average.desc');
  assert.equal(top['vote_count.gte'], 200);
  assert.equal(discoverParams('movie', { release: 'any', era: 'any', sort: 'rating' }, base, TODAY)['vote_count.gte'], 1000);

  assert.deepEqual(discoverParams('movie', cleanFilters({}), base, TODAY), base, 'no filter, nothing changes');
});

test('client-side release filter and sorts', () => {
  const a = { release_date: '1985-06-01', vote_average: 7 };
  const b = { first_air_date: '2024-01-10', vote_average: 8 };
  const c = { release_date: '', vote_average: 9 };
  assert.ok(inRelease(a, '1980', TODAY));
  assert.ok(!inRelease(b, '1980', TODAY));
  assert.ok(!inRelease(c, '1980', TODAY), 'undated titles are left out');
  assert.ok(inRelease(c, 'any', TODAY));
  assert.ok(inRelease(b, 'recent', TODAY));
  assert.deepEqual(sortItems([a, b, c], 'newest'), [b, a, c]);
  assert.deepEqual(sortItems([b, c, a], 'oldest'), [a, b, c]);
  assert.deepEqual(sortItems([a, b, c], 'rating'), [c, b, a]);
  assert.deepEqual(sortItems([a, b, c], 'auto'), [a, b, c]);
});
