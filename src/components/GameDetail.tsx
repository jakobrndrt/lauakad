import { useState } from "react";
import { useSheetFlight } from "@/hooks/useSheetFlight";
import { useNavigate } from "react-router-dom";
import { useGroup } from "@/contexts/GroupContext";
import { BookOpen, Calculator, MoreHorizontal, Pencil, Plus, Trash2, X } from "@/lib/icons";
import { motion } from "motion/react";
import { Button } from "./ui/button";
import { headerFill, type Sleeve } from "@/lib/sleeves";
import ScoreDrawer from "./ScoreDrawer";
import ConfirmSheet from "./ConfirmSheet";
import StoreSheet from "./StoreSheet";
import { Icon } from "@/lib/icons";
import { settleGuests, type Scores } from "./ResultPicker";
import { formatEstonianDate } from "@/lib/estonianDate";
import { BULK_LOAD_END } from "@/lib/season";
import { Drawer, DrawerContent, DrawerTitle } from "./ui/drawer";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { getArtSlug, getGameIcon, artFrame, ART_FRONT } from "@/lib/gameIcons";
import { getGameStats } from "@/lib/gameStats";
import { grainStyle } from "@/lib/grain";
import { gameQuestionLinks } from "@/lib/askClaude";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { getPlayerTextColor, getPlayerGradientStyle } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { fireWinConfetti } from "@/lib/confetti";
import { spring } from "@/lib/motion";
import { pointsLand } from "@/lib/landing";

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

/** When a round was played; rounds loaded in bulk have no real date. */
const roundDate = (game: Game, index: number) => {
  const raw = game.players[0]?.scoreDates?.[index];
  const date = raw ? new Date(raw) : null;
  if (!date || date < BULK_LOAD_END) return "enne okt 2025";
  const text = formatEstonianDate(date);
  return date.getFullYear() === new Date().getFullYear() ? text.replace(/ \d{4}$/, "") : text;
};

const roundScores = (game: Game, index: number): Scores =>
  Object.fromEntries(game.players.map((p) => [p.name, p.scores[index]]));

const roundWinners = (game: Game, index: number) => {
  const best = Math.max(...game.players.map((p) => p.scores[index]));
  return game.players.filter((p) => p.scores[index] === best).map((p) => p.name);
};

const roundTitle = (game: Game, index: number) => {
  const names = roundWinners(game, index).map(getDisplayName);
  const visitors = game.guestRounds?.[game.players[0]?.originalRoundIndices?.[index] ?? index];
  const withGuests = visitors?.length ? ` · külas ${visitors.join(", ")}` : "";
  if (names.length === game.players.length) return `Viik${withGuests}`;
  if (names.length === 1) return `${names[0]} võitis${withGuests}`;
  return `${names.slice(0, -1).join(", ")} ja ${names[names.length - 1]} võitsid${withGuests}`;
};

