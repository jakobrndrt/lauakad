import type { Game } from "@/data/gamesData";
import { formatEstonianDate } from "@/lib/estonianDate";

// Rounds dated up to this day were bulk-loaded, so their real date is unknown.
const BULK_LOAD_END = new Date(2025, 9, 13);

export function getGameStats(game: Game) {
  const rounds = game.players[0]?.scores.length ?? 0;
  const times = game.players
    .flatMap((p) => p.scoreDates ?? [])
    .map((d) => new Date(d).getTime())
    .filter((t) => !Number.isNaN(t));
  const last = times.length ? new Date(Math.max(...times)) : null;

  let lastLabel = "Pole veel";
  let agoLabel = "";
  if (last && last < BULK_LOAD_END) {
    lastLabel = "Ammu";
    agoLabel = "enne okt 2025";
  } else if (last) {
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((startOfDay(new Date()) - startOfDay(last)) / 86_400_000);
    lastLabel = formatEstonianDate(last).replace(/ \d{4}$/, "");
    agoLabel = days <= 0 ? "täna" : days === 1 ? "eile" : `${days} päeva tagasi`;
  }

  const points = game.players.map((p) => ({ name: p.name, total: p.total })).sort((a, b) => b.total - a.total);
  return { rounds, lastLabel, agoLabel, points };
}
