import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MoreVertical, Trash2, Trophy, Plus, Dices, Clock, Search, BookOpen, Lightbulb, Calculator, Copy } from "lucide-react";
import { Switch } from "./ui/switch";
import type { Game } from "@/data/gamesData";
import { GAME_ICONS, getGameIcon } from "@/lib/gameIcons";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";

import { Label } from "./ui/label";
import { Input } from "./ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from "./ui/dropdown-menu";
import { AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger, DrawerFooter } from "./ui/drawer";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { motion } from "motion/react";
import { getPlayerBgColor, getPlayerTextColor, getPlayerShadowClass, getRankBadgeClass, getPlayerBorderColor, getPlayerGradientStyle, getPlayerEdgeGradientStyle, getPlayerScoreGlowStyle } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { fireWinConfetti } from "@/lib/confetti";
import { supabase } from "@/integrations/supabase/client";
import { formatDuration } from "@/hooks/useGameTimer";
import AnimatedNumber from "./AnimatedNumber";
interface GameCardProps {
  game: Game;
  autoOpen?: boolean;
  isOpen?: boolean;
  iconLoading?: boolean;
  sortMode?: "rounds" | "winner";
  maxRoundCount?: number;
  onDelete?: () => void;
  onToggleCountedInTotal?: () => void;
  onAddScores?: (scores: Record<string, number>) => void;
  onDeleteRound?: (roundIndex: number) => void;
  onUpdateRound?: (roundIndex: number, scores: Record<string, number>) => void;
}

const getOriginalRoundNumber = (game: Game, displayIndex: number): number => {
  return game.players[0]?.originalRoundIndices?.[displayIndex] ?? displayIndex;
};

const GameIllustration = ({ src, loading }: { src?: string; loading?: boolean }) => {
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setIsLoaded(false);
  }, [src]);

  if (!src && !loading) return null;

  return (
    <div className="relative w-10 h-10 flex-shrink-0 -ml-0.5">
      <div
        className={cn(
          "absolute inset-0 rounded-md bg-muted transition-opacity duration-300",
          isLoaded && "opacity-0",
          loading && !src && "animate-pulse"
        )}
        aria-hidden="true"
      >
        <div className="flex h-full w-full items-center justify-center">
          <span className="block w-2 h-2 rounded-full bg-muted-foreground/40" />
        </div>
      </div>

      {src ? (
        <img
          src={src}
          alt=""
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onLoad={() => setIsLoaded(true)}
          className={cn(
            "w-full h-full object-contain transition-all duration-300",
            isLoaded ? "opacity-100 scale-100" : "opacity-0 scale-95"
          )}
        />
      ) : null}
    </div>
  );
};