const GameDetail = ({ game, sleeve, coverUrl, fromBox, open: detailOpen, onOpenChange, onDelete, onToggleCountedInTotal, onAddScores, onDeleteRound, onUpdateRound }: GameDetailProps) => {
  const navigate = useNavigate();
  // viewers (read-only link) only look: no results, no edits, no settings
  const { canEdit } = useGroup();
  const [open, setOpen] = useState(false);
  const [scores, setScores] = useState<Scores>({});
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  // kept after closing, so the sheet does not blank out while it slides away
  const [editing, setEditing] = useState<{ round: number; title: string; scores: Scores } | null>(null);
  const [deleteRoundOpen, setDeleteRoundOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);

  const sheet = useSheetFlight(detailOpen, `[data-game-box="${game.id}"]`, fromBox);

  const sortedPlayers = [...game.players].sort((a, b) => b.total - a.total);
  const roundCount = sortedPlayers[0]?.scores.length || 0;
  const leads = roundCount > 0 && sortedPlayers[0].total > (sortedPlayers[1]?.total ?? 0);

  const handleSubmit = () => {
    // a visitor's place is worth points only to themselves; the group's points are ranked without them
    const final = settleGuests(game, scores);
    onAddScores(final);
    const own = Object.entries(final).filter(([name]) => game.players.some((p) => p.name === name));
    pointsLand(
      own
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([name, v]) => ({ name, label: `+${v}`, color: `hsl(var(--p-${getPlayerSlot(name)}-main))` })),
    );
    const best = Math.max(...own.map(([, v]) => v));
    const winner = own.find(([, v]) => v === best)?.[0];
    if (winner) fireWinConfetti(winner);
    setScores({});
    setOpen(false);
  };

  const handleRoundClick = (index: number) => {
    setEditing({
      round: getOriginalRoundNumber(game, index),
      title: `${roundDate(game, index)} · ${roundTitle(game, index)}`,
      scores: roundScores(game, index),
    });
    setEditDrawerOpen(true);
  };

  const handleEditSubmit = () => {
    if (!editing) return;
    onUpdateRound(editing.round, editing.scores);
    setEditDrawerOpen(false);
  };

  const stats = getGameStats(game);
  const icon = getGameIcon(game.name, game.iconUrl);
  const artSlug = getArtSlug(game.name);

  // A see-through tint of the header's text colour, so it works on light and dark boxes.
  const glass = { background: `${sleeve.ink}1f`, color: sleeve.ink };
  // Normal links (not window.open) give iOS the best chance to hand them to the Claude app.
  const links = gameQuestionLinks(game.name);
  const actionClass = "flex w-20 flex-col items-center gap-1.5 text-caption font-medium tap-nav";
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
            className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md tap-nav"
          >
            <X className="h-5 w-5" />
          </button>
          {canEdit && <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Mängu seaded"
              className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md tap-nav"
            >
              <MoreHorizontal className="h-5 w-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[10001] w-64 rounded-2xl p-1.5">
              <DropdownMenuCheckboxItem
                className="rounded-xl py-3 pl-9 text-body"
                checked={game.countedInTotal}
                onCheckedChange={() => onToggleCountedInTotal()}
              >
                Arvesta koondskooris
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="rounded-xl py-3 pl-9 text-body text-destructive focus:bg-destructive/10 focus:text-destructive"
                onSelect={onDelete}
              >
                <Trash2 className="absolute left-3 h-4 w-4" />
                Kustuta mäng
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>}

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
                  {artSlug ? (
                    <motion.div
                      initial={fromBox ? false : { scale: 0.6, y: 30, opacity: 0 }}
                      animate={{ scale: 1, y: 0, opacity: 1 }}
                      transition={spring.soft}
                    >
                      <img data-flight-target="icon" src={artFrame(artSlug, ART_FRONT)} alt="" draggable={false} className="h-56 w-56 object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.3)]" />
                    </motion.div>
                  ) : icon && (
                    <motion.img
                      data-flight-target="icon"
                      src={icon}
                      alt=""
                      className="h-52 w-52 object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.35)]"
                      initial={fromBox ? false : { scale: 0.6, y: 30, opacity: 0 }}
                      animate={{ scale: 1, y: 0, opacity: 1 }}
                      transition={spring.soft}
                    />
                  )}
                </div>
              )}

              <div className={cn("relative px-5 pb-5 text-center", coverUrl && "-mt-10")}>
                <DrawerTitle data-flight-target="title" className="font-heading text-title-xl leading-snug">{game.name}</DrawerTitle>
                <p className="mt-1 text-body-sm opacity-80">
                  {roundCount === 0
                    ? "Pole veel tulemusi"
                    : `${roundCount} ${roundCount === 1 ? "kord" : "korda"} · viimati ${stats.lastLabel === "Ammu" ? "enne okt 2025" : stats.lastLabel}`}
                </p>

                {canEdit && <Button
                  size="lg"
                  className="mt-4 w-full hover:opacity-90"
                  style={{ background: sleeve.ink, color: sleeve.paper }}
                  onClick={() => {
                    onOpenChange(false);
                    navigate(`/timer?game=${encodeURIComponent(game.id)}`);
                  }}
                >
                  Alusta mängu
                </Button>}
                <div className="mt-4 flex justify-center gap-6">
                  {canEdit && <button type="button" onClick={() => setOpen(true)} className={actionClass}>
                    <span className={actionIcon} style={glass}>
                      <Plus className="h-5 w-5" />
                    </span>
                    Lisa tulemus
                  </button>}
                  <button type="button" onClick={() => setShopOpen(true)} className={actionClass}>
                    <span className={actionIcon} style={glass}>
                      <Icon name="Search" size={20} />
                    </span>
                    Osta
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
                <>
                  <section className="grid grid-cols-4 rounded-[28px] bg-card/90 p-2 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl">
                    {sortedPlayers.map((player, i) => (
                      <div
                        key={player.name}
                        data-total={player.name}
                        className={cn("flex flex-col items-center gap-1 px-1 py-3", i === 0 && leads && "overflow-hidden rounded-[22px]")}
                        style={i === 0 && leads ? getPlayerGradientStyle(player.name) : undefined}
                      >
                        <span className={cn("font-score font-bold tracking-tight text-[26px] leading-none tabular-nums", getPlayerTextColor(player.name))}>{player.total}</span>
                        <span className={cn("max-w-full truncate text-caption font-semibold", getPlayerTextColor(player.name))}>{getDisplayName(player.name)}</span>
                      </div>
                    ))}
                  </section>

                  <ul className="mt-4 space-y-2">
                    {Array.from({ length: roundCount }, (_, i) => roundCount - 1 - i).map((index) => {
                      const winners = roundWinners(game, index);
                      const solo = winners.length === 1 ? winners[0] : null;
                      return (
                        <li key={getOriginalRoundNumber(game, index)}>
                          <button
                            type="button"
                            onClick={() => canEdit && handleRoundClick(index)}
                            disabled={!canEdit}
                            aria-label={`${canEdit ? "Muuda: " : ""}${roundDate(game, index)}, ${roundTitle(game, index)}`}
                            className={cn("flex min-h-[60px] w-full items-center gap-3 rounded-[22px] px-5 py-2 text-left tap-row", !solo && "bg-card/90")}
                            style={solo ? getPlayerGradientStyle(solo) : undefined}
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block text-caption text-foreground/55">{roundDate(game, index)}</span>
                              <span className={cn("block truncate text-body font-bold", solo && getPlayerTextColor(solo))}>{roundTitle(game, index)}</span>
                            </span>
                            {canEdit && <Pencil aria-hidden className="h-[18px] w-[18px] shrink-0 text-foreground/40" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}

            </div>
          </div>
        </DrawerContent>
      </Drawer>

      {editing && (
        <ScoreDrawer
          key={editing.round}
          open={editDrawerOpen}
          onOpenChange={setEditDrawerOpen}
          submitLabel="Salvesta"
          game={game}
          sleeve={sleeve}
          scores={editing.scores}
          onChange={(next) => setEditing({ ...editing, scores: next })}
          onSubmit={handleEditSubmit}
          onDelete={() => {
            setEditDrawerOpen(false);
            setDeleteRoundOpen(true);
          }}
        />
      )}

      <ScoreDrawer
        open={open}
        onOpenChange={setOpen}
        submitLabel="Lisa tulemus"
        allowGuests
        game={game}
        sleeve={sleeve}
        scores={scores}
        onChange={setScores}
        onSubmit={handleSubmit}
      />

      <StoreSheet open={shopOpen} onOpenChange={setShopOpen} game={game.name} />

      <ConfirmSheet
        open={deleteRoundOpen}
        onOpenChange={setDeleteRoundOpen}
        icon={icon}
        sleeve={sleeve}
        title="Kustutada tulemus?"
        confirmLabel="Kustuta tulemus"
        onConfirm={() => editing && onDeleteRound(editing.round)}
        cancelLabel="Jäta alles"
      >
        {editing?.title}
        <br />
        Seis arvutatakse ümber.
      </ConfirmSheet>
    </>
  );
};
export default GameDetail;
