// "Date and era" filters: release date (period, sort) and the era the story takes place in.
// TMDB has no "setting period" field, so an era is a set of TMDB keywords (with_keywords, OR-ed).
// Keyword ids checked on themoviedb.org/keyword/<id> (December 2026).

export const ERAS = {
  prehistory: [10506, 4428, 192918], // prehistory, stone age, prehistoric man
  antiquity: [5049, 162861, 157894, 1405, 1394, 317728, 186939], // ancient Rome / Greece / Egypt, Roman Empire, gladiator, sword and sandal, pharaoh
  middleAges: [161257, 41406, 355987, 228166, 220707, 215160, 237612, 213097, 10466, 5895], // medieval, Middle Ages, 11th-15th century, knight, Vikings
  earlyModern: [197963, 208244, 207941, 160279, 7537, 4319], // Renaissance, 16th-18th century, Tudor, French Revolution
  c19: [207928, 8250, 33384, 179585, 155573, 4542], // 19th century, Victorian England, Napoleonic wars, American Civil War, Wild West, gold rush
  c1900: [210184, 207876, 214548, 2504, 947, 5571, 255562], // 1910s-1930s, World War I, Prohibition, Great Depression, Belle Époque
  ww2: [1956, 207883, 189422], // World War II, 1940s, Nazi occupation
  c1950: [208611, 208992, 1228, 2957, 2106, 160224], // 1950s-1970s, Vietnam War, Cold War, post-WWII
  c1980: [208289, 210608], // 1980s, 1990s
  future: [2964, 11239, 244256, 4458, 4565], // future, distant / near future, post-apocalyptic future, dystopia
};
export const ERA_KEYS = Object.keys(ERAS);

// Release periods: 'recent' = the last 3 years, a decade ('1990' = 1990-1999), 'old' = before 1970.
export const RELEASES = ['recent', '2020', '2010', '2000', '1990', '1980', '1970', 'old'];
export const SORTS = ['auto', 'newest', 'oldest', 'rating'];

export const DEFAULT_FILTERS = { release: 'any', era: 'any', sort: 'auto' };
export function cleanFilters(f) {
  const o = f && typeof f === 'object' ? f : {};
  return {
    release: RELEASES.includes(o.release) ? o.release : 'any',
    era: ERA_KEYS.includes(o.era) ? o.era : 'any',
    sort: SORTS.includes(o.sort) ? o.sort : 'auto',
  };
}
export const activeCount = (f) => ['release', 'era'].filter((k) => f[k] !== 'any').length + (f.sort !== 'auto' ? 1 : 0);

const iso = (d) => d.toISOString().slice(0, 10);
// Date range { from, to } ('YYYY-MM-DD', either may be undefined) of a release period.
export function releaseRange(key, today = new Date()) {
  if (key === 'recent') return { from: `${today.getFullYear() - 3}-01-01`, to: iso(today) };
  if (key === 'old') return { from: undefined, to: '1969-12-31' };
  if (/^\d{4}$/.test(key)) { const y = Number(key); return { from: `${y}-01-01`, to: `${y + 9}-12-31` }; }
  return { from: undefined, to: undefined };
}

// TMDB /discover parameters for the filters (merged over the caller's own parameters).
// `base` is what the caller would send without filters; keys set to undefined are dropped by the client.
export function discoverParams(type, f, base = {}, today = new Date()) {
  const dateKey = type === 'tv' ? 'first_air_date' : 'primary_release_date';
  const out = { ...base };
  if (f.release !== 'any') {
    const { from, to } = releaseRange(f.release, today);
    out[`${dateKey}.gte`] = from;
    out[`${dateKey}.lte`] = to;
  }
  if (f.era !== 'any') {
    out.with_keywords = ERAS[f.era].join('|');
    // Keyword lists are short: lower the "known title" threshold so they are not emptied.
    out['vote_count.gte'] = Math.min(Number(out['vote_count.gte']) || 0, 50);
  }
  if (f.sort === 'newest' || f.sort === 'oldest') {
    out.sort_by = `${dateKey}.${f.sort === 'newest' ? 'desc' : 'asc'}`;
    // Never upcoming titles, and no undated ones at the start of an ascending sort.
    if (!out[`${dateKey}.lte`] || out[`${dateKey}.lte`] > iso(today)) out[`${dateKey}.lte`] = iso(today);
    if (f.sort === 'oldest' && !out[`${dateKey}.gte`]) out[`${dateKey}.gte`] = '1900-01-01';
  } else if (f.sort === 'rating') {
    out.sort_by = 'vote_average.desc';
    out['vote_count.gte'] = Math.max(Number(out['vote_count.gte']) || 0, f.era !== 'any' ? 200 : 1000);
  }
  return out;
}

export const dateOf = (it) => it.release_date || it.first_air_date || it.date || '';

// Keeps the titles released in the period (used on results TMDB did not filter, e.g. recommendations).
export function inRelease(it, key, today = new Date()) {
  if (key === 'any') return true;
  const d = dateOf(it);
  if (!d) return false;
  const { from, to } = releaseRange(key, today);
  return (!from || d >= from) && (!to || d <= to);
}

// Orders results by the chosen sort; 'auto' keeps the given order (mood score, popularity...).
export function sortItems(items, sort) {
  const list = [...items];
  if (sort === 'newest') return list.sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
  if (sort === 'oldest') return list.sort((a, b) => (dateOf(a) || '9').localeCompare(dateOf(b) || '9'));
  if (sort === 'rating') return list.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0));
  return list;
}
