import { useState } from "react";
import GroupSheet from "@/components/GroupSheet";
import { useGroup } from "@/contexts/GroupContext";
import AnimatedNumber from "@/components/AnimatedNumber";
import { useGames } from "@/contexts/GamesContext";
import { useViewSettings } from "@/contexts/ViewSettingsContext";
import { Icon } from "@/lib/icons";

/** Room the header takes at the top of a page; the pages pad their content by it. */
export const HEADER_SPACE = "calc(env(safe-area-inset-top) + 84px)";

/**
 * The titles stay where they are while the pages slide under them: they cross-fade and drift with the swipe.
 * Reads --p (0 = results, 1 = games) from the pager.
 */
const PageHeader = () => {
  const { games, loading, selectedSeason } = useGames();
  const { view } = useViewSettings();
  const { group } = useGroup();
  const [groupOpen, setGroupOpen] = useState(false);
  const sub = selectedSeason ? `Hooaeg ${selectedSeason}` : "Kõik hooajad";
  // the same count the list shows: every round of the season
  const rounds = games.reduce((sum, game) => {
    const player = game.players[0];
    if (!player) return sum;
    if (selectedSeason === null) return sum + player.scores.length;
    return sum + (player.scoreDates ?? []).filter((d) => d && new Date(d).getFullYear() === selectedSeason).length;
  }, 0);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30" style={{ height: "calc(env(safe-area-inset-top) + 118px)" }}>
      {/* the content melts away under the titles instead of being cut off */}
      <div
        aria-hidden
        className="absolute inset-0 backdrop-blur-[6px] [mask-image:linear-gradient(to_bottom,black_55%,transparent)] [-webkit-mask-image:linear-gradient(to_bottom,black_55%,transparent)]"
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-background/90 via-background/70 to-transparent" />

      <div
        className="page-title absolute left-5 right-5 will-change-transform"
        style={{
          top: "calc(env(safe-area-inset-top) + 18px)",
          opacity: "clamp(0, calc(1 - var(--p) * 2.2), 1)",
          transform: "translate3d(calc(var(--p) * -28px), 0, 0)",
        }}
      >
        {view === "overall" && !loading && (
          <>
            <h1 className="text-title-xl font-bold">Üldseis</h1>
            <div className="mt-1.5 flex items-center">
              <button
                type="button"
                onClick={() => setGroupOpen(true)}
                aria-label={`Grupp ${group.name}`}
                className="pointer-events-auto flex h-7 min-w-0 items-center gap-1 rounded-full bg-foreground/[0.07] px-2.5 text-caption font-semibold tap-nav"
              >
                <span className="truncate">{group.name}</span>
                <Icon name="ChevronDown" size={14} />
              </button>
            </div>
          </>
        )}
      </div>
      <div
        className="page-title absolute left-5 right-5 will-change-transform"
        style={{
          top: "calc(env(safe-area-inset-top) + 18px)",
          opacity: "clamp(0, calc(var(--p) * 2.2 - 1.2), 1)",
          transform: "translate3d(calc((1 - var(--p)) * 28px), 0, 0)",
        }}
      >
        {!loading && (
          <>
            <h1 className="text-title-xl font-bold">
              <span className="mr-2 inline-block">
                <AnimatedNumber value={rounds} duration={0.35} />
              </span>
              {rounds === 1 ? "mäng" : "mängu"}
            </h1>
            <p className="text-body-sm text-muted-foreground">{sub}</p>
          </>
        )}
      </div>

      <GroupSheet open={groupOpen} onOpenChange={setGroupOpen} />
    </div>
  );
};

export default PageHeader;