const GameCard = ({ game, autoOpen, isOpen, iconLoading, sortMode = "winner", maxRoundCount, onDelete, onToggleCountedInTotal, onAddScores, onDeleteRound, onUpdateRound }: GameCardProps) => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [editingRoundIndex, setEditingRoundIndex] = useState<number | null>(null);
  const [editScores, setEditScores] = useState<Record<string, string>>({});
  const [deleteRoundDialogOpen, setDeleteRoundDialogOpen] = useState(false);
  const [roundToDelete, setRoundToDelete] = useState<number | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && cardRef.current) {
      setTimeout(() => {
        cardRef.current?.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'start'
        });
      }, 300);
    }
  }, [isOpen]);
  const sortedPlayers = [...game.players].sort((a, b) => b.total - a.total);
  const winner = sortedPlayers[0];
  const roundCount = winner?.scores.length || 0;
  const handleDelete = () => {
    onDelete?.();
  };
  const handleToggle = (checked: boolean) => {
    onToggleCountedInTotal?.();
  };
  const handleScoreChange = (playerName: string, value: string) => {
    setScores((prev) => ({
      ...prev,
      [playerName]: value,
    }));
  };
  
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

  const handleScoreButtonClick = (playerName: string, value: number) => {
    setScores((prev) => {
      let updated = { ...prev, [playerName]: value.toString() };
      // For small games: selecting 1 auto-fills others with 0
      if (game.isSmallGame && value === 1) {
        for (const p of game.players) {
          if (p.name !== playerName) {
            updated[p.name] = "0";
          }
        }
      }
      updated = autoFillRanked(updated, game.players.map((p) => p.name));
      return updated;
    });
  };

  const getScoreOptionClassName = (selectedValue: string | undefined, optionValue: number) => {
    if (!selectedValue) return "flex-1 btn-bounce";
    if (selectedValue === optionValue.toString()) return "flex-1 btn-bounce";
    return "flex-1 btn-bounce text-muted-foreground hover:text-muted-foreground";
  };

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
  return (
    <>
      <AccordionItem value={game.id} className="border-0">
          <div
            ref={cardRef}
            className={cn("ios-card overflow-hidden scroll-mt-[140px] relative transition-all duration-300", isOpen && "shadow-xl")}
          >
            <div className="relative z-[2]">
              {roundCount === 0 ? (
                <div className="flex items-center justify-between gap-2 py-2.5 pl-3 pr-3 w-full">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <GameIllustration
                      src={GAME_ICONS[game.name] || game.iconUrl}
                      loading={iconLoading}
                    />
                    <h2 className="text-base font-semibold truncate text-foreground">
                      {game.name}
                      {game.isSmallGame && <span className="text-muted-foreground ml-1">*</span>}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0 text-primary" onClick={() => navigate(`/timer?game=${encodeURIComponent(game.id)}`)}>
                      <Dices className="w-5 h-5" />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56 p-1.5">
                        <DropdownMenuItem className="py-3 px-3 text-base gap-1" onClick={() => navigate(`/timer?game=${encodeURIComponent(game.id)}`)}>
                          <Dices className="w-5 h-5 mr-2" />
                          Alusta mängu
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="py-3 px-3 text-base gap-1" onClick={() => setOpen(true)}>
                          <Plus className="w-5 h-5 mr-2" />
                          Lisa tulemus
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <div className="flex items-center justify-center gap-1 px-1.5 py-1.5">
                          <Button variant="outline" size="icon" className="h-10 w-10 flex-1" onClick={() => window.open(`https://www.perplexity.ai/search?q=${encodeURIComponent(`Millised on reeglid lauamängus ${game.name}? Selgita lihtsalt.`)}`, '_blank')} title="Reeglid"><BookOpen className="w-5 h-5" /></Button>
                          <Button variant="outline" size="icon" className="h-10 w-10 flex-1" onClick={() => window.open(`https://www.perplexity.ai/search?q=${encodeURIComponent(`Millised on head strateegiad võitmiseks lauamängus ${game.name}?`)}`, '_blank')} title="Strateegia"><Lightbulb className="w-5 h-5" /></Button>
                          <Button variant="outline" size="icon" className="h-10 w-10 flex-1" onClick={() => window.open(`https://www.perplexity.ai/search?q=${encodeURIComponent(`Kuidas töötab punktide kogumine lauamängus ${game.name}?`)}`, '_blank')} title="Punktiarvestus"><Calculator className="w-5 h-5" /></Button>
                        </div>
                        <DropdownMenuSeparator />
                        <div className="flex items-center justify-between py-3 px-3 text-base cursor-pointer hover:bg-accent rounded-sm" onClick={() => handleToggle(!game.countedInTotal)}>
                          <span>Koondskoor</span>
                          <Switch checked={game.countedInTotal} onCheckedChange={() => handleToggle(!game.countedInTotal)} />
                        </div>
                        {onDelete && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="py-3 px-3 text-base gap-1 text-destructive focus:text-destructive hover:bg-destructive/10 focus:bg-destructive/10" onClick={handleDelete}>
                              <Trash2 className="w-5 h-5 mr-2" />
                              Kustuta mäng
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ) : (
                <>
                <AccordionTrigger className="w-full hover:no-underline py-0 [&>svg]:hidden relative overflow-hidden">
                <div className="flex items-center justify-between gap-2 py-2.5 pl-3 pr-3 w-full">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <GameIllustration
                      src={GAME_ICONS[game.name] || game.iconUrl}
                      loading={iconLoading}
                    />
                    <h2 className={cn(
                      "text-base font-semibold truncate",
                      sortMode === "winner" && roundCount > 0
                        ? getPlayerTextColor(winner.name)
                        : "text-foreground"
                    )}>
                      {game.name}
                      {game.isSmallGame && <span className="text-muted-foreground ml-1">*</span>}
                    </h2>
                  </div>
                  
                  <div className="flex items-center gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                    {sortMode === "rounds" ? (
                      (() => {
                        const max = Math.max(maxRoundCount || 1, roundCount, 1);
                        const ratio = Math.min(1, roundCount / max);
                        const size = 40;
                        const stroke = 3;
                        const r = (size - stroke) / 2;
                        const c = 2 * Math.PI * r;
                        return (
                          <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
                            <svg width={size} height={size} className="absolute inset-0 -rotate-90">
                              <circle
                                cx={size / 2}
                                cy={size / 2}
                                r={r}
                                fill="none"
                                stroke="hsl(var(--border))"
                                strokeWidth={stroke}
                              />
                              <circle
                                cx={size / 2}
                                cy={size / 2}
                                r={r}
                                fill="none"
                                stroke="hsl(var(--accent))"
                                strokeWidth={stroke}
                                strokeDasharray={c}
                                strokeDashoffset={c * (1 - ratio)}
                                strokeLinecap="round"
                                className="transition-all duration-500"
                              />
                            </svg>
                            <span className="absolute inset-0 flex items-center justify-center font-score tabular-nums leading-none pt-1 text-3xl text-primary">
                              <AnimatedNumber value={roundCount} duration={0.8} />
                            </span>
                          </div>
                        );
                      })()
                    ) : (
                      <span className="font-sans flex-shrink-0 inline-flex items-center justify-center rounded-full tabular-nums min-w-[1.25rem] h-5 px-1.5 bg-muted text-muted-foreground text-xs">
                        <AnimatedNumber value={roundCount} duration={0.8} />
                      </span>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 flex-shrink-0"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                   <DropdownMenuContent align="end" className="w-56 p-1.5">
                    <DropdownMenuItem
                      className="py-3 px-3 text-base gap-1"
                      onClick={() => navigate(`/timer?game=${encodeURIComponent(game.id)}`)}
                    >
                      <Dices className="w-5 h-5 mr-2" />
                      Alusta mängu
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="py-3 px-3 text-base gap-1" onClick={() => setOpen(true)}>
                      <Plus className="w-5 h-5 mr-2" />
                      Lisa tulemus
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <div className="flex items-center justify-center gap-1 px-1.5 py-1.5">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-10 w-10 flex-1"
                        onClick={() => window.open(`https://www.perplexity.ai/search?q=${encodeURIComponent(`Millised on reeglid lauamängus ${game.name}? Selgita lihtsalt.`)}`, '_blank')}
                        title="Reeglid"
                      >
                        <BookOpen className="w-5 h-5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-10 w-10 flex-1"
                        onClick={() => window.open(`https://www.perplexity.ai/search?q=${encodeURIComponent(`Millised on head strateegiad võitmiseks lauamängus ${game.name}?`)}`, '_blank')}
                        title="Strateegia"
                      >
                        <Lightbulb className="w-5 h-5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-10 w-10 flex-1"
                        onClick={() => window.open(`https://www.perplexity.ai/search?q=${encodeURIComponent(`Kuidas töötab punktide kogumine lauamängus ${game.name}?`)}`, '_blank')}
                        title="Punktiarvestus"
                      >
                        <Calculator className="w-5 h-5" />
                      </Button>
                    </div>
                    <DropdownMenuSeparator />
                    <div
                      className="flex items-center justify-between py-3 px-3 text-base cursor-pointer hover:bg-accent rounded-sm"
                      onClick={() => handleToggle(!game.countedInTotal)}
                    >
                      <span>Koondskoor</span>
                      <Switch
                        checked={game.countedInTotal}
                        onCheckedChange={() => handleToggle(!game.countedInTotal)}
                      />
                    </div>
                    {onDelete && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          className="py-3 px-3 text-base gap-1 text-destructive focus:text-destructive hover:bg-destructive/10 focus:bg-destructive/10" 
                          onClick={handleDelete}
                        >
                          <Trash2 className="w-5 h-5 mr-2" />
                          Kustuta mäng
                        </DropdownMenuItem>
                      </>
                    )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  </div>
                </div>
              </AccordionTrigger>

            <AccordionContent className="px-3 pb-3 pt-0">
              <div className="space-y-4 mt-2">
                {/* Unified Rounds Table with Hero Winner Row */}
                {roundCount > 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-lg border border-white/20 overflow-hidden"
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
                              !isLastCol && "border-r border-white/20",
                              isHero && "rounded-r-lg overflow-hidden"
                            )}
                            style={isHero ? getPlayerGradientStyle(player.name) : undefined}
                          >
                            {/* Header: total + name */}
                            <div className="flex flex-col items-center gap-1 py-3 px-1 border-b border-white/20">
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
                ) : (
                  <div className="py-8 px-4 flex flex-col items-center gap-4 rounded-lg border border-border">
                    <p className="text-sm text-muted-foreground">Pole veel tulemusi</p>
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/timer?game=${encodeURIComponent(game.id)}`)}
                      className="gap-2 rounded-full"
                    >
                      <Dices className="w-4 h-4" />
                      Alusta mängu
                    </Button>
                  </div>
                )}
              </div>
            </AccordionContent>
                </>
              )}
            </div>
          </div>
        </AccordionItem>

      {/* Edit Round Drawer */}
      <Drawer open={editDrawerOpen} onOpenChange={setEditDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{game.name} tulemused</DrawerTitle>
          </DrawerHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4 p-4 pb-4">
            {game.players.map((player) => (
              <div key={player.name} className="flex items-center gap-3">
                <Label
                  htmlFor={`edit-${player.name}`}
                  className={cn("w-24 shrink-0 font-heading text-base truncate", getPlayerTextColor(player.name))}
                >
                  {getDisplayName(player.name)}
                </Label>
                <div className="flex gap-2 flex-1">
                  {(game.isSmallGame ? [0, 1] : [1, 2, 3, 4]).map((value) => (
                    <Button
                      key={value}
                      type="button"
                      variant={editScores[player.name] === value.toString() ? "default" : "outline"}
                      className={getScoreOptionClassName(editScores[player.name], value)}
                      onClick={() => {
                        setEditScores(prev => {
                          let updated = { ...prev, [player.name]: value.toString() };
                          if (game.isSmallGame && value === 1) {
                            for (const p of game.players) {
                              if (p.name !== player.name) updated[p.name] = "0";
                            }
                          }
                          updated = autoFillRanked(updated, game.players.map((p) => p.name));
                          return updated;
                        });
                      }}
                    >
                      {value}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex gap-2 pt-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 hover:border-destructive/30 shrink-0"
                onClick={handleDeleteRound}
                aria-label="Kustuta voor"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
              <Button type="submit" variant="success" className="flex-1">
                Salvesta muudatused
              </Button>
            </div>
          </form>
        </DrawerContent>
      </Drawer>

      {/* Add Score Drawer */}
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{game.name} tulemused</DrawerTitle>
          </DrawerHeader>
          <form onSubmit={handleSubmit} className="space-y-4 p-4 pb-8">
            {game.players.map((player) => (
              <div key={player.name} className="flex items-center gap-3">
                <Label
                  htmlFor={player.name}
                  className={cn("w-24 shrink-0 font-heading text-base truncate", getPlayerTextColor(player.name))}
                >
                  {getDisplayName(player.name)}
                </Label>
                <div className="flex gap-2 flex-1">
                  {(game.isSmallGame ? [0, 1] : [1, 2, 3, 4]).map((value) => (
                    <Button
                      key={value}
                      type="button"
                      variant={scores[player.name] === value.toString() ? "default" : "outline"}
                      className={getScoreOptionClassName(scores[player.name], value)}
                      onClick={() => handleScoreButtonClick(player.name, value)}
                    >
                      {value}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
            <Button type="submit" variant="success" className="w-full">
              Lisa tulemused
            </Button>
          </form>
        </DrawerContent>
      </Drawer>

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
export default GameCard;
