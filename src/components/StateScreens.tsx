import { useState } from "react";
import { RotateCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Game } from "@/data/gamesData";
import { getGameIcon } from "@/lib/gameIcons";
import { cn } from "@/lib/utils";

const bone = "bg-foreground/[0.07]";
const BOXES = ["#cfe0fb", "#e6d3f3", "#eadfc6", "#fbe3ae", "#f9d6c0", "#c9ecdf"];

/** What is about to appear, as soft shapes: a stack of boxes, or four players' bars. */
export const LoadingShapes = ({ shape = "boxes" }: { shape?: "boxes" | "bars" }) => (
  <div role="status" aria-label="Laadimine" className="mx-auto flex w-full max-w-lg animate-pulse flex-col px-5 pt-4">
    <div className={cn("h-8 w-40 rounded-xl", bone)} />
    <div className={cn("mt-3 h-3.5 w-24 rounded-full", bone)} />
    <div className="mt-8">
      {shape === "boxes"
        ? BOXES.map((color, i) => (
            <div
              key={color}
              className="mb-0.5 h-[68px] rounded-[8px]"
              style={{ background: color, opacity: 0.95 - i * 0.11, marginLeft: [12, 4, 0][i % 3], marginRight: [0, 8, 12][i % 3] }}
            />
          ))
        : BOXES.slice(0, 4).map((color) => <div key={color} className="mb-2.5 h-[110px] rounded-[30px] opacity-60" style={{ background: color }} />)}
    </div>
  </div>
);

const calm =
  "radial-gradient(90% 40% at 80% 30%, #ffe3a8, transparent 70%), radial-gradient(100% 45% at 20% 60%, #ffc4bb, transparent 70%), hsl(var(--background))";

export const ConnectionError = ({ onRetry }: { onRetry: () => unknown }) => {
  const [trying, setTrying] = useState(false);
  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-center px-10 text-center" style={{ background: calm }}>
      <span className="flex h-28 w-28 items-center justify-center rounded-full bg-card/70">
        <WifiOff className="h-12 w-12" />
      </span>
      <h1 className="mt-8 font-heading text-xl font-bold leading-[1.6]">Ei saanud ühendust</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">Kontrolli internetti ja proovi uuesti.</p>
      <Button
        size="lg"
        className="mt-8 w-full max-w-64 gap-2"
        disabled={trying}
        onClick={async () => {
          setTrying(true);
          await onRetry();
          setTrying(false);
        }}
      >
        <RotateCw className={cn("h-5 w-5", trying && "animate-spin")} />
        Proovi uuesti
      </Button>
    </div>
  );
};

/** Nobody has scored yet: an invitation, in place of a race of zeros. */
export const EmptySeason = ({ season, games, onPick }: { season: number | null; games: Game[]; onPick: () => void }) => {
  const icons = games.map((g) => getGameIcon(g.name, g.iconUrl)).filter(Boolean).slice(0, 3);
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-10 text-center">
      <div aria-hidden className="flex items-end justify-center">
        {icons.map((icon, i) => (
          <img
            key={icon}
            src={icon}
            alt=""
            className={cn("object-contain drop-shadow-[0_16px_18px_rgba(0,0,0,0.25)]", i === 1 ? "h-32 w-32" : "h-24 w-24", i === 0 && "-rotate-12", i === 2 && "rotate-12")}
          />
        ))}
      </div>
      <h1 className="mt-8 font-heading text-xl font-bold leading-[1.6]">{season ? `Hooaeg ${season} ootab` : "Veel pole tulemusi"}</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">Esimene tulemus paneb võidusõidu käima.</p>
      <Button size="lg" className="mt-8 w-full max-w-64" onClick={onPick}>
        Vali mäng
      </Button>
    </div>
  );
};
