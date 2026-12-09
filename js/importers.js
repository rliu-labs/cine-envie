// Import of watched titles, ratings and watchlists from Letterboxd, IMDb and Trakt exports.
//   Letterboxd: the export .zip (or its watched.csv, ratings.csv, diary.csv, watchlist.csv files).
//   IMDb: ratings.csv or a watchlist / list .csv ("Export" on the page).
//   Trakt: the JSON files of the export (watched-*.json, ratings-*.json, watchlist*.json, history*.json).
// Each file becomes rows { title, year, imdb, tmdb, type, status, rating (1-5), seenAt (ms) };
// matching them to TMDB titles is done by `resolve` (TMDB client passed in, for tests).

// CSV (RFC 4180: quoted fields, "" escapes, line breaks inside quotes).
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const s = String(text).replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== '')) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

const time = (d) => { const t = Date.parse(d || ''); return Number.isFinite(t) ? t : undefined; };
const clampRating = (r) => (r > 0 ? Math.min(5, Math.max(1, Math.round(r))) : undefined);
const IMDB_ID = /^tt\d{5,10}$/;

// Rows of one file. `name` is the file name (it tells Letterboxd's watched.csv from watchlist.csv).
export function readFile(name, text) {
  const base = String(name).toLowerCase().split('/').pop();
  if (base.endsWith('.json')) return readTrakt(base, JSON.parse(text));
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const cols = Object.keys(rows[0]);
  // Letterboxd
  if (cols.includes('Letterboxd URI')) {
    if (/^(comments|reviews|likes|lists?)/.test(base) || base.includes('deleted')) return [];
    const towatch = base.startsWith('watchlist');
    return rows.filter((r) => r.Name).map((r) => ({
      source: 'letterboxd', title: r.Name, year: Number(r.Year) || undefined, type: 'movie',
      status: towatch ? 'towatch' : 'seen',
      rating: towatch ? undefined : clampRating(Number(r.Rating)),
      seenAt: towatch ? undefined : time(r['Watched Date'] || r.Date),
    }));
  }
  // IMDb
  if (cols.includes('Const')) {
    const rated = cols.includes('Your Rating');
    return rows.filter((r) => IMDB_ID.test(r.Const)).map((r) => ({
      source: 'imdb', title: r.Title || r['Original Title'], year: Number(r.Year) || undefined, imdb: r.Const,
      type: /series|mini|episode/i.test(r['Title Type'] || '') ? 'tv' : 'movie',
      status: rated ? 'seen' : 'towatch',
      rating: rated ? clampRating(Number(r['Your Rating']) / 2) : undefined,
      seenAt: rated ? time(r['Date Rated']) : undefined,
    }));
  }
  return [];
}

function readTrakt(base, data) {
  if (!Array.isArray(data)) return [];
  const towatch = base.includes('watchlist');
  const out = [];
  for (const x of data) {
    if (!x || typeof x !== 'object') continue;
    const m = x.movie || x.show;
    if (!m || typeof m !== 'object') continue;
    // An episode or season (history, ratings): the series counts as seen, without the episode's rating.
    const part = !!(x.episode || x.season);
    out.push({
      source: 'trakt', title: m.title, year: Number(m.year) || undefined,
      imdb: IMDB_ID.test(m.ids?.imdb || '') ? m.ids.imdb : undefined,
      tmdb: Number.isInteger(m.ids?.tmdb) ? m.ids.tmdb : undefined,
      type: x.movie ? 'movie' : 'tv',
      status: towatch ? 'towatch' : 'seen',
      rating: towatch || part ? undefined : clampRating(Number(x.rating) / 2),
      seenAt: towatch ? undefined : time(x.last_watched_at || x.watched_at || x.rated_at),
    });
  }
  return out;
}

// Merges the rows of several files: one row per title, "seen" wins, the rating and the latest date are kept.
export function mergeRows(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!r.title && !r.imdb && !r.tmdb) continue;
    const k = r.tmdb ? `${r.type}:${r.tmdb}` : r.imdb ? r.imdb : `${r.type}|${String(r.title).toLowerCase()}|${r.year || ''}`;
    const p = by.get(k);
    if (!p) { by.set(k, { ...r }); continue; }
    if (r.status === 'seen') p.status = 'seen';
    p.rating = p.rating || r.rating;
    p.seenAt = Math.max(p.seenAt || 0, r.seenAt || 0) || undefined;
    p.imdb = p.imdb || r.imdb;
    p.tmdb = p.tmdb || r.tmdb;
  }
  return [...by.values()];
}

// Finds the TMDB title of a row. `tmdb(path, params)` is the TMDB client. Returns a TMDB item or null.
export async function resolve(row, tmdb) {
  const withType = (type) => (it) => (it ? { ...it, media_type: type } : null);
  if (row.tmdb) {
    try { return withType(row.type)(await tmdb(`/${row.type}/${row.tmdb}`)); } catch { /* try the other ids */ }
  }
  if (row.imdb) {
    const f = await tmdb(`/find/${row.imdb}`, { external_source: 'imdb_id' });
    const hit = row.type === 'tv' ? (f.tv_results?.[0] && withType('tv')(f.tv_results[0])) || withType('movie')(f.movie_results?.[0])
      : (f.movie_results?.[0] && withType('movie')(f.movie_results[0])) || withType('tv')(f.tv_results?.[0]);
    if (hit) return hit;
  }
  if (!row.title) return null;
  const type = row.type === 'tv' ? 'tv' : 'movie';
  const yearKey = type === 'tv' ? 'first_air_date_year' : 'primary_release_year';
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const search = async (params) => (await tmdb(`/search/${type}`, { query: row.title, ...params })).results || [];
  let hits = row.year ? await search({ [yearKey]: row.year }) : [];
  // Release years differ by a year between countries: try without the year, closest year first.
  if (!hits.length) {
    const yearOf = (it) => Number((it.release_date || it.first_air_date || '').slice(0, 4)) || 0;
    hits = (await search({})).filter((it) => !row.year || Math.abs(yearOf(it) - row.year) <= 1);
  }
  if (!hits.length) return null;
  // Prefer an exact title match.
  const exact = hits.find((it) => [it.title, it.name, it.original_title, it.original_name].some((t) => norm(t) === norm(row.title)));
  return withType(type)(exact || hits[0]);
}

// Minimal .zip reader (stored or deflated entries) using the browser's DecompressionStream:
// returns [{ name, text }] for the entries whose name matches `want`.
export async function unzip(buffer, want = /\.(csv|json)$/i) {
  const b = new Uint8Array(buffer);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // End of central directory: signature 0x06054b50, searched from the end.
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw Object.assign(new Error('Not a zip file'), { code: 'errBadFile' });
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const out = [];
  const dec = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= b.length; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!want.test(name) || name.startsWith('__MACOSX')) continue;
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = b.subarray(start, start + size);
    let bytes;
    if (method === 0) bytes = data;
    else if (method === 8) bytes = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else continue;
    out.push({ name, text: dec.decode(bytes) });
  }
  return out;
}
