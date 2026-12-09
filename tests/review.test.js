import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yearStats, seenYears, missingRuntime } from '../js/review.js';

const at = (d) => Date.parse(d);
const E = [
  { media_type: 'movie', id: 1, status: 'seen', seenAt: at('2026-01-10'), genre_ids: [35, 18], date: '1995-01-01', rating: 5, runtime: 120 },
  { media_type: 'movie', id: 2, status: 'seen', seenAt: at('2026-01-20'), genre_ids: [35], date: '1998-01-01', rating: 3 },
  { media_type: 'tv', id: 3, status: 'seen', seenAt: at('2026-07-01'), genre_ids: [18], date: '2020-01-01', rating: 4 },
  { media_type: 'movie', id: 4, status: 'seen', updatedAt: at('2025-05-01'), genre_ids: [27], runtime: 90 },
  { media_type: 'movie', id: 5, status: 'towatch', updatedAt: at('2026-03-01'), genre_ids: [27] },
];

test('years with seen titles, most recent first', () => {
  assert.deepEqual(seenYears(E), [2026, 2025]);
});

test('statistics of a year', () => {
  const s = yearStats(E, 2026);
  assert.equal(s.total, 3);
  assert.equal(s.movies, 2);
  assert.equal(s.series, 1);
  assert.equal(s.minutes, 120);
  assert.equal(s.timed, 1);
  assert.equal(s.avgRating, 4);
  assert.deepEqual(s.months.slice(0, 7), [2, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(s.genres, [[18, 2], [35, 2]]);
  assert.equal(s.decade, 1990);
  assert.deepEqual(s.favourites.map((e) => e.id), [1, 3, 2]);
  assert.equal(yearStats(E, 2025).total, 1, 'falls back on the last change date');
  assert.equal(yearStats(E, 2024).total, 0);
});

test('movies still missing a runtime', () => {
  assert.deepEqual(missingRuntime(E, 2026).map((e) => e.id), [2]);
});
