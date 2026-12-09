import { test } from 'node:test';
import assert from 'node:assert/strict';
import { epCode, seasonsOf, nextEpisode, behind, seriesState } from '../js/series.js';
import { snapshot, compare, due } from '../js/alerts.js';
import { payload, validTopic, newTopic } from '../js/push.js';

const D = {
  status: 'Returning Series',
  seasons: [{ season_number: 0, episode_count: 3 }, { season_number: 1, episode_count: 8 }, { season_number: 2, episode_count: 6 }, { season_number: 3, episode_count: 0 }],
  last_episode_to_air: { season_number: 2, episode_number: 4 },
  next_episode_to_air: { season_number: 2, episode_number: 5, air_date: '2026-12-20' },
};

test('episode codes and regular seasons', () => {
  assert.equal(epCode({ s: 1, e: 4 }), 'S01E04');
  assert.deepEqual(seasonsOf(D), [{ n: 1, count: 8 }, { n: 2, count: 6 }]);
});

test('next episode and episodes to catch up', () => {
  const S = seasonsOf(D);
  assert.deepEqual(nextEpisode(null, S), { s: 1, e: 1 });
  assert.deepEqual(nextEpisode({ s: 1, e: 8 }, S), { s: 2, e: 1 });
  assert.equal(nextEpisode({ s: 2, e: 6 }, S), null);
  const last = { s: 2, e: 4 };
  assert.equal(behind(null, S, last), 12);
  assert.equal(behind({ s: 1, e: 8 }, S, last), 4);
  assert.equal(behind({ s: 2, e: 4 }, S, last), 0);
});

test('series state: behind, up to date with a next air date, finished', () => {
  const a = seriesState({ s: 1, e: 7 }, D);
  assert.deepEqual([a.next, a.nextAired, a.behind], [{ s: 1, e: 8 }, true, 5]);
  const b = seriesState({ s: 2, e: 4 }, D);
  assert.deepEqual([b.nextAired, b.behind, b.upcoming], [false, 0, { s: 2, e: 5, date: '2026-12-20' }]);
  const done = seriesState({ s: 2, e: 6 }, { ...D, status: 'Ended', next_episode_to_air: null, last_episode_to_air: { season_number: 2, episode_number: 6 } });
  assert.deepEqual([done.next, done.ended, done.total], [null, true, 14]);
});

test('followed series: alert for a new episode, and checked even when not in "To watch"', () => {
  const prev = snapshot(D, 'FR', '2026-12-01');
  assert.deepEqual(prev.ep, { s: 2, e: 4 });
  const cur = snapshot({ ...D, last_episode_to_air: { season_number: 2, episode_number: 5 } }, 'FR', '2026-12-01');
  assert.deepEqual(compare(prev, cur, [], true), [{ kind: 'episode', s: 2, e: 5 }]);
  assert.deepEqual(compare(prev, cur, [], false), [], 'not followed: no episode alert');
  assert.deepEqual(due({ 'tv:1': { status: 'seen', follow: true }, 'tv:2': { status: 'seen' } }, {}, 1), ['tv:1']);
});

test('ntfy notifications: private channel name and JSON message', () => {
  const topic = newTopic();
  assert.ok(validTopic(topic), topic);
  assert.equal(validTopic('cine-alert-x'), false);
  assert.equal(validTopic('mytopic'), false);
  const p = JSON.parse(payload(topic, { title: 'T', message: 'm'.repeat(2000), click: 'javascript:alert(1)', tags: ['bell'] }));
  assert.deepEqual(Object.keys(p), ['topic', 'title', 'message', 'tags']);
  assert.equal(p.message.length, 1000);
  assert.equal(JSON.parse(payload(topic, { title: 'T', message: 'm', click: 'https://example.org/app/' })).click, 'https://example.org/app/');
});
