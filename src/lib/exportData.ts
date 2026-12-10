import type { Game } from "@/data/gamesData";
import { sessionDayOf } from "@/lib/sessionDate";

export interface ExportSource {
  games: Game[];
  sujefaResults: { player_name: string; created_at: string }[];
  playDays: string[];
}

/** One line per player per round: the shape a spreadsheet wants. */
export function buildCsv({ games }: ExportSource): string {
  const cell = (v: string | number) => {
    let s = String(v);
    // a sheet would run a cell that starts like a formula
    if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows: (string | number)[][] = [["mäng", "voor", "kuupäev", "õhtu", "mängija", "punktid", "arvestatakse_üldseisus"]];
  for (const game of games) {
    for (const player of game.players) {
      player.scores.forEach((score, i) => {
        const when = player.scoreDates?.[i] ?? "";
        rows.push([
          game.name,
          (player.originalRoundIndices?.[i] ?? i) + 1,
          when,
          when ? sessionDayOf(when) : "",
          player.name,
          score,
          game.countedInTotal ? "jah" : "ei",
        ]);
      });
    }
  }
  // BOM so Excel reads the Estonian letters as UTF-8
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Everything the app knows, readable and restorable by hand. */
export function buildJson({ games, sujefaResults, playDays }: ExportSource): string {
  return JSON.stringify(
    {
      app: "lauakad",
      version: 1,
      exportedAt: new Date().toISOString(),
      playDays,
      sujefaResults,
      games: games.map((g) => ({
        name: g.name,
        countedInTotal: g.countedInTotal,
        isSmallGame: g.isSmallGame ?? false,
        players: g.players.map((p) => ({
          name: p.name,
          rounds: p.scores.map((score, i) => ({
            round: (p.originalRoundIndices?.[i] ?? i) + 1,
            score,
            at: p.scoreDates?.[i] || null,
          })),
        })),
      })),
    },
    null,
    2,
  );
}

/** Hands the file to the phone's share sheet when there is one (Save to Files), otherwise downloads it. */
export async function saveFile(name: string, text: string, type: string) {
  const file = new File([text], name, { type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: name });
      return;
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
