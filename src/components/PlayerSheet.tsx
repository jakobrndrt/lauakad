import { useState } from "react";
import { MoreHorizontal, Palette, X } from "@/lib/icons";
import { AnimatePresence } from "motion/react";
import { useNavigate } from "react-router-dom";
import ColorPicker from "@/components/ColorPicker";
import { useGroup } from "@/contexts/GroupContext";
import WrapStory from "@/components/LazyWrapStory";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { useSheetFlight } from "@/hooks/useSheetFlight";
import { useWrapData } from "@/hooks/useWrapData";
import { getGameIcon } from "@/lib/gameIcons";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { getSeason } from "@/lib/season";
import { cn } from "@/lib/utils";

interface Props {
  /** kept while the sheet closes, so the content does not vanish */
  player: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  games: Game[];
  standings: { name: string; score: number }[];
  sujefaStandings: { name: string; wins: number }[];
  season: number | null;
}

/** A player's season: where they stand and how they do in each game that counts. */
const PlayerSheet = ({ player, open, onOpenChange, games, standings, sujefaStandings, season }: Props) => {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const { canEdit } = useGroup();
  const [wrap, setWrap] = useState<"night" | "year" | null>(null);
  const wraps = useWrapData(games, player);
  const sheet = useSheetFlight(open, `[data-player="${CSS.escape(player)}"]`);
  const names = standings.map((s) => s.name);
  const total = standings.find((s) => s.name === player)?.score ?? 0;
  const rank = 1 + standings.filter((s) => s.score > total).length;
  const others = standings.filter((s) => s.name !== player).map((s) => s.score);
  const margin = total - Math.max(0, ...others);
  const wins = sujefaStandings.find((s) => s.name === player)?.wins ?? 0;
  const lastEvening = getSeason(games, season, names).evenings.at(-1);

  const rows = games
    .filter((game) => game.countedInTotal)
    .flatMap((game) => {
      const inSeason = (date?: string) => season === null || (!!date && new Date(date).getFullYear() === season);
      const totals = game.players.map((p) => {
        const rounds = p.scores.filter((_, i) => inSeason(p.scoreDates?.[i]));
        return { name: p.name, rounds: rounds.length, total: rounds.reduce((a, b) => a + b, 0) };
      });
      const mine = totals.find((t) => t.name === player);
      if (!mine || mine.rounds === 0) return [];
      const best = Math.max(...totals.map((t) => t.total));
      const diff = mine.total - Math.max(0, ...totals.filter((t) => t.name !== player).map((t) => t.total));
      return [{ game, score: mine.total, share: best > 0 ? mine.total / best : 0, diff }];
    })
    .sort((a, b) => b.score - a.score);

  const slot = getPlayerSlot(player);
  const color = `hsl(var(--p-${slot}-main))`;
  // The header fades into the player's pale tint, which then melts into the page below.
  const paper = `hsl(var(--p-${slot}-bg))`;
  const tint = (percent: number) => `color-mix(in srgb, ${paper} ${percent}%, hsl(var(--background)))`;
  const headerBackground = `linear-gradient(to bottom, transparent 55%, ${paper} 100%), ${getPlayerGradientStyle(player).background}`;
  const stats = [
    { value: rows.filter((r) => r.diff > 0).length, label: "mängu liider" },
    { value: wins, label: "sujefat" },
    ...(lastEvening ? [{ value: `+${lastEvening.points[player] ?? 0}`, label: "viimane õhtu" }] : []),
  ];

  return (
    <>
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        ref={sheet}
        className="inset-x-0 bottom-0 max-h-[96dvh] rounded-b-none rounded-t-[32px]"
        style={{ background: "hsl(var(--background))" }}
        aria-describedby={undefined}
      >
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Sulge"
          className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md tap-nav"
        >
          <X className="h-5 w-5" />
        </button>

        {canEdit && <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Mängija seaded"
            className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md tap-nav"
          >
            <MoreHorizontal className="h-5 w-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[10001] w-56 rounded-2xl p-1.5">
            <DropdownMenuItem className="rounded-xl py-3 pl-9 text-body" onSelect={() => setEditing(true)}>
              <Palette className="absolute left-3 h-4 w-4" />
              Nimi ja värv
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>}

        <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain">
          <header className={cn("relative isolate px-5 pb-6 pt-12 text-center", getPlayerTextColor(player))} style={{ background: headerBackground }}>
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" style={grainStyle} />
            <p data-flight-target="score" className="font-score font-bold tracking-tight text-[84px] leading-none tabular-nums">{total}</p>
            <DrawerTitle data-flight-target="title" className="mt-1 text-title-xl font-bold leading-snug">{getDisplayName(player)}</DrawerTitle>
            <p className="mt-1 text-body-sm">
              {rank}. koht · {margin > 0 ? `${margin} p ees` : margin === 0 ? "viigis" : `${-margin} p liidrist maas`}
            </p>
            <div className="mt-4 flex justify-center gap-8">
              {stats.map(({ value, label }) => (
                <div key={label}>
                  <p className="font-score font-bold tracking-tight text-[20px] tabular-nums">{value}</p>
                  <p className="text-caption font-semibold">{label}</p>
                </div>
              ))}
            </div>
          </header>

          <div
            className="px-4 pb-8 pt-1"
            style={{ background: `linear-gradient(to bottom, ${paper}, ${tint(55)} 36px, ${tint(18)} 90px, hsl(var(--background)) 160px)` }}
          >
            {wraps && wraps.night.length > 0 && (
              <div className="mb-3 flex gap-2">
                {[
                  { id: "night" as const, label: "Viimane õhtu" },
                  { id: "year" as const, label: `Aasta ${wraps.year}` },
                ].map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setWrap(id)}
                    className="flex h-[52px] flex-1 items-center justify-center rounded-full bg-card/90 text-body font-semibold shadow-[0_8px_24px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl tap-button"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {rows.length > 0 && (
              <div className="rounded-[28px] bg-card/90 px-4 py-2 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl">
                {rows.map(({ game, score, share, diff }) => {
                  const icon = getGameIcon(game.name, game.iconUrl);
                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => {
                        onOpenChange(false);
                        navigate(`/games?game=${encodeURIComponent(game.name)}`);
                      }}
                      className="flex w-full items-center gap-3 py-2 text-left tap-row"
                    >
                      {icon ? <img src={icon} alt="" className="h-8 w-8 shrink-0 object-contain" /> : <span className="h-8 w-8 shrink-0" />}
                      <span className="min-w-0 flex-1">
                        <span className="flex justify-between gap-2 text-body-sm font-semibold">
                          <span className="truncate">
                            {game.name}
                            {game.isSmallGame && <span className="ml-1 text-muted-foreground">*</span>}
                          </span>
                          <span className={cn("shrink-0 text-caption", diff > 0 ? getPlayerTextColor(player) : "text-muted-foreground")}>
                            {diff > 0 ? `juhib +${diff}` : diff === 0 ? "viigis" : diff}
                          </span>
                        </span>
                        <span className="mt-1.5 block h-2 rounded-full bg-foreground/[0.06]">
                          <span className="block h-2 rounded-full" style={{ width: `${share * 100}%`, background: color }} />
                        </span>
                      </span>
                      <span className={cn("w-8 shrink-0 text-right font-score font-bold tracking-tight text-[20px] tabular-nums", getPlayerTextColor(player))}>{score}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DrawerContent>
    </Drawer>

    <Drawer open={editing} onOpenChange={setEditing}>
      <DrawerContent aria-describedby={undefined}>
        <div className="flex items-center gap-3 p-4 pb-3">
          <DrawerTitle className="flex-1 font-heading text-heading">Nimi ja värv</DrawerTitle>
          <button
            type="button"
            aria-label="Valmis"
            onClick={() => setEditing(false)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground/[0.07] tap-nav"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-4 pb-6">
          <ColorPicker key={player} playerName={player} />
        </div>
      </DrawerContent>
    </Drawer>

    <AnimatePresence>
      {wrap && wraps && (
        <WrapStory
          key={wrap}
          slides={wrap === "night" ? wraps.night : wraps.yearSlides}
          names={names}
          fileName={`Lauakad ${getDisplayName(player)} ${wrap === "night" ? "mänguõhtu" : wraps.year}`}
          onClose={() => setWrap(null)}
        />
      )}
    </AnimatePresence>
    </>
  );
};

export default PlayerSheet;
