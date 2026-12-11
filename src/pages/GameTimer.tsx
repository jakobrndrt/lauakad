import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Calculator, ChevronDown, Flag, MoreHorizontal, Pause, Play, Trash2, X } from "@/lib/icons";
import ConfirmSheet from "@/components/ConfirmSheet";
import ResultPicker, { resultReady, settleGuests } from "@/components/ResultPicker";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { players } from "@/data/gamesData";
import { useGames } from "@/contexts/GamesContext";
import { useTimer } from "@/contexts/TimerContext";
import { gameQuestionLinks } from "@/lib/askClaude";
import { firePlayerConfetti } from "@/lib/confetti";
import { formatDuration } from "@/lib/formatDuration";
import { getGameIcon } from "@/lib/gameIcons";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { getSleeve } from "@/lib/sleeves";
import { cn } from "@/lib/utils";

const fabClass =
  "flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md tap-nav";

const clock = (at: number) => new Date(at).toLocaleTimeString("et-EE", { hour: "2-digit", minute: "2-digit" });

/** The running game, full screen in the colour of its box. */
const GameTimerPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { games, loading, addScoresToGame } = useGames();
  const { session, elapsed, countdown, start, begin, pause, resume, finish, unfinish, setScores, reset } = useTimer();
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  const wanted = searchParams.get("game");
  const game = games.find((g) => g.id === session?.gameId);

  useEffect(() => {
    if (!wanted) return;
    if (!session) start(wanted);
    // dropped from the address, so closing the game does not start it again
    setSearchParams({}, { replace: true });
  }, [wanted, session, start, setSearchParams]);

  // the game was deleted meanwhile
  useEffect(() => {
    if (session && !loading && games.length && !game) reset();
  }, [session, loading, games.length, game, reset]);

  if (!session && !wanted) return <Navigate to="/games" replace />;
  if (!session || !game) return null;

  const sleeve = getSleeve(game.id, games);
  const { ink, paper, fill } = sleeve;
  const icon = getGameIcon(game.name, game.iconUrl);
  const links = gameQuestionLinks(game.name);
  const { phase, scores, starter } = session;
  const paused = phase === "paused";
  const glass = { background: `${ink}1f`, color: ink };
  const soft = "bg-white/65 hover:bg-white/80";

  const leave = () => {
    reset();
    navigate("/games", { replace: true });
  };

  const save = async () => {
    setSaving(true);
    const final = settleGuests(game, scores);
    const saved = await addScoresToGame(game.id, final, { retryable: false });
    setSaving(false);
    // a failed save keeps the result here, ready to try again
    if (!saved) return;
    const own = Object.entries(final).filter(([name]) => game.players.some((p) => p.name === name));
    const best = Math.max(...own.map(([, v]) => v));
    const winner = own.find(([, v]) => v === best)?.[0];
    reset();
    if (winner) firePlayerConfetti(winner);
    navigate(`/games?game=${encodeURIComponent(game.name)}`, { replace: true });
  };

  return (
    <div className="fixed inset-0 overflow-hidden animate-fade-in" style={{ background: paper, color: ink }}>
      <div aria-hidden className={cn("absolute inset-0 transition-[filter,opacity] duration-500", paused && "opacity-40 grayscale")} style={{ background: fill }} />
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-40 mix-blend-overlay" style={grainStyle} />

      <div className="relative mx-auto flex h-full max-w-md flex-col px-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-4">
        <div className="flex shrink-0 justify-between">
          {phase === "sujefa" && (
            <button type="button" aria-label="Sulge" className={fabClass} onClick={leave}>
              <X className="h-5 w-5" />
            </button>
          )}
          {(phase === "running" || paused) && (
            <>
              <button type="button" aria-label="Peida taimer" className={fabClass} onClick={() => navigate("/games")}>
                <ChevronDown className="h-5 w-5" />
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger aria-label="Taimeri seaded" className={fabClass}>
                  <MoreHorizontal className="h-5 w-5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="z-[10001] w-56 rounded-2xl p-1.5">
                  <DropdownMenuItem
                    className="rounded-xl py-3 pl-9 text-body text-destructive focus:bg-destructive/10 focus:text-destructive"
                    onSelect={() => setConfirming(true)}
                  >
                    <Trash2 className="absolute left-3 h-4 w-4" />
                    Katkesta mäng
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
          {phase === "finished" && (
            <button type="button" aria-label="Sulge" className={fabClass} onClick={() => setConfirming(true)}>
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {phase === "sujefa" && (
          <div className="flex min-h-0 flex-1 flex-col justify-end">
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2">
              {icon && <img src={icon} alt="" className="min-h-0 w-32 flex-initial object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.3)]" />}
              <h1 className="font-heading text-title-xl font-bold">{game.name}</h1>
            </div>
            <h2 className="mb-4 mt-3 text-center text-title font-bold">Kes võitis sujefa?</h2>
            <div className="grid grid-cols-2 gap-3">
              {players.map((name, i) => (
                <motion.button
                  key={name}
                  type="button"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => begin(name)}
                  className={cn("flex h-[min(150px,20dvh)] items-center justify-center rounded-[30px] shadow-[0_10px_24px_-12px_rgba(0,0,0,0.35)]", getPlayerTextColor(name))}
                  style={getPlayerGradientStyle(name)}
                >
                  <span className="max-w-full truncate px-3 font-heading text-title font-bold">{getDisplayName(name)}</span>
                </motion.button>
              ))}
            </div>
            <button type="button" onClick={() => begin(null)} className="mx-auto mt-3 h-11 px-6 text-body font-semibold opacity-75">
              Jäta vahele
            </button>
          </div>
        )}

        {(phase === "running" || paused) && (
          <>
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
              {icon && (
                <img
                  src={icon}
                  alt=""
                  className={cn("min-h-0 w-40 flex-initial object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.3)] transition-[filter,opacity] duration-500", paused && "opacity-60 grayscale")}
                />
              )}
              <h1 className="mt-4 shrink-0 font-heading text-title-xl font-bold">{game.name}</h1>
              <div className="flex h-[132px] shrink-0 items-center justify-center">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.p
                    key={countdown || "clock"}
                    role="timer"
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 1.6, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className={cn("font-score font-bold tracking-tight leading-none tabular-nums", elapsed >= 3600 ? "text-[62px]" : "text-[84px]", paused && "opacity-35")}
                  >
                    {countdown || formatDuration(elapsed)}
                  </motion.p>
                </AnimatePresence>
              </div>
              <p className="shrink-0 text-body font-bold">
                {paused ? "Paus" : [starter && `Alustab ${getDisplayName(starter)}`, `algas kell ${clock(session.startedAt)}`].filter(Boolean).join(" · ")}
              </p>
              <div className="mt-6 flex shrink-0 justify-center gap-6">
                {[
                  { label: "Reeglid", Icon: BookOpen, href: links.rules },
                  { label: "Punktid", Icon: Calculator, href: links.scoring },
                ].map(({ label, Icon, href }) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="flex w-20 flex-col items-center gap-1.5 text-caption font-semibold tap-nav">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full" style={glass}>
                      <Icon className="h-5 w-5" />
                    </span>
                    {label}
                  </a>
                ))}
              </div>
            </div>
            <div className="mt-6 flex shrink-0 gap-2.5">
              {paused ? (
                <Button size="lg" className="h-[60px] flex-[1.3] gap-2 hover:opacity-90" style={{ background: ink, color: paper }} onClick={resume}>
                  <Play className="h-5 w-5" /> Jätka
                </Button>
              ) : (
                <Button size="lg" variant="ghost" className={cn("h-[60px] flex-1 gap-2", soft)} onClick={pause} disabled={countdown > 0}>
                  <Pause className="h-5 w-5" /> Paus
                </Button>
              )}
              <Button
                size="lg"
                variant={paused ? "ghost" : "default"}
                className={cn("h-[60px] gap-2", paused ? cn("flex-1", soft) : "flex-[1.3] hover:opacity-90")}
                style={paused ? undefined : { background: ink, color: paper }}
                onClick={finish}
                disabled={countdown > 0}
              >
                <Flag className="h-5 w-5" /> Lõpeta
              </Button>
            </div>
          </>
        )}

        {phase === "finished" && (
          <>
            <div className="-mt-9 shrink-0 px-12 text-center">
              <h1 className="text-heading font-bold">Kuidas läks?</h1>
              <p className="text-body-sm tabular-nums opacity-75">
                {game.name} · {formatDuration(elapsed)}
              </p>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pt-5">
              <ResultPicker
                game={game}
                scores={scores}
                onChange={setScores}
                ink={ink}
                allowGuests
                heading={(text) => <p className="mb-3 text-center text-body font-semibold">{text}</p>}
              />
            </div>
            <Button
              size="lg"
              className="h-[60px] w-full shrink-0 hover:opacity-90"
              style={{ background: ink, color: paper }}
              disabled={saving || !resultReady(game, scores)}
              onClick={save}
            >
              {saving ? "Salvestan…" : "Salvesta"}
            </Button>
          </>
        )}
      </div>

      <ConfirmSheet
        open={confirming}
        onOpenChange={setConfirming}
        icon={icon}
        sleeve={sleeve}
        title={phase === "finished" ? "Jätta salvestamata?" : "Katkestada mäng?"}
        confirmLabel={phase === "finished" ? "Jäta salvestamata" : "Katkesta mäng"}
        onConfirm={leave}
        cancelLabel="Tagasi mängu"
        onCancel={unfinish}
      >
        Aega ja tulemust ei salvestata.
      </ConfirmSheet>
    </div>
  );
};

export default GameTimerPage;
