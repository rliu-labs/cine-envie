// "My year": statistics on the titles seen in a given year (count, hours, genres, months, favourites).
// Pure functions, computed in the browser from the "Seen" list.

// When a title was seen: the date recorded when it was marked as seen (or imported), else its last change.
export const seenTime = (e) => Number(e.seenAt) || Number(e.updatedAt) || 0;

export function seenYears(entries) {
  const years = new Set();
  for (const e of entries) if (e.status === 'seen' && seenTime(e)) years.add(new Date(seenTime(e)).getFullYear());
  return [...years].sort((a, b) => b - a);
}

export function yearStats(entries, year) {
  const seen = entries.filter((e) => e.status === 'seen' && seenTime(e) && new Date(seenTime(e)).getFullYear() === year);
  const movies = seen.filter((e) => e.media_type === 'movie');
  const months = Array(12).fill(0);
  const genres = new Map();
  const decades = new Map();
  let minutes = 0;
  let timed = 0;
  for (const e of seen) {
    months[new Date(seenTime(e)).getMonth()]++;
    for (const g of e.genre_ids || []) genres.set(g, (genres.get(g) || 0) + 1);
    const y = Number(String(e.date || '').slice(0, 4));
    if (y) decades.set(Math.floor(y / 10) * 10, (decades.get(Math.floor(y / 10) * 10) || 0) + 1);
  }
  for (const e of movies) if (Number(e.runtime) > 0) { minutes += Number(e.runtime); timed++; }
  const rated = seen.filter((e) => e.rating >= 1);
  const byCount = (m) => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return {
    year,
    total: seen.length,
    movies: movies.length,
    series: seen.length - movies.length,
    minutes, // movies with a known runtime only
    timed, // how many movies that is
    avgRating: rated.length ? Math.round((rated.reduce((s, e) => s + e.rating, 0) / rated.length) * 10) / 10 : 0,
    months,
    genres: byCount(genres).slice(0, 6),
    decade: byCount(decades)[0]?.[0] ?? null,
    favourites: [...rated].sort((a, b) => b.rating - a.rating || seenTime(b) - seenTime(a)).slice(0, 6),
  };
}

// Movies of the year still missing a runtime (imported titles): fetched once, then saved in the list.
export const missingRuntime = (entries, year) => entries.filter((e) => e.status === 'seen' && e.media_type === 'movie' && !(Number(e.runtime) > 0)
  && seenTime(e) && new Date(seenTime(e)).getFullYear() === year);
