import { useState, useRef, useEffect } from "react";
import { ChevronDown, Hand, Crown } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion";
import type { Game } from "@/data/gamesData";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { getPlayerColorClass, getPlayerGradientStyle, getPlayerShadowClass, getRankBadgeClass, getSujefaPillClass, getPlayerBorderColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import AnimatedNumber from "./AnimatedNumber";
import { motion } from "motion/react";
import { getGameIcon } from "@/lib/gameIcons";

interface Standing {
  name: string;
  score: number;
}

interface SujefaStanding {
  name: string;
  wins: number;
}

interface StandingsCardProps {
  standings: Standing[];
  games: Game[];
  sujefaStandings: SujefaStanding[];
  onEditSujefa?: (playerName: string, currentWins: number) => void;
  selectedSeason?: number | null;
}

const StandingsCard = ({
  standings,
  games,
  sujefaStandings,
  onEditSujefa,
  selectedSeason
}: StandingsCardProps) => {
  const navigate = useNavigate();

  const getScrollParent = (element: HTMLElement | null): HTMLElement | null => {
    let current = element?.parentElement ?? null;

    while (current) {
      const { overflowY } = window.getComputedStyle(current);
      if ((overflowY === "auto" || overflowY === "scroll") && current.scrollHeight > current.clientHeight) {
        return current;
      }
      current = current.parentElement;
    }

    return null;
  };

  const getPlayerGamesBreakdown = (playerName: string) => {
    return games.
    filter((game) => game.countedInTotal).
    map((game) => {
      const player = game.players.find((p) => p.name === playerName);
      if (!player) return null;

      let filteredScore = player.total;
      let filteredScores = player.scores;
      if (selectedSeason !== null && selectedSeason !== undefined && player.scoreDates) {
        filteredScores = player.scores.filter((_, i) => {
          const date = player.scoreDates?.[i];
          return date && new Date(date).getFullYear() === selectedSeason;
        });
        filteredScore = filteredScores.reduce((sum, s) => sum + s, 0);
      }

      if (filteredScores.length === 0) return null;

      const playerTotals = game.players.map((p) => {
        if (selectedSeason !== null && selectedSeason !== undefined && p.scoreDates) {
          return p.scores.
          filter((_, i) => p.scoreDates?.[i] && new Date(p.scoreDates[i]).getFullYear() === selectedSeason).
          reduce((sum, s) => sum + s, 0);
        }
        return p.total;
      });
      const maxTotal = Math.max(...playerTotals);
      const isWinner = filteredScore === maxTotal;

      return {
        gameName: game.name,
        score: filteredScore,
        isWinner,
        isSmallGame: game.isSmallGame,
        iconUrl: getGameIcon(game.name, game.iconUrl)
      };
    }).
    filter(Boolean).
    sort((a: any, b: any) => b.score - a.score);
  };

  const [openPlayer, setOpenPlayer] = useState<string | undefined>(undefined);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (openPlayer) {
      setTimeout(() => {
        const el = itemRefs.current[openPlayer];
        const container = getScrollParent(el);

        if (container && el) {
          const topOffset = 100;
          const containerRect = container.getBoundingClientRect();
          const elementRect = el.getBoundingClientRect();
          const nextTop = container.scrollTop + (elementRect.top - containerRect.top) - topOffset;

          container.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
        }
      }, 300);
    }
  }, [openPlayer]);

  return <div className="space-y-2">
      <Accordion type="single" collapsible className="w-full space-y-2" value={openPlayer || ""} onValueChange={(val) => setOpenPlayer(val || undefined)}>
        {standings.map((standing, index) => {
        const breakdown = getPlayerGamesBreakdown(standing.name);
        return (
          <motion.div
            ref={(el) => { itemRefs.current[standing.name] = el; }}
            key={standing.name}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.15, duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          >
          <AccordionItem value={standing.name} className={cn("border rounded-2xl overflow-hidden shadow-sm", getPlayerBorderColor(standing.name))}>
              <AccordionTrigger
              className={cn("hover:no-underline px-6 py-8 h-28 transition-all [&>svg]:hidden overflow-hidden items-center relative", getPlayerColorClass(standing.name))}
              style={getPlayerGradientStyle(standing.name)}>

                {/* Noise texture overlay */}
                <div
                className="absolute inset-0 pointer-events-none opacity-[0.55] mix-blend-multiply z-[1]"
                style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.2' numOctaves='5' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.4'/%3E%3C/svg%3E")`,
                  backgroundSize: '200px 200px'
                }} />

                <div className="flex items-center justify-between w-full relative z-10">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-lg font-heading">{getDisplayName(standing.name)}</p>
                      {(() => {
                      const sujefaPlayer = sujefaStandings.find((s) => s.name === standing.name);
                      if (sujefaPlayer) {
                        return (
                          <motion.div
                            whileTap={{ scale: 0.9 }}
                            className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80 transition-opacity", getSujefaPillClass(standing.name))}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditSujefa?.(standing.name, sujefaPlayer.wins);
                            }}>
                              <Hand className="w-3.5 h-3.5" />
                              <span className="text-xs font-semibold">{sujefaPlayer.wins}</span>
                            </motion.div>);
                      }
                      return null;
                    })()}
                    </div>
                  </div>
                  <div className="text-8xl font-normal font-score leading-none pr-4 text-white/90 translate-y-1">
                    <AnimatedNumber value={standing.score} />
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="p-6">
                <div className="space-y-2">
                  {breakdown.map((game: any, i: number) =>
                    <motion.div
                      key={game.gameName}
                      initial={{ opacity: 0, y: 36 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.08, duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                      className={cn(
                        "flex items-center justify-between py-2 px-4 rounded-lg cursor-pointer hover:opacity-80 transition-opacity bg-secondary/30"
                      )}
                      onClick={() => navigate(`/games?game=${encodeURIComponent(game.gameName)}`)}
                    >
                      <span className="text-sm font-medium flex items-center gap-2 min-w-0">
                        {game.iconUrl && (
                          <img src={game.iconUrl} alt="" className="w-7 h-7 object-contain shrink-0" />
                        )}
                        <span className="truncate">
                          {game.gameName}
                          {game.isSmallGame && <span className="text-muted-foreground ml-1">*</span>}
                        </span>
                        {game.isWinner && (
                          <Crown className="w-3.5 h-3.5 text-muted-foreground shrink-0" strokeWidth={2.25} />
                        )}
                      </span>
                      <span className={cn("font-score text-3xl leading-none", getPlayerColorClass(standing.name))}>
                        <AnimatedNumber value={game.score} duration={0.8} />
                      </span>
                    </motion.div>
                )}
                </div>
              </AccordionContent>
            </AccordionItem>
          </motion.div>);
      })}
      </Accordion>
    </div>;
};
export default StandingsCard;
