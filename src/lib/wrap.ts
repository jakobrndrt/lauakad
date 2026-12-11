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

/** A timed game, from the timer. */
export interface Timing {
  game: string;
  start: Date;
  seconds: number;
}

/** What the timer and the sujefa add on top of the scores. */
export interface Extra {
  timers: Timing[];
  sujefa: { name: string; time: Date }[];
}

export interface RaceFrame {
  game: string;
  winners: string[];
  totals: Record<string, number>;
}

export type Slide = (
  | { kind: "intro"; label: string; title: string; plays: number; games: string[]; nights?: number; who?: string }
  | { kind: "facts"; label: string; rows: { big: string; text: string }[] }
  | { kind: "months"; label: string; counts: number[]; best: number; note: string }
  | { kind: "me"; label: string; name: string; big: string | number; unit: string; sub: string }
  | { kind: "rankpath"; label: string; name: string; frames: { game: string; rank: number }[] }
  | { kind: "mygames"; label: string; name: string; rows: { game: string; wins: number; of: number }[] }
  | { kind: "versus"; label: string; name: string; ahead: { other: string; n: number; of: number } | null; behind: { other: string; n: number; of: number } | null }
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
  | { kind: "card"; label: string; title: string; winners: string[]; wins: number; plays: number; games: string[]; rows: { name: string; value: number; unit: string }[] }
  | { kind: "outro"; title: string }
) & {
  /** whose colours the slide wears, when it is not already clear from the slide itself */
  accent?: string;
};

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

