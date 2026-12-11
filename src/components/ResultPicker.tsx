import { useState, type ReactNode } from "react";
import { Trophy, X } from "@/lib/icons";
import { useGames } from "@/contexts/GamesContext";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { cn } from "@/lib/utils";

export type Scores = Record<string, number>;

/** The points for each place, best first: 4-3-2-1 for four players, 3-2-1 for three. */
const placesFor = (count: number) => Array.from({ length: count }, (_, i) => count - i);

const namesOf = (game: Game) => game.players.map((p) => p.name);

/**
 * A guest takes a place on the table, but only the group's own players earn points from it.
 * The picker hands over places among everyone present; this turns them into the points that are saved:
 * the regulars ranked among themselves, and the guest with what that place would have been worth.
 */
export const settleGuests = (game: Game, scores: Scores): Scores => {
  const regulars = namesOf(game);
  const guests = Object.keys(scores).filter((n) => !regulars.includes(n));
  if (!guests.length || game.isSmallGame) return scores;
  const count = regulars.length;
  const above = (value: number) => regulars.filter((n) => scores[n] > value).length;
  const settled: Scores = {};
  for (const n of regulars) settled[n] = count - above(scores[n]);
  for (const g of guests) settled[g] = Math.max(1, count - above(scores[g]));
  return settled;
};

/** Every player has a score and somebody scored: only then is a result worth saving. */
export const resultReady = (game: Game, scores: Scores) =>
  namesOf(game).every((n) => scores[n] !== undefined) && namesOf(game).some((n) => scores[n] > 0);

/** Whether tapping can express these scores; ties and odd values need the number buttons. */
const tappable = (game: Game, scores: Scores, names: string[]) => {
  const values = names.map((n) => scores[n]).filter((v) => v !== undefined);
  if (!values.length) return true;
  if (game.isSmallGame) return values.length === names.length && values.filter((v) => v === 1).length === 1;
  return values.every((v) => placesFor(names.length).includes(v)) && new Set(values).size === values.length;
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
  const free = placesFor(names.length).find((v) => !Object.values(next).includes(v));
  if (free === undefined) return next;
  next[name] = free;
  const open = names.filter((n) => next[n] === undefined);
  if (open.length === 1) next[open[0]] = 1;
  return next;
};

/** What the person is asked to do next. */
const resultPrompt = (game: Game, scores: Scores, count: number) => {
  if (game.isSmallGame) return "Kes võitis?";
  const free = placesFor(count).findIndex((v) => !Object.values(scores).includes(v));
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
  /** offers to seat a visitor at the table; only for a new result */
  allowGuests?: boolean;
}

