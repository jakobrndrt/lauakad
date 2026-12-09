// Pure game-night maths for the Lauakad MCP server. No I/O, so it can be tested without Deno or Supabase.
// Mirrors src/lib/wrap.ts and src/lib/season.ts: keep the rules in step with those files.

export interface PlayerRow { id: string; name: string; display_name: string | null }
export interface GameRow { id: string; name: string; counted_in_total: boolean | null; is_small_game: boolean | null }
export interface ScoreRow { game_id: string; player_id: string; score: number; round_number: number; created_at: string | null }
export interface SujefaRow { player_id: string; created_at: string }

export interface Play {
  game: string;
  time: Date;
  scores: Record<string, number>;
  ranks: Record<string, number>;
  winners: string[];
  small: boolean;
  counted: boolean;
}
export interface Night { day: string; start: Date; end: Date; plays: Play[] }

const TZ = "Europe/Tallinn";
/** Rounds before this were bulk-loaded; their real date is unknown (2025-10-13 00:00 Tallinn). */
export const BULK_LOAD_END = new Date("2025-10-12T21:00:00Z");
const SESSION_GAP_MS = 6 * 3_600_000;

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const yearFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric" });
/** Calendar day (yyyy-MM-dd) of a game night: before 06:00 still counts as the evening before. */
export const nightDay = (d: Date) => dayFmt.format(new Date(d.getTime() - 6 * 3_600_000));
export const yearOf = (d: Date) => Number(yearFmt.format(d));
export const currentYear = () => yearOf(new Date());

export interface Data {
  players: PlayerRow[];
  games: GameRow[];
  scores: ScoreRow[];
  sujefa: SujefaRow[];
}

export const nameOf = (p: PlayerRow) => p.display_name || p.name;

export const getPlays = (data: Data): Play[] => {
  const games = new Map(data.games.map((g) => [g.id, g]));
  const names = new Map(data.players.map((p) => [p.id, nameOf(p)]));
  const rounds = new Map<string, ScoreRow[]>();
  for (const s of data.scores) {
    const key = `${s.game_id}|${s.round_number}`;
    (rounds.get(key) ?? rounds.set(key, []).get(key)!).push(s);
  }
  const plays: Play[] = [];
  for (const rows of rounds.values()) {
    const game = games.get(rows[0].game_id);
    const times = rows.map((r) => (r.created_at ? new Date(r.created_at).getTime() : NaN)).filter((t) => !Number.isNaN(t));
    if (!game || !times.length) continue;
    const time = new Date(Math.min(...times));
    if (time < BULK_LOAD_END) continue;
    const scores: Record<string, number> = {};
    for (const r of rows) scores[names.get(r.player_id) ?? "?"] = r.score;
    const values = Object.values(scores);
    const top = Math.max(...values);
    plays.push({
      game: game.name,
      time,
      scores,
      ranks: Object.fromEntries(Object.keys(scores).map((n) => [n, 1 + values.filter((v) => v > scores[n]).length])),
      winners: Object.keys(scores).filter((n) => scores[n] === top),
      small: !!game.is_small_game,
      counted: game.counted_in_total !== false,
    });
  }
  return plays.sort((a, b) => a.time.getTime() - b.time.getTime());
};

/** A new game within 6 hours of the previous one is the same game night. */
export const getNights = (plays: Play[]): Night[] => {
  const nights: Night[] = [];
  for (const play of plays) {
    const last = nights[nights.length - 1];
    if (last && play.time.getTime() - last.end.getTime() < SESSION_GAP_MS) {
      last.plays.push(play);
      last.end = play.time;
    } else {
      nights.push({ day: nightDay(play.time), start: play.time, end: play.time, plays: [play] });
    }
  }
  return nights;
};

/** Season totals from counted games. `season` null = all time. Undated (bulk-loaded) rounds form the baseline. */
export const getTotals = (data: Data, season: number | null): Record<string, number> => {
  const games = new Map(data.games.map((g) => [g.id, g]));
  const names = new Map(data.players.map((p) => [p.id, nameOf(p)]));
  const totals: Record<string, number> = Object.fromEntries(data.players.map((p) => [nameOf(p), 0]));
  for (const s of data.scores) {
    const g = games.get(s.game_id);
    if (!g || g.counted_in_total === false) continue;
    const date = s.created_at ? new Date(s.created_at) : null;
    if (season !== null && date && yearOf(date) !== season) continue;
    totals[names.get(s.player_id) ?? "?"] = (totals[names.get(s.player_id) ?? "?"] ?? 0) + s.score;
  }
  return totals;
};

export const getSujefaWins = (data: Data, season: number | null): Record<string, number> => {
  const names = new Map(data.players.map((p) => [p.id, nameOf(p)]));
  const wins: Record<string, number> = Object.fromEntries(data.players.map((p) => [nameOf(p), 0]));
  for (const r of data.sujefa) {
    if (season !== null && yearOf(new Date(r.created_at)) !== season) continue;
    const n = names.get(r.player_id);
    if (n) wins[n] = (wins[n] ?? 0) + 1;
  }
  return wins;
};

export const inSeason = (d: Date, season: number | null) => season === null || yearOf(d) === season;

/** Standings sorted best first, with gap to the leader. Ties share a place. */
export const standings = (data: Data, season: number | null) => {
  const totals = getTotals(data, season);
  const sujefa = getSujefaWins(data, season);
  const rows = Object.keys(totals)
    .map((player) => ({ player, points: totals[player], sujefa_wins: sujefa[player] ?? 0 }))
    .sort((a, b) => b.points - a.points || a.player.localeCompare(b.player));
  return rows.map((r) => ({
    place: 1 + rows.filter((o) => o.points > r.points).length,
    ...r,
    behind_leader: rows[0].points - r.points,
  }));
};

export const nightSummary = (n: Night) => ({
  date: n.day,
  games_played: n.plays.length,
  games: n.plays.map((p) => ({
    game: p.game,
    time: p.time.toISOString(),
    winners: p.winners,
    scores: p.scores,
    counts_towards_season: p.counted,
  })),
  points_earned: n.plays.reduce<Record<string, number>>((acc, p) => {
    if (p.counted) for (const [k, v] of Object.entries(p.scores)) acc[k] = (acc[k] ?? 0) + v;
    return acc;
  }, {}),
});

export const playerStats = (data: Data, player: string, season: number | null) => {
  const all = getPlays(data).filter((p) => inSeason(p.time, season) && player in p.scores);
  const place = (p: Play) => p.ranks[player];
  const byGame: Record<string, { plays: number; wins: number }> = {};
  for (const p of all) {
    const g = (byGame[p.game] ??= { plays: 0, wins: 0 });
    g.plays++;
    if (p.winners.includes(player)) g.wins++;
  }
  const wins = all.filter((p) => p.winners.includes(player)).length;
  const bigGames = all.filter((p) => !p.small);
  return {
    player,
    plays: all.length,
    wins,
    win_rate: all.length ? Math.round((wins / all.length) * 1000) / 10 : null,
    average_place_in_big_games: bigGames.length ? Math.round((bigGames.reduce((s, p) => s + place(p), 0) / bigGames.length) * 100) / 100 : null,
    per_game: Object.entries(byGame).map(([game, v]) => ({ game, ...v })).sort((a, b) => b.plays - a.plays),
    nights_played: getNights(all).length,
    sujefa_wins: getSujefaWins(data, season)[player] ?? 0,
  };
};