const duration = (seconds: number) => {
  const min = Math.round(seconds / 60);
  return min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min` : `${min} min`;
};

const DAY = 86_400_000;

/** Timers and sujefa results that belong to a game night (a timer starts before its score is entered). */
const inNight = (session: Session, extra: Extra) => ({
  timers: extra.timers.filter((t) => t.start.getTime() >= session.start.getTime() - 4 * 3_600_000 && t.start.getTime() <= session.end.getTime() + 3_600_000),
  sujefa: extra.sujefa.filter((r) => r.time.getTime() >= session.start.getTime() - 4 * 3_600_000 && r.time.getTime() <= session.end.getTime() + 3_600_000),
});

const sujefaPodium = (sujefa: { name: string }[], names: string[], label: string): Slide | null =>
  sujefa.length >= 2 ? { kind: "podium", label, rows: names.map((name) => ({ name, wins: sujefa.filter((r) => r.name === name).length })).sort((a, b) => b.wins - a.wins) } : null;

/** Time at the table, from the timers. */
const tableFacts = (timers: Timing[], label: string, total: boolean): Slide | null => {
  if (timers.length < 2) return null;
  const longest = [...timers].sort((a, b) => b.seconds - a.seconds)[0];
  const sum = timers.reduce((acc, t) => acc + t.seconds, 0);
  const perGame: Record<string, number> = {};
  for (const t of timers) perGame[t.game] = (perGame[t.game] ?? 0) + t.seconds;
  const hog = Object.entries(perGame).sort((a, b) => b[1] - a[1])[0];
  const rows = [
    { big: duration(sum), text: total ? `mängitud kokku, ${timers.length} mängu` : `mängu ajaga, ${timers.length} mängu` },
    { big: duration(longest.seconds), text: `pikim mäng: ${longest.game}` },
  ];
  if (total && hog) rows.push({ big: duration(hog[1]), text: `kõige rohkem aega: ${hog[0]}` });
  else rows.push({ big: duration(sum / timers.length), text: "keskmine mäng" });
  return { kind: "facts", label, rows };
};

/** Nights per month, and how many ran past midnight. */
const calendarSlide = (sessions: Session[]): Slide | null => {
  if (sessions.length < 2) return null;
  const counts = Array(12).fill(0) as number[];
  let late = 0;
  for (const se of sessions) {
    counts[se.start.getMonth()]++;
    if (se.end.getDate() !== se.start.getDate() && se.end.getHours() >= 0 && se.end.getHours() < 6) late++;
  }
  const best = counts.indexOf(Math.max(...counts));
  return { kind: "months", label: "Mänguõhtud kuude kaupa", counts, best, note: late ? `${late} õhtut venis üle südaöö` : "" };
};

/** The pair whose results against each other are most even. */
const closestRivals = (plays: Play[], names: string[], minGames: number) => {
  const big = plays.filter((p) => !p.small);
  let best: { a: string; b: string; aWins: number; bWins: number } | null = null;
  let gap = Infinity;
  for (const a of names) {
    for (const b of names) {
      if (a >= b) continue;
      const aWins = big.filter((p) => p.ranks[a] < p.ranks[b]).length;
      const bWins = big.filter((p) => p.ranks[b] < p.ranks[a]).length;
      if (aWins + bWins < minGames) continue;
      const g = Math.abs(aWins - bWins);
      if (g < gap) {
        gap = g;
        best = { a, b, aWins, bWins };
      }
    }
  }
  return best && gap <= 1 ? best : null;
};

const MONTHS = ["jaanuar", "veebruar", "märts", "aprill", "mai", "juuni", "juuli", "august", "september", "oktoober", "november", "detsember"];

/** The story for one game night. */
/** `yearPlays` are all games of that year, to work out the season standing before and after. */
export const buildSessionWrap = (session: Session, names: string[], yearPlays: Play[], extra: Extra): Slide[] => {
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

  const night = inNight(session, extra);
  const table = tableFacts(night.timers, "Laua taga", false);
  if (table) slides.push(table);
  const sujefa = sujefaPodium(night.sujefa, names, "Sujefa võidud");
  if (sujefa) slides.push(sujefa);

  if (plays.length >= 2) slides.push(getTitles(plays, names, true));

  const earlier = yearPlays.filter((p) => p.time < session.start);
  const season = seasonRows(earlier, plays, names);
  if (season.some((r) => r.after !== r.before)) slides.push({ kind: "season", label: "Hooaja seis enne ja pärast", rows: season });
  // the card the group sends to its chat; it closes the story
  const counted = plays.some((p) => p.counted);
  const rows = counted
    ? pointsRows(plays, names).map((r) => ({ name: r.name, value: r.points, unit: "p" }))
    : names.map((name) => ({ name, value: wins[name] ?? 0, unit: "×" })).sort((a, b) => b.value - a.value);
  slides.push({ kind: "card", label: "Jaga õhtu kaart", title: `${day.getDate()}. ${MONTHS[day.getMonth()]}`, winners: champs, wins: best, plays: plays.length, games: unique(plays.map((p) => p.gameName)), rows });
  return slides;
};

/** The story for a whole year. */
export const buildYearWrap = (plays: Play[], sessions: Session[], names: string[], year: number, extra: Extra): Slide[] => {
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
  const rivals = closestRivals(plays, names, 6);
  if (rivals && (!nemesis || rivals.a !== nemesis.a || rivals.b !== nemesis.b) && (!nemesis || rivals.a !== nemesis.b || rivals.b !== nemesis.a)) slides.push({ kind: "nemesis", label: "Kõige tihedam rivaalitsemine", ...rivals });

  const yearTimers = extra.timers.filter((t) => t.start.getFullYear() === year);
  const table = tableFacts(yearTimers, "Laua taga aasta jooksul", true);
  if (table) slides.push(table);
  const calendar = calendarSlide(sessions);
  if (calendar) slides.push(calendar);
  const sujefa = sujefaPodium(extra.sujefa.filter((r) => r.time.getFullYear() === year), names, "Sujefa aasta jooksul");
  if (sujefa) slides.push(sujefa);

  slides.push(getTitles(plays, names, false));
  slides.push({ kind: "outro", title: `Tubli ${year}!` });
  return slides;
};


// ---------------------------------------------------------------------------
// One player's own wrap
// ---------------------------------------------------------------------------

const ordinalPlace = (values: Record<string, number>, who: string) => 1 + Object.keys(values).filter((n) => values[n] > values[who]).length;

/** Who one player finished ahead of most often, and who finished ahead of them most often (big games only). */
const versusOf = (plays: Play[], names: string[], who: string, minGames: number) => {
  const big = plays.filter((p) => !p.small);
  const rows = names
    .filter((o) => o !== who)
    .map((other) => ({
      other,
      ahead: big.filter((p) => p.ranks[who] < p.ranks[other]).length,
      behind: big.filter((p) => p.ranks[other] < p.ranks[who]).length,
      of: big.length,
    }));
  if (big.length < minGames) return null;
  const a = [...rows].sort((x, y) => y.ahead - x.ahead)[0];
  const b = [...rows].sort((x, y) => y.behind - x.behind)[0];
  return {
    ahead: a && a.ahead > 0 ? { other: a.other, n: a.ahead, of: a.of } : null,
    behind: b && b.behind > 0 ? { other: b.other, n: b.behind, of: b.of } : null,
  };
};

const myGames = (plays: Play[], who: string, minPlays: number) => {
  const byGame: Record<string, { wins: number; of: number }> = {};
  for (const p of plays) {
    byGame[p.gameName] ??= { wins: 0, of: 0 };
    byGame[p.gameName].of++;
    if (p.winners.includes(who)) byGame[p.gameName].wins++;
  }
  return Object.entries(byGame)
    .filter(([, v]) => v.wins > 0 && v.of >= minPlays)
    .map(([game, v]) => ({ game, ...v }))
    .sort((a, b) => b.wins - a.wins || b.wins / b.of - a.wins / a.of)
    .slice(0, 5);
};

const myTitle = (plays: Play[], names: string[], night: boolean, who: string): Slide | null => {
  const row = getTitles(plays, names, night).rows.find((r) => r.name === who);
  return row ? { kind: "titles", label: night ? "Sinu tiitel" : "Sinu aasta tiitel", rows: [row], accent: who } : null;
};

/** The story of one game night, for one player. */
export const buildPlayerSessionWrap = (session: Session, names: string[], yearPlays: Play[], who: string, extra: Extra): Slide[] => {
  const { plays } = session;
  if (plays.length === 0) return [];
  const slides: Slide[] = [];
  const day = new Date(session.start.getTime() - 6 * 3_600_000);
  const myWins = plays.filter((p) => p.winners.includes(who)).length;
  slides.push({ kind: "intro", label: "Mänguõhtu kokkuvõte", title: `${day.getDate()}. ${MONTHS[day.getMonth()]}`, plays: plays.length, games: unique(plays.map((p) => p.gameName)), who, accent: who });

  const counted = plays.filter((p) => p.counted);
  const points = Object.fromEntries(names.map((n) => [n, counted.reduce((sum, p) => sum + (p.scores[n] ?? 0), 0)]));
  slides.push({
    kind: "me",
    label: "Sinu õhtu",
    name: who,
    big: myWins,
    unit: myWins === 1 ? "võit" : "võitu",
    sub: counted.length ? `${ordinalPlace(points, who)}. koht · +${points[who]} punkti` : `${plays.length}-st mängust`,
  });

  if (counted.length >= 3) {
    const totals = Object.fromEntries(names.map((n) => [n, 0]));
    const frames = counted.map((p) => {
      for (const n of names) totals[n] += p.scores[n] ?? 0;
      return { game: p.gameName, rank: ordinalPlace(totals, who) };
    });
    slides.push({ kind: "rankpath", label: "Sinu koht mäng mängu haaval", name: who, frames });
  }

  const wonRows = myGames(plays, who, 1);
  if (wonRows.length) slides.push({ kind: "mygames", label: "Sinu võidud", name: who, rows: wonRows });

  const streak = longestStreak(plays);
  if (streak.length >= 2 && streak.name === who) slides.push({ kind: "streak", label: "Sinu võiduseeria", name: who, length: streak.length, gameNames: streak.gameNames, accent: who });

  const vs = versusOf(plays, names, who, 2);
  if (vs && (vs.ahead || vs.behind)) slides.push({ kind: "versus", label: "Sinu duellid", name: who, ...vs });

  const mySujefa = inNight(session, extra).sujefa.filter((r) => r.name === who).length;
  if (mySujefa > 0) slides.push({ kind: "me", label: "Sujefa", name: who, big: mySujefa, unit: mySujefa === 1 ? "sujefa võit" : "sujefa võitu", sub: "see õhtu" });

  const title = myTitle(plays, names, true, who);
  if (title && plays.length >= 2) slides.push(title);

  const earlier = yearPlays.filter((p) => p.time < session.start);
  const season = seasonRows(earlier, plays, names);
  const mine = season.find((r) => r.name === who);
  if (mine && mine.after !== mine.before) {
    const moved = mine.rankBefore - mine.rankAfter;
    slides.push({
      kind: "me",
      label: "Hooaja seis",
      name: who,
      big: `${mine.before} → ${mine.after}`,
      unit: "punkti",
      sub: moved > 0 ? `tõusid ${moved} kohta · nüüd ${mine.rankAfter}.` : moved < 0 ? `langesid ${-moved} kohta · nüüd ${mine.rankAfter}.` : `${mine.rankAfter}. koht jäi samaks`,
    });
  }
  slides.push({ kind: "outro", title: "Järgmise korrani!", accent: who });
  return slides;
};

/** The story of the whole year, for one player. */
export const buildPlayerYearWrap = (plays: Play[], sessions: Session[], names: string[], year: number, who: string, extra: Extra): Slide[] => {
  if (plays.length === 0) return [];
  const slides: Slide[] = [];
  slides.push({ kind: "intro", label: "Aasta kokkuvõte", title: String(year), plays: plays.length, games: unique(plays.map((p) => p.gameName)), nights: sessions.length, who, accent: who });

  const wins = Object.fromEntries(names.map((n) => [n, plays.filter((p) => p.winners.includes(n)).length]));
  const rate = Math.round((wins[who] / plays.length) * 100);
  slides.push({ kind: "me", label: "Sinu aasta", name: who, big: wins[who], unit: wins[who] === 1 ? "võit" : "võitu", sub: `${ordinalPlace(wins, who)}. koht · ${rate}% mängudest` });

  const counted = plays.filter((p) => p.counted);
  if (counted.length) {
    const points = Object.fromEntries(names.map((n) => [n, counted.reduce((sum, p) => sum + (p.scores[n] ?? 0), 0)]));
    slides.push({ kind: "me", label: "Punkte aasta jooksul", name: who, big: points[who], unit: "punkti", sub: `${ordinalPlace(points, who)}. koht punktiarvestuses` });
  }

  const rows = myGames(plays, who, 2);
  if (rows.length) slides.push({ kind: "mygames", label: "Sinu mängud", name: who, rows });

  const streak = longestStreak(plays);
  if (streak.length >= 2 && streak.name === who) slides.push({ kind: "streak", label: "Sinu pikim võiduseeria", name: who, length: streak.length, gameNames: streak.gameNames, accent: who });

  const vs = versusOf(plays, names, who, 4);
  if (vs && (vs.ahead || vs.behind)) slides.push({ kind: "versus", label: "Sinu duellid", name: who, ...vs });

  const big = plays.filter((p) => !p.small);
  const facts: { big: string; text: string }[] = [];
  if (big.length >= 5) facts.push({ big: (big.reduce((sum, p) => sum + p.ranks[who], 0) / big.length).toFixed(1).replace(".", ","), text: "keskmine koht suurtes mängudes" });
  const myWins = plays.filter((p) => p.winners.includes(who));
  if (myWins.length >= 3) {
    const byGame = count(myWins, (p) => [p.gameName]);
    const { best, names: top1 } = top(byGame);
    facts.push({ big: `${Math.round((best / myWins.length) * 100)}%`, text: `võitudest tuli mängust ${top1[0]}` });
  }
  const winMonths = Array(12).fill(0) as number[];
  for (const p of myWins) winMonths[p.time.getMonth()]++;
  if (myWins.length >= 3) facts.push({ big: MONTHS[winMonths.indexOf(Math.max(...winMonths))], text: "sinu parim kuu" });
  const mySujefa = extra.sujefa.filter((r) => r.name === who && r.time.getFullYear() === year).length;
  if (mySujefa > 0 && facts.length < 4) facts.push({ big: String(mySujefa), text: mySujefa === 1 ? "sujefa võit" : "sujefa võitu" });
  if (facts.length >= 2) slides.push({ kind: "facts", label: "Sinu aasta numbritena", rows: facts, accent: who });

  const title = myTitle(plays, names, false, who);
  if (title) slides.push(title);
  slides.push({ kind: "outro", title: `Tubli ${year}!`, accent: who });
  return slides;
};
