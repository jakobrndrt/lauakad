import { subHours } from "date-fns";
import type { Game } from "@/data/gamesData";
import { BULK_LOAD_END } from "@/lib/season";
import { toDayKey } from "@/lib/sessionDate";

/**
 * One game played once. Scores are placement points (a small game: 1 for the winner, 0 for the rest;
 * a big game: 4-3-2-1), so only who finished where means anything, never the size of a gap.
 */
export interface Play {
  gameId: string;
  gameName: string;
  time: Date;
  scores: Record<string, number>;
  /** 1 = first; players on the same score share a place */
  ranks: Record<string, number>;
  winners: string[];
  /** only the winner is told apart from the rest */
  small: boolean;
  /** adds to the season total */
  counted: boolean;
}

/** A new game within this long of the previous one is still the same game night. */
const SESSION_GAP_HOURS = 6;

export const getPlays = (games: Game[]): Play[] => {
  const plays: Play[] = [];
  for (const game of games) {
    const rounds = game.players[0]?.scores.length ?? 0;
    for (let i = 0; i < rounds; i++) {
      const raw = game.players[0]?.scoreDates?.[i];
      const time = raw ? new Date(raw) : null;
      if (!time || Number.isNaN(time.getTime()) || time < BULK_LOAD_END) continue;
      const scores = Object.fromEntries(game.players.map((p) => [p.name, p.scores[i] ?? 0]));
      const values = Object.values(scores);
      const top = Math.max(...values);
      const ranks = Object.fromEntries(Object.keys(scores).map((n) => [n, 1 + values.filter((v) => v > scores[n]).length]));
      plays.push({
        gameId: game.id,
        gameName: game.name,
        time,
        scores,
        ranks,
        winners: Object.keys(scores).filter((n) => scores[n] === top),
        small: !!game.isSmallGame,
        counted: game.countedInTotal,
      });
    }
  }
  return plays.sort((a, b) => a.time.getTime() - b.time.getTime());
};

export interface Session {
  start: Date;
  end: Date;
  plays: Play[];
}

/** Game nights worked out from when scores were entered, so nothing has to be set up. */
export const getSessions = (plays: Play[]): Session[] => {
  const sessions: Session[] = [];
  for (const play of plays) {
    const last = sessions[sessions.length - 1];
    if (last && play.time.getTime() - last.end.getTime() < SESSION_GAP_HOURS * 3_600_000) {
      last.plays.push(play);
      last.end = play.time;
    } else {
      sessions.push({ start: play.time, end: play.time, plays: [play] });
    }
  }
  return sessions;
};

export interface RaceFrame {
  game: string;
  winners: string[];
  totals: Record<string, number>;
}

export type Slide =
  | { kind: "intro"; label: string; title: string; plays: number; games: string[]; nights?: number }
  | { kind: "champion"; label: string; winners: string[]; wins: number; plays: number }
  | { kind: "points"; label: string; rows: { name: string; points: number; wins: number; played: number }[] }
  | { kind: "season"; label: string; rows: { name: string; before: number; after: number; rankBefore: number; rankAfter: number }[] }
  | { kind: "race"; label: string; frames: RaceFrame[] }
  | { kind: "podium"; label: string; rows: { name: string; wins: number }[] }
  | { kind: "turn"; label: string; name: string; behindAfter: number; of: number; changes: number }
  | { kind: "streak"; label: string; name: string; length: number; gameNames: string[] }
  | { kind: "nemesis"; label: string; a: string; b: string; aWins: number; bWins: number }
  | { kind: "favourite"; label: string; game: string; times: number; kings: string[] }
  | { kind: "kings"; label: string; rows: { game: string; name: string; wins: number; of: number }[] }
  | { kind: "titles"; label: string; rows: { name: string; title: string; note: string }[] }
  | { kind: "outro"; title: string };

const count = <T,>(items: T[], pick: (item: T) => string[]) => {
  const out: Record<string, number> = {};
  for (const item of items) for (const key of pick(item)) out[key] = (out[key] ?? 0) + 1;
  return out;
};

const top = (tally: Record<string, number>) => {
  const best = Math.max(0, ...Object.values(tally));
  return { best, names: Object.keys(tally).filter((n) => tally[n] === best && best > 0) };
};

const unique = <T,>(items: T[]) => [...new Set(items)];
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Longest run of wins in a row (a tie breaks the run). */
const longestStreak = (plays: Play[]) => {
  let best = { name: "", length: 0, gameNames: [] as string[] };
  let run = best;
  for (const play of plays) {
    if (play.winners.length !== 1) {
      run = { name: "", length: 0, gameNames: [] };
      continue;
    }
    const [w] = play.winners;
    run = w === run.name ? { name: w, length: run.length + 1, gameNames: [...run.gameNames, play.gameName] } : { name: w, length: 1, gameNames: [play.gameName] };
    if (run.length > best.length) best = run;
  }
  return best;
};

