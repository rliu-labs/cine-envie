// Series follow-up: episode progress ({ s, e } = last episode seen, { s: 0, e: 0 } = none yet),
// the next episode to watch, how many aired episodes are left to catch up, and the next air date.

export const epCode = (ep) => `S${String(ep.s).padStart(2, '0')}E${String(ep.e).padStart(2, '0')}`;

// Regular seasons of a TMDB series (specials, season 0, and empty seasons left out), in order.
export function seasonsOf(d) {
  return (d?.seasons || [])
    .filter((x) => x.season_number > 0 && x.episode_count > 0)
    .map((x) => ({ n: x.season_number, count: x.episode_count }))
    .sort((a, b) => a.n - b.n);
}

const before = (a, b) => a.s < b.s || (a.s === b.s && a.e < b.e);
const lastAired = (d) => (d?.last_episode_to_air ? { s: d.last_episode_to_air.season_number, e: d.last_episode_to_air.episode_number } : null);

export function nextEpisode(progress, seasons) {
  const p = progress || { s: 0, e: 0 };
  const cur = seasons.find((x) => x.n === p.s);
  if (cur && p.e < cur.count) return { s: p.s, e: p.e + 1 };
  const nxt = seasons.find((x) => x.n > p.s);
  return nxt ? { s: nxt.n, e: 1 } : null;
}

// Aired episodes after `progress`.
export function behind(progress, seasons, last) {
  if (!last) return 0;
  const p = progress || { s: 0, e: 0 };
  let n = 0;
  for (const x of seasons) {
    for (let e = 1; e <= x.count; e++) {
      const ep = { s: x.n, e };
      if (before(p, ep) && !before(last, ep)) n++;
    }
  }
  return n;
}

// Everything the follow-up needs from a TMDB series (details) and the saved progress.
export function seriesState(progress, d) {
  const seasons = seasonsOf(d);
  const last = lastAired(d);
  const next = nextEpisode(progress, seasons);
  const up = d?.next_episode_to_air;
  return {
    seasons,
    next,
    nextAired: !!(next && last && !before(last, next)),
    behind: behind(progress, seasons, last),
    upcoming: up?.air_date ? { s: up.season_number, e: up.episode_number, date: up.air_date } : null,
    ended: ['Ended', 'Canceled'].includes(d?.status),
    total: seasons.reduce((n, x) => n + x.count, 0),
  };
}
