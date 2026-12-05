import { useLayoutEffect, useRef, useState } from "react";
import { boxFlight } from "@/lib/boxFlight";
import { useNavigate } from "react-router-dom";
import { BookOpen, Calculator, MoreHorizontal, Plus, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "./ui/button";
import { headerFill, type Sleeve } from "@/lib/sleeves";
import ScoreDrawer from "./ScoreDrawer";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerFooter } from "./ui/drawer";
import type { Game } from "@/data/gamesData";
import { getGameIcon } from "@/lib/gameIcons";
import { getGameStats } from "@/lib/gameStats";
import { grainStyle } from "@/lib/grain";
import { gameQuestionLinks } from "@/lib/askClaude";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { getPlayerTextColor, getPlayerGradientStyle } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { fireWinConfetti } from "@/lib/confetti";

interface GameDetailProps {
  game: Game;
  sleeve: Sleeve;
  coverUrl?: string;
  /** opened by tapping its box, whose icon and name then travel here */
  fromBox?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
  onToggleCountedInTotal: () => void;
  onAddScores: (scores: Record<string, number>) => void;
  onDeleteRound: (roundIndex: number) => void;
  onUpdateRound: (roundIndex: number, scores: Record<string, number>) => void;
}

const getOriginalRoundNumber = (game: Game, displayIndex: number): number => {
  return game.players[0]?.originalRoundIndices?.[displayIndex] ?? displayIndex;
};