/** Entering one result: tap the winner, or tap everyone in finishing order. */
const ResultPicker = ({ game, scores, onChange, ink, heading, allowGuests }: Props) => {
  const regulars = namesOf(game);
  // visitors at the table for this result: already in the scores, or added here
  const [guests, setGuests] = useState<string[]>(() => Object.keys(scores).filter((n) => !regulars.includes(n)));
  const names = [...regulars, ...guests];
  const [manual, setManual] = useState(() => !tappable(game, scores, names));
  const ranked = !game.isSmallGame && names.length >= 2;
  const count = names.length;

  const toggle = () => {
    if (manual && !tappable(game, scores, names)) onChange({});
    setManual(!manual);
  };

  const seat = (name: string) => {
    setGuests((prev) => [...prev, name]);
    // places already given were for a smaller table
    onChange({});
  };
  const unseat = (name: string) => {
    setGuests((prev) => prev.filter((g) => g !== name));
    onChange({});
  };
  const slotColor = (name: string) => (getPlayerSlot(name) ? `hsl(var(--p-${getPlayerSlot(name)}-main))` : "hsl(var(--foreground))");

  return (
    <div>
      {heading(manual ? "Määra punktid" : resultPrompt(game, scores, count))}
      {manual || (!ranked && !game.isSmallGame) ? (
        <div className="space-y-3 rounded-[28px] bg-card/90 p-4 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl">
          {names.map((name) => (
            <div key={name} role="group" aria-label={getDisplayName(name)} className="flex items-center gap-3">
              <span className={cn("w-20 shrink-0 truncate font-heading text-body font-bold", getPlayerTextColor(name))}>
                {getDisplayName(name)}
              </span>
              <div className="flex flex-1 gap-2">
                {(game.isSmallGame ? [0, 1] : placesFor(count).reverse()).map((value) => {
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
                      style={selected ? { background: slotColor(name) } : undefined}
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
                aria-label={placed ? `${getDisplayName(name)}, ${count + 1 - value}. koht` : getDisplayName(name)}
                onClick={() => onChange(tapPlace(names, scores, name))}
                className={cn(
                  "flex h-[min(80px,10.5dvh)] w-full items-center rounded-[26px] bg-card/80 px-5 text-left tap-row",
                  getPlayerTextColor(name),
                )}
                style={placed ? getPlayerGradientStyle(name) : undefined}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-heading text-heading font-bold">{getDisplayName(name)}</span>
                  {placed && <span className="block text-caption font-bold leading-tight opacity-70">{count + 1 - value}. koht</span>}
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

      {allowGuests && <GuestSeats guests={guests} regulars={regulars} onAdd={seat} onRemove={unseat} ink={ink} />}

      {(ranked || game.isSmallGame) && (
        <button type="button" onClick={toggle} className="mx-auto mt-1 flex h-10 items-center px-4 text-body-sm font-semibold opacity-75" style={{ color: ink }}>
          {manual ? "Vali puudutades" : "Viik või muuda punkte"}
        </button>
      )}
    </div>
  );
};

/** "Külaline": a visitor joins this one game. Last visitors come back as one tap. */
const GuestSeats = ({ guests, regulars, onAdd, onRemove, ink }: { guests: string[]; regulars: string[]; onAdd: (name: string) => void; onRemove: (name: string) => void; ink: string }) => {
  const { guestNames } = useGames();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const taken = (n: string) => [...regulars, ...guests].some((x) => x.toLowerCase() === n.toLowerCase());
  const add = (value: string) => {
    const clean = value.trim().slice(0, 20);
    if (!clean || taken(clean)) return;
    onAdd(clean);
    setName("");
    setAdding(false);
  };
  const chip = "flex h-10 items-center gap-1.5 rounded-full bg-foreground/[0.07] px-4 text-body-sm font-semibold tap-nav";
  const suggestions = guestNames.filter((n) => !taken(n)).slice(0, 4);

  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-2" style={{ color: ink }}>
      {guests.map((g) => (
        <button key={g} type="button" onClick={() => onRemove(g)} aria-label={`Eemalda külaline ${g}`} className={chip}>
          {g} <span className="opacity-60">külaline</span> <X aria-hidden className="h-3.5 w-3.5" />
        </button>
      ))}
      {adding ? (
        // not a <form>: this sits inside the sheet's own form, and forms cannot nest
        <div className="flex w-full items-center gap-2">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(name);
              }
            }}
            maxLength={20}
            placeholder="Külalise nimi"
            aria-label="Külalise nimi"
            className="h-11 min-w-0 flex-1 rounded-full bg-card/90 px-4 text-body [font-size:16px] text-foreground outline-none"
          />
          <button type="button" onClick={() => add(name)} disabled={!name.trim() || taken(name.trim())} className="h-11 rounded-full bg-foreground px-5 text-body-sm font-semibold text-background disabled:opacity-40">
            Lisa
          </button>
        </div>
      ) : (
        <>
          {suggestions.map((g) => (
            <button key={g} type="button" onClick={() => add(g)} className={chip}>
              <span aria-hidden>+</span> {g}
            </button>
          ))}
          <button type="button" onClick={() => setAdding(true)} className={chip}>
            <span aria-hidden>+</span> Külaline
          </button>
        </>
      )}
    </div>
  );
};

export default ResultPicker;
