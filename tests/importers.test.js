import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, readFile, mergeRows, resolve, unzip } from '../js/importers.js';

test('CSV: quotes, escaped quotes, commas and line breaks inside fields, BOM', () => {
  const rows = parseCsv('﻿Date,Name,Year\r\n2026-01-02,"Crouching Tiger, Hidden Dragon",2000\n2026-02-03,"Say ""hi""\nagain",1999\n\n');
  assert.deepEqual(rows, [
    { Date: '2026-01-02', Name: 'Crouching Tiger, Hidden Dragon', Year: '2000' },
    { Date: '2026-02-03', Name: 'Say "hi"\nagain', Year: '1999' },
  ]);
  assert.deepEqual(parseCsv(''), []);
});

test('Letterboxd: watched, ratings (half stars), diary and watchlist', () => {
  const head = 'Date,Name,Year,Letterboxd URI';
  const watched = readFile('watched.csv', `${head}\n2026-03-01,Heat,1995,https://boxd.it/a`);
  assert.deepEqual(watched, [{ source: 'letterboxd', title: 'Heat', year: 1995, type: 'movie', status: 'seen', rating: undefined, seenAt: Date.parse('2026-03-01') }]);
  const rated = readFile('letterboxd-me/ratings.csv', `${head},Rating\n2026-03-02,Heat,1995,x,4.5\n2026-03-02,Cats,2019,x,0.5`);
  assert.deepEqual(rated.map((r) => r.rating), [5, 1]);
  const diary = readFile('diary.csv', `${head},Rating,Rewatch,Tags,Watched Date\n2026-04-01,Alien,1979,x,3,,,2026-03-30`);
  assert.equal(diary[0].seenAt, Date.parse('2026-03-30'));
  const wl = readFile('watchlist.csv', `${head}\n2026-01-01,Dune: Part Two,2024,x`);
  assert.equal(wl[0].status, 'towatch');
  assert.deepEqual(readFile('comments.csv', `${head},Comment\n2026-01-01,Heat,1995,x,hi`), []);
});

test('IMDb: ratings out of 10, series, watchlist', () => {
  const ratings = readFile('ratings.csv', 'Const,Your Rating,Date Rated,Title,URL,Title Type,Year\ntt0113277,9,2025-12-01,Heat,u,Movie,1995\ntt0903747,10,2025-11-01,Breaking Bad,u,TV Series,2008\nbad,5,2025-11-01,X,u,Movie,2000');
  assert.equal(ratings.length, 2);
  assert.deepEqual(ratings[0], { source: 'imdb', title: 'Heat', year: 1995, imdb: 'tt0113277', type: 'movie', status: 'seen', rating: 5, seenAt: Date.parse('2025-12-01') });
  assert.equal(ratings[1].type, 'tv');
  const wl = readFile('WATCHLIST.csv', 'Position,Const,Created,Modified,Description,Title,URL,Title Type\n1,tt1160419,2024-01-01,,,Dune,u,Movie');
  assert.equal(wl[0].status, 'towatch');
  assert.equal(wl[0].rating, undefined);
});

test('Trakt JSON: TMDB ids, ratings out of 10, watchlist, episodes count for the series', () => {
  const watched = readFile('watched-movies.json', JSON.stringify([{ plays: 1, last_watched_at: '2026-05-01T20:00:00.000Z', movie: { title: 'Heat', year: 1995, ids: { tmdb: 949, imdb: 'tt0113277' } } }]));
  assert.deepEqual(watched[0], { source: 'trakt', title: 'Heat', year: 1995, imdb: 'tt0113277', tmdb: 949, type: 'movie', status: 'seen', rating: undefined, seenAt: Date.parse('2026-05-01T20:00:00.000Z') });
  const rated = readFile('ratings-shows.json', JSON.stringify([{ rating: 7, rated_at: '2026-01-01T00:00:00Z', show: { title: 'Dark', year: 2017, ids: { tmdb: 70523 } } }]));
  assert.equal(rated[0].rating, 4);
  assert.equal(rated[0].type, 'tv');
  const ep = readFile('ratings-episodes.json', JSON.stringify([{ rating: 2, episode: { season: 1 }, show: { title: 'Dark', ids: { tmdb: 70523 } } }]));
  assert.equal(ep[0].rating, undefined);
  assert.equal(readFile('watchlist.json', JSON.stringify([{ type: 'movie', movie: { title: 'Dune', ids: { tmdb: 438631 } } }]))[0].status, 'towatch');
  assert.deepEqual(readFile('x.json', '{"a":1}'), []);
});