const GameDetail = ({ game, sleeve, coverUrl, fromBox, open: detailOpen, onOpenChange, onDelete, onToggleCountedInTotal, onAddScores, onDeleteRound, onUpdateRound }: GameDetailProps) => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [editingRoundIndex, setEditingRoundIndex] = useState<number | null>(null);
  const [editScores, setEditScores] = useState<Record<string, string>>({});
  const [deleteRoundDialogOpen, setDeleteRoundDialogOpen] = useState(false);
  const [roundToDelete, setRoundToDelete] = useState<number | null>(null);

  const sheet = useRef<HTMLDivElement>(null);
  const endFlight = useRef<() => void>(() => {});
  const wasOpen = useRef(false);

  useLayoutEffect(() => {
    if (detailOpen === wasOpen.current) return;
    wasOpen.current = detailOpen;
    const fly = (direction: "in" | "out") => {
      endFlight.current();
      if (sheet.current) endFlight.current = boxFlight(game.id, sheet.current, direction);
    };
    if (!detailOpen) {
      fly("out");
      return;
    }
    if (!fromBox) return;
    // the sheet is only in the page a frame after it is asked for
    const frame = requestAnimationFrame(() => fly("in"));
    return () => cancelAnimationFrame(frame);
  }, [detailOpen, fromBox, game.id]);

  // if the sheet goes away mid-flight, the box gets its parts back
  useLayoutEffect(() => () => endFlight.current(), []);

  const sortedPlayers = [...game.players].sort((a, b) => b.total - a.total);
  const winner = sortedPlayers[0];
  const roundCount = winner?.scores.length || 0;
  const autoFillRanked = (
    current: Record<string, string>,
    playerNames: string[]
  ): Record<string, string> => {
    if (game.isSmallGame || playerNames.length !== 4) return current;
    const allValues = [1, 2, 3, 4];
    const usedValues = playerNames
      .map((n) => current[n])
      .filter((v) => v !== undefined && v !== "")
      .map((v) => parseInt(v));
    const filledCount = usedValues.length;
    const uniqueUsed = new Set(usedValues);
    if (filledCount !== 3 || uniqueUsed.size !== 3) return current;
    const missing = allValues.find((v) => !uniqueUsed.has(v));
    const emptyPlayer = playerNames.find(
      (n) => current[n] === undefined || current[n] === ""
    );
    if (missing !== undefined && emptyPlayer) {
      return { ...current, [emptyPlayer]: missing.toString() };
    }
    return current;
  };

  const pickScore = (current: Record<string, string>, playerName: string, value: number) => {
    const updated = { ...current, [playerName]: value.toString() };
    // For small games: selecting 1 auto-fills others with 0
    if (game.isSmallGame && value === 1) {
      for (const p of game.players) {
        if (p.name !== playerName) updated[p.name] = "0";
      }
    }
    return autoFillRanked(updated, game.players.map((p) => p.name));
  };
  const handleScoreButtonClick = (playerName: string, value: number) =>
    setScores((prev) => pickScore(prev, playerName, value));
  const handleEditScoreClick = (playerName: string, value: number) =>
    setEditScores((prev) => pickScore(prev, playerName, value));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericScores: Record<string, number> = {};
    for (const playerName of game.players.map((p) => p.name)) {
      const score = parseInt(scores[playerName] || "0");
      if (isNaN(score)) {
        toast({
          title: "Palun lisa numbrid",
          variant: "destructive",
        });
        return;
      }
      numericScores[playerName] = score;
    }
    onAddScores?.(numericScores);
    
    // Find winner of this round and fire confetti
    const maxScore = Math.max(...Object.values(numericScores));
    const winner = Object.entries(numericScores).find(([_, s]) => s === maxScore);
    if (winner && maxScore > 0) {
      fireWinConfetti(winner[0]);
    }
    
    // Success
    setScores({});
    setOpen(false);
  };
  const handleRoundClick = (displayIndex: number) => {
    const originalRound = getOriginalRoundNumber(game, displayIndex);
    setEditingRoundIndex(originalRound);
    // Pre-fill edit scores with current values
    const currentScores: Record<string, string> = {};
    game.players.forEach(p => {
      currentScores[p.name] = p.scores[displayIndex].toString();
    });
    setEditScores(currentScores);
    setEditDrawerOpen(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRoundIndex === null) return;
    const numericScores: Record<string, number> = {};
    for (const player of game.players) {
      const score = parseInt(editScores[player.name] || "0");
      if (isNaN(score)) {
        toast({ title: "Palun lisa numbrid", variant: "destructive" });
        return;
      }
      numericScores[player.name] = score;
    }
    onUpdateRound?.(editingRoundIndex, numericScores);
    setEditDrawerOpen(false);
    setEditingRoundIndex(null);
    setEditScores({});
  };

  const handleDeleteRound = () => {
    if (editingRoundIndex === null) return;
    setEditDrawerOpen(false);
    setRoundToDelete(editingRoundIndex);
    setDeleteRoundDialogOpen(true);
  };

  const handleDeleteRoundConfirm = () => {
    if (roundToDelete !== null) {
      onDeleteRound?.(roundToDelete);
      setRoundToDelete(null);
    }
    setDeleteRoundDialogOpen(false);
  };

  const isRoundWinner = (roundIndex: number, playerName: string): boolean => {
    // Get all scores for this round
    const roundScores = game.players.map(p => p.scores[roundIndex]);
    const maxScore = Math.max(...roundScores);
    
    // Player is winner if they have the max score (even if tied with others)
    const player = game.players.find(p => p.name === playerName);
    return player ? player.scores[roundIndex] === maxScore : false;
  };
  const stats = getGameStats(game);
  const icon = getGameIcon(game.name, game.iconUrl);

  // A see-through tint of the header's text colour, so it works on light and dark boxes.
  const glass = { background: `${sleeve.ink}1f`, color: sleeve.ink };
  // Normal links (not window.open) give iOS the best chance to hand them to the Claude app.
  const links = gameQuestionLinks(game.name);
  const actionClass = "flex w-20 flex-col items-center gap-1.5 text-[11px] font-medium transition-transform active:scale-90";
  const actionIcon = "flex h-11 w-11 items-center justify-center rounded-full";

  // Below the header the box colour fades into a pale tint of itself.
  const tint = (percent: number) => `color-mix(in srgb, ${sleeve.paper} ${percent}%, hsl(var(--background)))`;

  return (
    <>
      <Drawer open={detailOpen} onOpenChange={onOpenChange}>
        <DrawerContent
          ref={sheet}
          className="inset-x-0 bottom-0 h-[96dvh] rounded-b-none rounded-t-[32px]"
          aria-describedby={undefined}
          style={{ background: "hsl(var(--background))" }}
        >
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Sulge"
            className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition-transform active:scale-90"
          >
            <X className="h-5 w-5" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Mängu seaded"
              className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition-transform active:scale-90"
            >
              <MoreHorizontal className="h-5 w-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[10001] w-64 rounded-2xl p-1.5">
              <DropdownMenuCheckboxItem
                className="rounded-xl py-3 pl-9 text-[15px]"
                checked={game.countedInTotal}
                onCheckedChange={() => onToggleCountedInTotal()}
              >
                Arvesta koondskooris
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="rounded-xl py-3 pl-9 text-[15px] text-destructive focus:bg-destructive/10 focus:text-destructive"
                onSelect={onDelete}
              >
                <Trash2 className="absolute left-3 h-4 w-4" />
                Kustuta mäng
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {/* Header: the box art bleeds to the edges and its colour carries down behind the actions */}
            <header className="relative isolate" style={{ background: headerFill(sleeve), color: sleeve.ink }}>
              <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" style={grainStyle} />
              {coverUrl ? (
                <div data-flight-target="icon" className="relative aspect-square max-h-[52dvh] w-full overflow-hidden">
                  <img src={coverUrl} alt="" className="h-full w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 h-2/5" style={{ background: `linear-gradient(to bottom, transparent, ${sleeve.paper})` }} />
                </div>
              ) : (
                <div className="flex h-[300px] items-center justify-center bg-[radial-gradient(circle_at_50%_55%,rgba(255,255,255,0.28),transparent_62%)] pt-6">
                  {icon && (
                    <motion.img
                      data-flight-target="icon"
                      src={icon}
                      alt=""
                      className="h-52 w-52 object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.35)]"
                      initial={fromBox ? false : { scale: 0.6, y: 30, opacity: 0 }}
                      animate={{ scale: 1, y: 0, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 300, damping: 22 }}
                    />
                  )}
                </div>
              )}

              <div className={cn("relative px-5 pb-5 text-center", coverUrl && "-mt-10")}>
                <DrawerTitle data-flight-target="title" className="font-heading text-[26px] leading-snug">{game.name}</DrawerTitle>
                <p className="mt-1 text-sm opacity-80">
                  {roundCount === 0
                    ? "Pole veel tulemusi"
                    : `Mängitud ${roundCount}× · viimati ${stats.lastLabel === "Ammu" ? "enne okt 2025" : stats.lastLabel}`}
                </p>

                <Button
                  size="lg"
                  className="mt-4 w-full hover:opacity-90"
                  style={{ background: sleeve.ink, color: sleeve.paper }}
                  onClick={() => {
                    onOpenChange(false);
                    navigate(`/timer?game=${encodeURIComponent(game.id)}`);
                  }}
                >
                  Alusta mängu
                </Button>
                <div className="mt-4 flex justify-center gap-6">
                  <button type="button" onClick={() => setOpen(true)} className={actionClass}>
                    <span className={actionIcon} style={glass}>
                      <Plus className="h-5 w-5" />
                    </span>
                    Lisa tulemus
                  </button>
                  {[
                    { label: "Reeglid", Icon: BookOpen, href: links.rules },
                    { label: "Punktid", Icon: Calculator, href: links.scoring },
                  ].map(({ label, Icon, href }) => (
                    <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={actionClass}>
                      <span className={actionIcon} style={glass}>
                        <Icon className="h-5 w-5" />
                      </span>
                      {label}
                    </a>
                  ))}
                </div>
              </div>
            </header>

            <div
              className="min-h-[260px] px-4 pb-10 pt-1"
              style={{ background: `linear-gradient(to bottom, ${sleeve.paper}, ${tint(55)} 36px, ${tint(18)} 90px, hsl(var(--background)) 160px)` }}
            >
              {roundCount > 0 && (
                <section className="rounded-[28px] bg-card/90 p-2 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl">
                {roundCount > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden rounded-[22px]"
                  >
                    <div
                      className="grid"
                      style={{ gridTemplateColumns: `repeat(${sortedPlayers.length}, minmax(0, 1fr))` }}
                    >
                      {sortedPlayers.map((player, playerIndex) => {
                        const isHero = playerIndex === 0;
                        const isLastCol = playerIndex === sortedPlayers.length - 1;
                        return (
                          <div
                            key={player.name}
                            className={cn(
                              "flex flex-col",
                                                            isHero && "overflow-hidden rounded-[22px]"
                            )}
                            style={isHero ? getPlayerGradientStyle(player.name) : undefined}
                          >
                            {/* Header: total + name */}
                            <div className="flex flex-col items-center gap-1 py-3 px-1">
                              <span className={cn("font-score tabular-nums text-4xl leading-none", getPlayerTextColor(player.name))}>
                                {player.total}
                              </span>
                              <span className={cn("text-xs sm:text-sm font-semibold truncate max-w-full", getPlayerTextColor(player.name))}>
                                {getDisplayName(player.name)}
                              </span>
                            </div>

                            {/* Round cells */}
                            {Array.from({ length: roundCount }).map((_, roundIndex) => {
                              const score = player.scores[roundIndex];
                              const roundWinner = isRoundWinner(roundIndex, player.name);
                              const isLastRow = roundIndex === roundCount - 1;
                              return (
                                <div
                                  key={roundIndex}
                                  className={cn(
                                    "flex items-center justify-center px-1 h-14",
                                    !isLastRow && "border-b border-dashed border-border/60"
                                  )}
                                >
                                  {roundWinner ? (
                                    <button
                                      onClick={() => handleRoundClick(roundIndex)}
                                      className="relative inline-flex items-center justify-center w-9 h-9 hover:opacity-70 transition-opacity"
                                      aria-label={`Vooru võitja: ${score}`}
                                    >
                                      <span
                                        className="absolute inset-0 m-auto w-7 h-7 rotate-45 rounded-[8px] border border-border bg-white"
                                        aria-hidden="true"
                                      />
                                      <span className="relative font-semibold tabular-nums text-sm text-foreground">
                                        {score}
                                      </span>
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => handleRoundClick(roundIndex)}
                                      className="inline-flex items-center justify-center h-9 min-w-9 px-2 rounded-full transition-colors font-medium tabular-nums text-sm border border-border bg-white text-foreground hover:bg-muted"
                                    >
                                      {score}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
                </section>
              )}

            </div>
          </div>
        </DrawerContent>
      </Drawer>

      <ScoreDrawer
        open={editDrawerOpen}
        onOpenChange={setEditDrawerOpen}
        title="Muuda tulemusi"
        submitLabel="Salvesta"
        game={game}
        sleeve={sleeve}
        scores={editScores}
        onPick={handleEditScoreClick}
        onSubmit={handleEditSubmit}
        onDelete={handleDeleteRound}
      />

      <ScoreDrawer
        open={open}
        onOpenChange={setOpen}
        title="Lisa tulemused"
        submitLabel="Lisa tulemused"
        game={game}
        sleeve={sleeve}
        scores={scores}
        onPick={handleScoreButtonClick}
        onSubmit={handleSubmit}
      />

      {/* Delete Round Confirmation */}
      <Drawer open={deleteRoundDialogOpen} onOpenChange={setDeleteRoundDialogOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Kustuta voor</DrawerTitle>
          </DrawerHeader>
          <div className="p-4 pb-4">
            <p className="text-sm text-muted-foreground mb-4">Vooru kustutamisel arvutatakse tulemused ümber.</p>
          </div>
          <DrawerFooter className="flex flex-row gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteRoundDialogOpen(false)}>
              Ära kustuta
            </Button>
            <Button 
              variant="destructive" 
              className="flex-1"
              onClick={handleDeleteRoundConfirm}
            >
              Kustuta
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
};
export default GameDetail;