/** Who finished ahead of whom most often, in games where the two places are told apart. */
const findNemesis = (plays: Play[], names: string[], minGames: number) => {
  let best: { a: string; b: string; aWins: number; bWins: number } | null = null;
  let bestGap = 0;
  for (const a of names) {
    for (const b of names) {
      if (a >= b) continue;
      let aWins = 0;
      let bWins = 0;
      for (const p of plays) {
        if (p.ranks[a] < p.ranks[b]) aWins++;
        else if (p.ranks[b] < p.ranks[a]) bWins++;
      }
      if (aWins + bWins < minGames) continue;
      const gap = Math.abs(aWins - bWins);
      if (gap > bestGap) {
        bestGap = gap;
        best = aWins >= bWins ? { a, b, aWins, bWins } : { a: b, b: a, aWins: bWins, bWins: aWins };
      }
    }
  }
  return bestGap >= 2 ? best : null;
};

/** The season total game by game, from the games that count; the night's own points only. */
const getRace = (plays: Play[], names: string[]): RaceFrame[] => {
  const totals = Object.fromEntries(names.map((n) => [n, 0]));
  return plays
    .filter((p) => p.counted)
    .map((p) => {
      for (const n of names) totals[n] += p.scores[n] ?? 0;
      return { game: p.gameName, winners: p.winners, totals: { ...totals } };
    });
};

/** Funny but kind titles, one per player, each given out once. */
const getTitles = (plays: Play[], names: string[], night: boolean): Slide & { kind: "titles" } => {
  const big = plays.filter((p) => !p.small);
  const wins = count(plays, (p) => p.winners);
  const podium = count(big, (p) => names.filter((n) => p.ranks[n] === 2));
  const last = count(big, (p) => names.filter((n) => p.ranks[n] === Math.max(...Object.values(p.ranks))));
  const finale = plays.length ? { [plays[plays.length - 1].winners[0]]: 1 } : {};

  const candidates = [
    { title: night ? "Õhtu kuningas" : "Aasta kuningas", tally: wins, note: (n: number) => plural(n, "võit", "võitu"), min: 1 },
    { title: "Hõbemedal", tally: podium, note: (n: number) => `${n}× teine koht`, min: 2 },
    { title: "Seltskonna hing", tally: last, note: (n: number) => `${n}× viimane, aga rõõmsalt`, min: 2 },
    ...(night ? [{ title: "Lõpuvõitja", tally: finale, note: () => "võttis viimase mängu", min: 1 }] : []),
  ];

  const taken = new Set<string>();
  const rows: { name: string; title: string; note: string }[] = [];
  for (const c of candidates) {
    const { best, names: tied } = top(c.tally);
    const name = tied.find((n) => !taken.has(n) && names.includes(n));
    if (!name || best < c.min) continue;
    taken.add(name);
    rows.push({ name, title: c.title, note: c.note(best) });
  }
  for (const name of names) if (!taken.has(name)) rows.push({ name, title: "Hea seltskond", note: "ilma teieta poleks mängu" });
  return { kind: "titles", label: night ? "Tiitlid" : "Aasta tiitlid", rows };
};