test('merging rows from several files', () => {
  const rows = mergeRows([
    { title: 'Heat', year: 1995, type: 'movie', status: 'towatch' },
    { title: 'heat', year: 1995, type: 'movie', status: 'seen', seenAt: 5 },
    { title: 'Heat', year: 1995, type: 'movie', status: 'seen', rating: 4, seenAt: 9 },
    { title: 'Other', imdb: 'tt1', type: 'movie', status: 'seen' },
  ]);
  assert.equal(rows.length, 2);
  assert.deepEqual({ status: rows[0].status, rating: rows[0].rating, seenAt: rows[0].seenAt }, { status: 'seen', rating: 4, seenAt: 9 });
});

test('matching to TMDB: TMDB id, IMDb id, then title and year', async () => {
  const calls = [];
  const tmdb = async (path, params = {}) => {
    calls.push([path, params]);
    if (path === '/movie/949') return { id: 949, title: 'Heat' };
    if (path === '/find/tt0903747') return { movie_results: [], tv_results: [{ id: 1396, name: 'Breaking Bad' }] };
    if (path === '/search/movie' && params.primary_release_year === 1995) return { results: [{ id: 2, title: 'Heat 2' }, { id: 949, title: 'Heat', release_date: '1995-12-15' }] };
    if (path === '/search/movie' && params.primary_release_year) return { results: [] };
    if (path === '/search/movie') return { results: [{ id: 3, title: 'Titanic', release_date: '1997-12-19' }, { id: 4, title: 'Titanic', release_date: '1953-01-01' }] };
    throw new Error('404');
  };
  assert.deepEqual(await resolve({ tmdb: 949, type: 'movie' }, tmdb), { id: 949, title: 'Heat', media_type: 'movie' });
  assert.equal((await resolve({ imdb: 'tt0903747', type: 'tv' }, tmdb)).media_type, 'tv');
  assert.equal((await resolve({ title: 'Heat', year: 1995, type: 'movie' }, tmdb)).id, 949, 'exact title preferred');
  assert.equal((await resolve({ title: 'Titanic', year: 1997, type: 'movie' }, tmdb)).id, 3, 'no hit with the year: retried without it, near years only');
  assert.equal(await resolve({ title: 'Nope', year: 1960, type: 'movie' }, tmdb), null);
});

// Builds a .zip in memory (one stored entry and one deflated entry).
async function makeZip(files) {
  const enc = new TextEncoder();
  const locals = [];
  const central = [];
  let offset = 0;
  for (const [name, text, deflate] of files) {
    const raw = enc.encode(text);
    const data = deflate ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()) : raw;
    const n = enc.encode(name);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(8, deflate ? 8 : 0, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, raw.length, true); lh.setUint16(26, n.length, true);
    locals.push(new Uint8Array(lh.buffer), n, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(10, deflate ? 8 : 0, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, raw.length, true); ch.setUint16(28, n.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), n);
    offset += 30 + n.length + data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...locals, ...central, new Uint8Array(end.buffer)]).arrayBuffer();
}

test('zip export: stored and deflated entries, other files skipped', async () => {
  const zip = await makeZip([['watched.csv', 'Date,Name,Year,Letterboxd URI\n2026-01-01,Heat,1995,x', false], ['ratings.csv', 'a,b\n1,2', true], ['profile.png', 'x', false]]);
  const files = await unzip(zip);
  assert.deepEqual(files.map((f) => f.name), ['watched.csv', 'ratings.csv']);
  assert.equal(files[1].text, 'a,b\n1,2');
  await assert.rejects(() => unzip(new ArrayBuffer(10)), /Not a zip/);
});
