import { forwardRef, type CSSProperties } from "react";
import { grainStyle } from "@/lib/grain";
import { getGameIcon } from "@/lib/gameIcons";
import { getPlayerMainColor, getPlayerVividStyle, isLightPlayerColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import type { Slide } from "@/lib/wrap";
import { cn } from "@/lib/utils";

export type CardSlide = Extract<Slide, { kind: "card" }>;

/** The card is drawn at this fixed size and scaled to fit the screen, so the saved picture is always the same. */
export const CARD_W = 1080;
export const CARD_H = 1350;

const TILTS = [-9, 6, -5, 8, -7];

/** "Kes täna võitis": one picture to send to the group chat after a game night. */
const NightCard = forwardRef<HTMLDivElement, { slide: CardSlide }>(({ slide }, ref) => {
  const lead = slide.winners[0];
  const wash = (name: string, at: string, alpha: number) =>
    `radial-gradient(ellipse 80% 50% at ${at}, ${getPlayerMainColor(name).replace(")", ` / ${alpha})`)} 0%, transparent 75%)`;
  const king = slide.winners.map(getDisplayName).join(" & ");
  const kingSize = king.length > 14 ? 96 : king.length > 9 ? 124 : 150;
  const style: CSSProperties = {
    width: CARD_W,
    height: CARD_H,
    background: `${lead ? wash(lead, "50% 0%", 0.28) + "," : ""}${lead ? wash(lead, "100% 100%", 0.12) + "," : ""} hsl(var(--background))`,
  };
  const pictures = slide.games.slice(0, 5);

  return (
    <div ref={ref} className="relative overflow-hidden text-foreground" style={style}>
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] mix-blend-multiply" style={grainStyle} />
      <div className="relative flex h-full flex-col px-[84px] pb-[64px] pt-[84px]">
        <div className="flex items-baseline justify-between">
          <p className="text-[30px] font-semibold uppercase tracking-[0.2em] opacity-65">Mänguõhtu</p>
          <p className="font-score text-[40px] font-bold">{slide.title}</p>
        </div>

        <div className="mt-[56px]">
          <p className="text-[34px] font-semibold uppercase tracking-[0.18em] opacity-70">{slide.winners.length > 1 ? "Õhtu kuningad" : "Õhtu kuningas"}</p>
          <h1 className="mt-5 leading-[1.15]">
            {lead && (
              <span
                className="inline-block break-words bg-clip-text font-score font-bold text-transparent"
                style={{ ...getPlayerVividStyle(lead), WebkitBackgroundClip: "text", backgroundClip: "text", fontSize: kingSize }}
              >
                {king}
              </span>
            )}
          </h1>
          <p className="mt-4 text-[38px] font-medium opacity-80">
            <span className="font-score font-bold">{slide.wins}</span> {slide.wins === 1 ? "võit" : "võitu"} {slide.plays}-st mängust
          </p>
        </div>

        <div className="my-[20px] flex flex-1 items-center justify-center gap-2">
          {pictures.map((g, i) => {
            const src = getGameIcon(g);
            return src ? (
              <img
                key={g}
                src={src}
                alt=""
                crossOrigin="anonymous"
                className="object-contain drop-shadow-[0_22px_26px_rgba(60,40,20,0.22)]"
                style={{ width: pictures.length > 3 ? 215 : 260, height: pictures.length > 3 ? 215 : 260, transform: `rotate(${TILTS[i]}deg) translateY(${i % 2 ? 18 : -10}px)` }}
              />
            ) : null;
          })}
        </div>

        <div className="flex flex-col gap-[14px]">
          {slide.rows.map((row, i) => (
            <div
              key={row.name}
              className={cn("flex items-center justify-between rounded-[40px] px-[40px]", isLightPlayerColor(row.name) ? "text-[#2a1b12]" : "text-white")}
              style={{ ...getPlayerVividStyle(row.name), height: i === 0 ? 112 : 96 }}
            >
              <span className="flex items-center gap-6">
                <span className="w-[44px] font-score text-[36px] font-bold opacity-70">{i + 1}</span>
                <span className="text-[40px] font-bold">{getDisplayName(row.name)}</span>
              </span>
              <span className="font-score text-[56px] font-bold leading-none">
                {row.value}
                <span className="ml-2 text-[30px] opacity-70">{row.unit}</span>
              </span>
            </div>
          ))}
        </div>

        <p className="mt-[40px] text-center text-[28px] font-semibold tracking-[0.06em] opacity-50">lauakad.ee</p>
      </div>
    </div>
  );
});
NightCard.displayName = "NightCard";

export default NightCard;
