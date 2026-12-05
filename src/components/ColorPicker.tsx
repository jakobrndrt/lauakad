import { useEffect, useRef, useState } from "react";
import { useGames } from "@/contexts/GamesContext";
import { players } from "@/data/gamesData";
import { ALL_COLOR_KEYS, ColorKey, getColorLabel, getColorSwatchStyle, getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { cn } from "@/lib/utils";
import { motion } from "motion/react";
import { Check, Pencil } from "lucide-react";

const noiseOverlayStyle = {
  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.2' numOctaves='5' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.4'/%3E%3C/svg%3E")`,
  backgroundSize: "200px 200px",
};

const PlayerRow = ({ playerName, index }: { playerName: string; index: number }) => {
  const { playerColorMap, updatePlayerColor, playerDisplayNameMap, updatePlayerDisplayName } = useGames();
  const currentColor = playerColorMap[playerName.toLowerCase()];
  const usedColors = new Set(Object.values(playerColorMap));

  const currentDisplay = getDisplayName(playerName);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(currentDisplay);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) setDraft(currentDisplay);
  }, [currentDisplay, editing]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const commit = () => {
    const next = draft.trim();
    if (next && next !== currentDisplay) {
      // Persist; store empty string maps to default fallback
      updatePlayerDisplayName(playerName, next);
    } else {
      setDraft(currentDisplay);
    }
    setEditing(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.025, duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-2"
    >
      {/* Player name with current color preview */}
      <div
        className="rounded-xl overflow-hidden h-14 flex items-center px-4 relative"
        style={getPlayerGradientStyle(playerName)}
      >
        <div className="absolute inset-0 pointer-events-none opacity-[0.55] mix-blend-multiply" style={noiseOverlayStyle} />
        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              } else if (e.key === "Escape") {
                setDraft(currentDisplay);
                setEditing(false);
              }
            }}
            maxLength={40}
            className={cn(
              "relative z-10 flex-1 bg-transparent outline-none font-heading font-semibold text-base placeholder:opacity-60",
              getPlayerTextColor(playerName),
            )}
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className={cn(
              "relative z-10 flex-1 flex items-center justify-between gap-2 text-left font-heading font-semibold text-base",
              getPlayerTextColor(playerName),
            )}
          >
            <span className="truncate">{currentDisplay}</span>
            <Pencil className="w-4 h-4 opacity-70 shrink-0" />
          </button>
        )}
      </div>

      {/* Color swatches */}
      <div className="flex gap-2 px-1">
        {ALL_COLOR_KEYS.map((colorKey) => {
          const isSelected = currentColor === colorKey;
          const isUsedByOther = usedColors.has(colorKey) && !isSelected;

          return (
            <motion.button
              key={colorKey}
              whileTap={{ scale: 0.85 }}
              onClick={() => {
                if (!isUsedByOther) {
                  updatePlayerColor(playerName, colorKey);
                }
              }}
              disabled={isUsedByOther}
              className={cn(
                "w-9 h-9 rounded-full flex items-center justify-center transition-all border-2",
                isSelected ? "border-foreground scale-110" : "border-transparent",
                isUsedByOther ? "opacity-25 cursor-not-allowed" : "cursor-pointer hover:scale-105"
              )}
              style={getColorSwatchStyle(colorKey)}
              title={getColorLabel(colorKey)}
            >
              {isSelected && <Check className="w-4 h-4 text-white" strokeWidth={3} />}
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
};

const ColorPicker = () => {
  return (
    <div className="space-y-4">
      {players.map((playerName, i) => (
        <PlayerRow key={playerName} playerName={playerName} index={i} />
      ))}
    </div>
  );
};

export default ColorPicker;