const pointsRows = (plays: Play[], names: string[]) =>
  names
    .map((name) => ({
      name,
      points: plays.filter((p) => p.counted).reduce((sum, p) => sum + (p.scores[name] ?? 0), 0),
      wins: plays.filter((p) => p.winners.includes(name)).length,
      played: plays.length,
    }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins);

/** Season totals just before and just after the night. */
const seasonRows = (before: Play[], night: Play[], names: string[]) => {
  const total = (plays: Play[], n: string) => plays.filter((p) => p.counted).reduce((sum, p) => sum + (p.scores[n] ?? 0), 0);
  const rank = (values: Record<string, number>, n: string) => 1 + names.filter((o) => values[o] > values[n]).length;
  const b = Object.fromEntries(names.map((n) => [n, total(before, n)]));
  const a = Object.fromEntries(names.map((n) => [n, total([...before, ...night], n)]));
  return names
    .map((name) => ({ name, before: b[name], after: a[name], rankBefore: rank(b, name), rankAfter: rank(a, name) }))
    .sort((x, y) => y.after - x.after);
};

const MONTHS = ["jaanuar", "veebruar", "märts", "aprill", "mai", "juuni", "juuli", "august", "september", "oktoober", "november", "detsember"];

/** The story for one game night. */
/** `yearPlays` are all games of that year, to work out the season standing before and after. */
export const buildSessionWrap = (session: Session, names: string[], yearPlays: Play[]): Slide[] => {
  const { plays } = session;
  if (plays.length === 0) return [];
  const slides: Slide[] = [];
  const day = new Date(session.start.getTime() - 6 * 3_600_000);
  slides.push({ kind: "intro", label: "Mänguõhtu kokkuvõte", title: `${day.getDate()}. ${MONTHS[day.getMonth()]}`, plays: plays.length, games: unique(plays.map((p) => p.gameName)) });

  const wins = count(plays, (p) => p.winners);
  const { best, names: champs } = top(wins);
  if (champs.length) slides.push({ kind: "champion", label: "Õhtu kuningas", winners: champs, wins: best, plays: plays.length });

  if (plays.some((p) => p.counted)) slides.push({ kind: "points", label: "Õhtu punktid", rows: pointsRows(plays, names) });

  const race = getRace(plays, names);
  if (race.length >= 3) slides.push({ kind: "race", label: "Õhtu mäng mängu haaval", frames: race });

  // the night's turning point: the champion was behind after the first half
  if (race.length >= 4 && champs.length === 1) {
    const half = race[Math.floor(race.length / 2) - 1].totals;
    const leader = Math.max(...Object.values(half));
    const finalTop = champs[0];
    const behind = half[finalTop] < leader;
    let changes = 0;
    let prev = "";
    for (const f of race) {
      const m = Math.max(...Object.values(f.totals));
      const lead = names.filter((n) => f.totals[n] === m);
      if (lead.length === 1) {
        if (prev && lead[0] !== prev) changes++;
        prev = lead[0];
      }
    }
    if (behind || changes >= 2) slides.push({ kind: "turn", label: behind ? "Pöördepunkt" : "Edu vahetus", name: finalTop, behindAfter: Math.floor(race.length / 2), of: race.length, changes });
  }

  const streak = longestStreak(plays);
  if (streak.length >= 2) slides.push({ kind: "streak", label: "Võiduseeria", name: streak.name, length: streak.length, gameNames: streak.gameNames });

  const nemesis = findNemesis(plays.filter((p) => !p.small), names, 3);
  if (nemesis) slides.push({ kind: "nemesis", label: "Duell", ...nemesis });

  if (plays.length >= 2) slides.push(getTitles(plays, names, true));

  const earlier = yearPlays.filter((p) => p.time < session.start);
  const season = seasonRows(earlier, plays, names);
  if (season.some((r) => r.after !== r.before)) slides.push({ kind: "season", label: "Hooaja seis enne ja pärast", rows: season });
  slides.push({ kind: "outro", title: "Järgmise korrani!" });
  return slides;
};

/** The story for a whole year. */
export const buildYearWrap = (plays: Play[], sessions: Session[], names: string[], year: number): Slide[] => {
  if (plays.length === 0) return [];
  const slides: Slide[] = [];
  slides.push({ kind: "intro", label: "Aasta kokkuvõte", title: String(year), plays: plays.length, games: unique(plays.map((p) => p.gameName)), nights: sessions.length });

  const wins = count(plays, (p) => p.winners);
  const { best, names: champs } = top(wins);
  if (champs.length) slides.push({ kind: "champion", label: "Aasta kuningas", winners: champs, wins: best, plays: plays.length });
  if (plays.some((p) => p.counted)) slides.push({ kind: "points", label: "Punkte aasta jooksul", rows: pointsRows(plays, names) });
  slides.push({ kind: "podium", label: "Võidud aasta jooksul", rows: names.map((name) => ({ name, wins: wins[name] ?? 0 })).sort((a, b) => b.wins - a.wins) });

  const played = count(plays, (p) => [p.gameName]);
  const fav = top(played);
  if (fav.names[0]) {
    const gw = count(plays.filter((p) => p.gameName === fav.names[0]), (p) => p.winners);
    slides.push({ kind: "favourite", label: "Aasta mäng", game: fav.names[0], times: fav.best, kings: top(gw).names });
  }

  const kings = Object.keys(played)
    .filter((g) => played[g] >= 3)
    .map((game) => {
      const gw = count(plays.filter((p) => p.gameName === game), (p) => p.winners);
      const { best: w, names: who } = top(gw);
      return { game, name: who.length === 1 ? who[0] : "", wins: w, of: played[game] };
    })
    .filter((r) => r.name)
    .sort((a, b) => b.wins / b.of - a.wins / a.of)
    .slice(0, 5);
  if (kings.length >= 2) slides.push({ kind: "kings", label: "Mängude meistrid", rows: kings });

  const streak = longestStreak(plays);
  if (streak.length >= 2) slides.push({ kind: "streak", label: "Pikim võiduseeria", name: streak.name, length: streak.length, gameNames: streak.gameNames });

  const nemesis = findNemesis(plays.filter((p) => !p.small), names, 5);
  if (nemesis) slides.push({ kind: "nemesis", label: "Aasta duell", ...nemesis });

  slides.push(getTitles(plays, names, false));
  slides.push({ kind: "outro", title: `Tubli ${year}!` });
  return slides;
};
