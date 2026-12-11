import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import AuthShell, { fieldClass } from "@/components/AuthShell";
import ResultPicker, { resultReady, settleGuests, type Scores } from "@/components/ResultPicker";
import { useGames } from "@/contexts/GamesContext";
import { players } from "@/data/gamesData";
import type { Game } from "@/data/gamesData";
import { SHOP_GAMES } from "@/data/shopGames";
import { ART_FRONT, artFrame } from "@/lib/gameIcons";
import { fireWinConfetti } from "@/lib/confetti";

const SUGGESTED = ["CATAN", "Carcassonne", "Tiivulised", "Saboteur", "Hues and Cues", "The Mind"]
  .map((name) => SHOP_GAMES.find((g) => g.name === name))
  .filter((g): g is NonNullable<typeof g> => !!g);

const Dots = () => (
  <div aria-label="Samm 3 kolmest" className="flex justify-center gap-2">
    {[1, 2, 3].map((n) => (
      <span key={n} className={`h-2 rounded-full ${n === 3 ? "w-6 bg-foreground" : "w-2 bg-foreground/20"}`} />
    ))}
  </div>
);

/** First run, step three: pick the game you just played and tap who finished where. Skippable. */
const FirstGame = ({ onDone }: { onDone: () => void }) => {
  const { addGame, addScoresToGame } = useGames();
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const [scores, setScores] = useState<Scores>({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  const game: Game = {
    id: "first-game",
    name: chosen ?? "",
    countedInTotal: true,
    isSmallGame: false,
    players: players.map((p) => ({ name: p, scores: [], total: 0 })),
  };

  const pick = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) setChosen(name.trim());
  };

  const save = async () => {
    setSaving(true);
    setProblem("");
    const created = await addGame(game.name, true, false);
    if (!created) {
      setSaving(false);
      return setProblem("Ei saanud mängu salvestada. Proovi uuesti.");
    }
    const final = settleGuests(game, scores);
    await addScoresToGame(created.id, final, { justCreated: true });
    const own = Object.entries(final).filter(([n]) => players.includes(n));
    const best = Math.max(...own.map(([, v]) => v));
    const winner = own.find(([, v]) => v === best)?.[0];
    if (winner) fireWinConfetti(winner);
    onDone();
  };

  const skip = (
    <button type="button" onClick={onDone} className="mx-auto flex h-11 items-center px-4 text-body-sm font-semibold text-muted-foreground">
      Hiljem
    </button>
  );

  if (!chosen)
    return (
      <AuthShell title="Esimene mäng" subtitle="Mida te viimati mängisite?">
        <div className="space-y-4">
          <Dots />
          <div className="grid grid-cols-3 gap-2">
            {SUGGESTED.map((g) => (
              <button key={g.name} type="button" onClick={() => setChosen(g.name)} className="flex flex-col items-center gap-1 rounded-[22px] bg-card/80 p-2 pb-3 tap-row">
                <img src={artFrame(g.art, ART_FRONT)} alt="" draggable={false} className="h-16 w-16 object-contain drop-shadow-[0_8px_8px_rgba(0,0,0,0.25)]" />
                <span className="w-full truncate text-center text-caption font-semibold">{g.name}</span>
              </button>
            ))}
          </div>
          <form onSubmit={pick} className="flex gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Mängu nimi" placeholder="Või kirjuta mängu nimi" className={fieldClass} />
            <Button disabled={!name.trim()} className="shrink-0">
              Edasi
            </Button>
          </form>
          {skip}
        </div>
      </AuthShell>
    );

  return (
    <AuthShell title={chosen} subtitle="Kes mitmendaks tuli?">
      <div className="space-y-3">
        <Dots />
        <ResultPicker
          game={game}
          scores={scores}
          onChange={setScores}
          ink="hsl(var(--foreground))"
          allowGuests
          heading={(text) => <p className="mb-3 text-center text-body font-bold">{text}</p>}
        />
        {problem && (
          <p role="alert" className="text-center text-body-sm font-bold text-destructive">
            {problem}
          </p>
        )}
        <Button size="lg" className="w-full" disabled={saving || !resultReady(game, scores)} onClick={save}>
          {saving ? "Salvestan…" : "Salvesta tulemus"}
        </Button>
        <button type="button" onClick={() => setChosen(null)} className="mx-auto flex h-11 items-center px-4 text-body-sm font-semibold text-muted-foreground">
          Vali teine mäng
        </button>
      </div>
    </AuthShell>
  );
};

export default FirstGame;
