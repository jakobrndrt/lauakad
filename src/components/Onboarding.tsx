import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import AuthShell, { fieldClass } from "@/components/AuthShell";
import { Plus, X } from "@/lib/icons";
import { supabase } from "@/integrations/supabase/client";
import { setAnalyticsGroup, track } from "@/lib/analytics";
import { createGroup, groupError, type Group } from "@/lib/group";

const MAX_PLAYERS = 4;
const MIN_PLAYERS = 2;

interface Props {
  /** null until the group has been made */
  group: Group | null;
  onGroup: (group: Group) => void;
  /** the players are saved; the app takes over */
  onPlayers: () => void;
  signOut: () => void;
}

const Dots = ({ at }: { at: 1 | 2 | 3 }) => (
  <div aria-label={`Samm ${at} kolmest`} className="flex justify-center gap-2">
    {[1, 2, 3].map((n) => (
      <span key={n} className={`h-2 rounded-full transition-all ${n === at ? "w-6 bg-foreground" : "w-2 bg-foreground/20"}`} />
    ))}
  </div>
);

/** First run, steps one and two: the group's name and who plays. The third step, a first result, is FirstGame. */
const Onboarding = ({ group, onGroup, onPlayers, signOut }: Props) => {
  const [groupName, setGroupName] = useState("");
  const [names, setNames] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const submitName = async (e: FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return setProblem("Anna grupile nimi.");
    setBusy(true);
    setProblem("");
    try {
      const created = await createGroup(groupName);
      setAnalyticsGroup(created.id);
      track("group_created");
      onGroup(created);
    } catch (error) {
      console.error("Creating the group failed:", error);
      setProblem(groupError(error));
    } finally {
      setBusy(false);
    }
  };

  const filled = names.map((n) => n.trim()).filter(Boolean);
  const duplicate = new Set(filled.map((n) => n.toLowerCase())).size !== filled.length;

  const submitPlayers = async (e: FormEvent) => {
    e.preventDefault();
    if (filled.length < MIN_PLAYERS) return setProblem("Vähemalt kaks mängijat, et oleks keda võita.");
    if (duplicate) return setProblem("Kaks mängijat ei saa olla sama nimega.");
    setBusy(true);
    setProblem("");
    const { error } = await supabase.from("players").insert(filled.map((name) => ({ name })));
    if (error) {
      console.error("Saving players failed:", error);
      setProblem(groupError(error));
      setBusy(false);
      return;
    }
    onPlayers();
  };

  const error = (
    <p role="alert" className="min-h-6 text-center text-body-sm font-bold text-destructive">
      {problem}
    </p>
  );
  const link = "mx-auto flex h-11 items-center px-4 text-body-sm font-semibold text-muted-foreground";

  if (!group)
    return (
      <AuthShell title="Uus grupp" subtitle="Kuidas teie seltskonda kutsutakse?">
        <form onSubmit={submitName} className="space-y-3">
          <Dots at={1} />
          <input
            autoFocus
            value={groupName}
            onChange={(e) => {
              setGroupName(e.target.value);
              setProblem("");
            }}
            maxLength={60}
            aria-label="Grupi nimi"
            placeholder="nt Reede õhtu"
            className={`${fieldClass} text-center`}
          />
          {error}
          <Button size="lg" className="w-full" disabled={busy}>
            {busy ? "Loon…" : "Jätka"}
          </Button>
          <button type="button" className={link} onClick={signOut}>
            Logi välja
          </button>
        </form>
      </AuthShell>
    );

  return (
    <AuthShell title="Kes mängivad?" subtitle={`${group.name}: kirjuta mängijate nimed`}>
      <form onSubmit={submitPlayers} className="space-y-3">
        <Dots at={2} />
        {names.map((name, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              autoFocus={i === 0}
              value={name}
              onChange={(e) => {
                setNames((prev) => prev.map((n, j) => (j === i ? e.target.value : n)));
                setProblem("");
              }}
              maxLength={20}
              aria-label={`Mängija ${i + 1}`}
              placeholder={i === 0 ? "Sinu nimi" : `Mängija ${i + 1}`}
              className={fieldClass}
            />
            {names.length > MIN_PLAYERS && (
              <button
                type="button"
                aria-label={`Eemalda mängija ${i + 1}`}
                onClick={() => setNames((prev) => prev.filter((_, j) => j !== i))}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-foreground/[0.07] tap-nav"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {names.length < MAX_PLAYERS && (
          <button type="button" onClick={() => setNames((prev) => [...prev, ""])} className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-body-sm font-semibold text-muted-foreground tap-nav">
            <Plus className="h-4 w-4" /> Lisa mängija
          </button>
        )}
        {error}
        <Button size="lg" className="w-full" disabled={busy}>
          {busy ? "Salvestan…" : "Jätka"}
        </Button>
        <p className="text-center text-caption text-muted-foreground/80">Külalised ei vaja nime siin: lisad nad tulemuse juures.</p>
      </form>
    </AuthShell>
  );
};

export default Onboarding;
