import { useState, type ReactNode } from "react";
import { Trophy } from "@/lib/icons";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { cn } from "@/lib/utils";

export type Scores = Record<string, number>;

const PLACES = [4, 3, 2, 1];

const namesOf = (game: Game) => game.players.map((p) => p.name);

/** Every player has a score and somebody scored: only then is a result worth saving. */
export const resultReady = (game: Game, scores: Scores) =>
  namesOf(game).every((n) => scores[n] !== undefined) && namesOf(game).some((n) => scores[n] > 0);

/** Whether tapping can express these scores; ties and odd values need the number buttons. */
const tappable = (game: Game, scores: Scores) => {
  const values = namesOf(game).map((n) => scores[n]).filter((v) => v !== undefined);
  if (!values.length) return true;
  if (game.isSmallGame) return values.length === game.players.length && values.filter((v) => v === 1).length === 1;
  return values.every((v) => PLACES.includes(v)) && new Set(values).size === values.length;
};

/** Gives the tapped player the best place still free, or takes their place back. */
const tapPlace = (names: string[], scores: Scores, name: string): Scores => {
  const next = { ...scores };
  if (next[name] !== undefined) {
    // the last place was filled in by itself, so it goes too
    const full = names.every((n) => next[n] !== undefined);
    delete next[name];
    if (full) for (const n of names) if (next[n] === 1) delete next[n];
    return next;
  }
  const free = PLACES.find((v) => !Object.values(next).includes(v));
  if (free === undefined) return next;
  next[name] = free;
  const open = names.filter((n) => next[n] === undefined);
  if (open.length === 1) next[open[0]] = 1;
  return next;
};

/** What the person is asked to do next. */
const resultPrompt = (game: Game, scores: Scores) => {
  if (game.isSmallGame) return "Kes võitis?";
  const free = PLACES.findIndex((v) => !Object.values(scores).includes(v));
  if (free === 0) return "Kes võitis?";
  return free < 0 ? "Järjekord on paigas" : `Kes sai ${free + 1}. koha?`;
};

interface Props {
  game: Game;
  scores: Scores;
  onChange: (scores: Scores) => void;
  /** colour of the small text under the choices */
  ink: string;
  /** draws the question above the choices */
  heading: (text: string) => ReactNode;
}

/** Entering one result: tap the winner, or tap everyone in finishing order. */
const ResultPicker = ({ game, scores, onChange, ink, heading }: Props) => {
  const [manual, setManual] = useState(() => !tappable(game, scores));
  const names = namesOf(game);
  const ranked = !game.isSmallGame && names.length === 4;

  const toggle = () => {
    if (manual && !tappable(game, scores)) onChange({});
    setManual(!manual);
  };

  return (
    <div>
      {heading(manual ? "Määra punktid" : resultPrompt(game, scores))}
      {manual || (!ranked && !game.isSmallGame) ? (
        <div className="space-y-3 rounded-[28px] bg-card/90 p-4 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl">
          {names.map((name) => (
            <div key={name} role="group" aria-label={getDisplayName(name)} className="flex items-center gap-3">
              <span className={cn("w-20 shrink-0 truncate font-heading text-body font-bold", getPlayerTextColor(name))}>
                {getDisplayName(name)}
              </span>
              <div className="flex flex-1 gap-2">
                {(game.isSmallGame ? [0, 1] : [1, 2, 3, 4]).map((value) => {
                  const selected = scores[name] === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      data-pick={selected ? name : undefined}
                      aria-pressed={selected}
                      onClick={() => {
                        const next = { ...scores };
                        if (selected) delete next[name];
                        else next[name] = value;
                        onChange(next);
                      }}
                      className={cn(
                        "h-12 flex-1 rounded-full font-score font-bold tracking-tight text-title tabular-nums tap-nav",
                        selected ? "text-white shadow-md" : "bg-foreground/[0.07] text-foreground",
                        !selected && scores[name] !== undefined && "text-muted-foreground",
                      )}
                      style={selected ? { background: `hsl(var(--p-${getPlayerSlot(name)}-main))` } : undefined}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : game.isSmallGame ? (
        <div className="grid grid-cols-2 gap-2.5">
          {names.map((name) => {
            const won = scores[name] === 1;
            return (
              <button
                key={name}
                type="button"
                data-pick={won ? name : undefined}
                aria-pressed={won}
                onClick={() => onChange(won ? {} : Object.fromEntries(names.map((n) => [n, n === name ? 1 : 0])))}
                className={cn(
                  "flex h-[min(128px,17dvh)] flex-col items-center justify-center gap-1 rounded-[28px] bg-card/80 tap-button",
                  getPlayerTextColor(name),
                  won && "ring-[3px] ring-current",
                )}
                style={won ? getPlayerGradientStyle(name) : undefined}
              >
                {won && <Trophy aria-hidden className="h-7 w-7" />}
                <span className="max-w-full truncate px-3 font-heading text-heading font-bold">{getDisplayName(name)}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {names.map((name) => {
            const value = scores[name];
            const placed = value !== undefined;
            return (
              <button
                key={name}
                type="button"
                data-pick={placed ? name : undefined}
                aria-pressed={placed}
                aria-label={placed ? `${getDisplayName(name)}, ${5 - value}. koht` : getDisplayName(name)}
                onClick={() => onChange(tapPlace(names, scores, name))}
                className={cn(
                  "flex h-[min(80px,10.5dvh)] w-full items-center rounded-[26px] bg-card/80 px-5 text-left tap-row",
                  getPlayerTextColor(name),
                )}
                style={placed ? getPlayerGradientStyle(name) : undefined}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-heading text-heading font-bold">{getDisplayName(name)}</span>
                  {placed && <span className="block text-caption font-bold leading-tight opacity-70">{5 - value}. koht</span>}
                </span>
                {placed ? (
                  <span className="font-score font-bold tracking-tight text-[27px] leading-none tabular-nums">+{value}</span>
                ) : (
                  <span aria-hidden className="h-8 w-8 rounded-full border-[2.5px] border-dashed border-foreground/20" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {(ranked || game.isSmallGame) && (
        <button type="button" onClick={toggle} className="mx-auto mt-1 flex h-10 items-center px-4 text-body-sm font-semibold opacity-75" style={{ color: ink }}>
          {manual ? "Vali puudutades" : "Viik või muuda punkte"}
        </button>
      )}
    </div>
  );
};

export default ResultPicker;
