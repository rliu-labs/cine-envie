// Links to share a title or a list, and the random "Pick for me" draw. Pure functions, tested.

// One title: ".../#title/movie/603". Opens the title page in the app.
export const titleLink = (base, it) => `${base}#title/${it.media_type === 'tv' ? 'tv' : 'movie'}/${Number(it.id)}`;
export function parseTitle(hash) {
  const m = /^#title\/(movie|tv)\/(\d{1,10})$/.exec(hash || '');
  return m ? { type: m[1], id: Number(m[2]) } : null;
}

// A list: ".../#shared/m603.t1399.m155" (m = movie, t = series), at most MAX_SHARED titles so that the
// link stays short enough for a QR code and a chat message.
export const MAX_SHARED = 60;
export function listLink(base, items) {
  const ids = items.slice(0, MAX_SHARED).map((it) => `${it.media_type === 'tv' ? 't' : 'm'}${Number(it.id)}`);
  return `${base}#shared/${ids.join('.')}`;
}
export function parseList(hash) {
  const m = /^#shared\/([mt]\d{1,10}(?:\.[mt]\d{1,10})*)$/.exec(hash || '');
  if (!m) return null;
  const seen = new Set();
  return m[1].split('.').slice(0, MAX_SHARED).map((s) => ({ media_type: s[0] === 't' ? 'tv' : 'movie', id: Number(s.slice(1)) }))
    .filter((it) => it.id > 0 && !seen.has(`${it.media_type}:${it.id}`) && seen.add(`${it.media_type}:${it.id}`));
}

// "Pick for me": one item drawn at random, avoiding `avoid` (a Set of "type:id" keys) when possible.
// Better rated titles are a little more likely: weight = 1 + rating / 10.
export function pickRandom(items, avoid = new Set(), rand = Math.random) {
  const key = (it) => `${it.media_type}:${it.id}`;
  const pool = items.filter((it) => !avoid.has(key(it)));
  const list = pool.length ? pool : items;
  if (!list.length) return null;
  const w = list.map((it) => 1 + Math.max(0, Math.min(10, Number(it.vote_average) || 0)) / 10);
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) { r -= w[i]; if (r < 0) return list[i]; }
  return list[list.length - 1];
}
