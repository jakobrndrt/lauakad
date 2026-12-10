import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icon } from "@/lib/icons";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { PRIMARY_STORE, STORES, anyShopUrl } from "@/lib/stores";
import { BRAIN_GAMES_PRODUCTS, SHOP_GAMES, euro, type ShopGame } from "@/data/shopGames";
import { ART_FRONT, artFrame } from "@/lib/gameIcons";
import { spring, stagger } from "@/lib/motion";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** open straight on this game (by name): its explainer if we know it, else just the shops */
  game?: string;
  /** names of the games the group already has */
  owned?: string[];
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const matches = (g: ShopGame, name: string) => same(g.name, name) || (g.aliases ?? []).some((a) => same(a, name));
const picture = (g: ShopGame) => artFrame(g.art, ART_FRONT);

const Art = ({ game, size }: { game: ShopGame; size: number }) => (
  <img src={picture(game)} alt="" draggable={false} width={size} height={size} className="object-contain drop-shadow-[0_10px_12px_rgba(0,0,0,0.25)]" style={{ width: size, height: size }} />
);

const row = "flex items-center gap-3 rounded-[22px] p-3 tap-row";

const Detail = ({ game, onBack }: { game: ShopGame; onBack?: () => void }) => (
  <motion.div key="detail" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={spring.soft}>
    {onBack && (
      <button type="button" onClick={onBack} aria-label="Tagasi" className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-foreground/[0.07] tap-nav">
        <Icon name="ArrowLeft" size={20} />
      </button>
    )}
    <div className="text-center">
      <motion.div initial={{ scale: 0.7, y: 16, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} transition={spring.bouncy} className="mx-auto flex w-fit">
        <Art game={game} size={132} />
      </motion.div>
      <DrawerTitle className="mt-2 font-heading text-title-xl font-bold leading-snug">{game.name}</DrawerTitle>
      <p className="mt-0.5 text-body-sm text-muted-foreground">{game.tagline}</p>
      <div className="mt-3 flex justify-center gap-2 text-body-sm font-medium">
        <span className="rounded-full bg-foreground/[0.07] px-3 py-1">{game.players} mängijat</span>
        <span className="rounded-full bg-foreground/[0.07] px-3 py-1">{game.minutes} min</span>
        <span className="rounded-full bg-foreground/[0.07] px-3 py-1">{game.age}</span>
      </div>
    </div>

    <div className="mt-5 rounded-[22px] bg-card p-4 text-body leading-relaxed shadow-[0_8px_22px_-14px_rgba(60,35,15,0.5)]">
      <p>{game.about}</p>
      <p className="mt-2 text-muted-foreground">{game.why}</p>
    </div>
    <Shops query={game.name} href={BRAIN_GAMES_PRODUCTS + game.product} price={game.price} />
  </motion.div>
);

/** Only the shops, for a game we have no explainer for. */
const Shops = ({ query, href, price }: { query: string; href?: string; price?: number }) => (
  <div className="mt-4">
    <a
      href={href ?? PRIMARY_STORE.url(query)}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-center gap-2 rounded-[22px] bg-foreground px-4 py-4 text-body font-semibold text-background tap-row"
    >
      Osta {PRIMARY_STORE.name}ist{price !== undefined && ` · ${euro(price)}`}
      <Icon name="ArrowRight" size={20} />
    </a>
    {price !== undefined && <p className="mt-2 text-center text-caption text-muted-foreground">Hind Brain Gamesi lehelt 10. dets 2026, see võib muutuda</p>}
    <p className="mb-2 mt-4 px-1 text-body-sm font-medium text-muted-foreground">Või vaata ka</p>
    <div className="flex flex-wrap gap-2">
      {STORES.map((store) => (
        <a key={store.id} href={store.url(query)} target="_blank" rel="noopener noreferrer" className="rounded-full bg-foreground/[0.07] px-4 py-2 text-body-sm font-medium tap-row">
          {store.name}
        </a>
      ))}
      <a href={anyShopUrl(query)} target="_blank" rel="noopener noreferrer" className="rounded-full bg-foreground/[0.07] px-4 py-2 text-body-sm font-medium tap-row">
        Kogu veeb
      </a>
    </div>
  </div>
);

/** Browse games worth buying; tap one for a quick explainer and where to get it. Brain Games comes first. */
const StoreSheet = ({ open, onOpenChange, game, owned = [] }: Props) => {
  const [picked, setPicked] = useState<ShopGame | null>(null);
  const [custom, setCustom] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  // start from the requested game every time the sheet opens
  useEffect(() => {
    if (!open) return;
    setFilter("");
    const known = game ? SHOP_GAMES.find((g) => matches(g, game)) : undefined;
    setPicked(known ?? null);
    setCustom(game && !known ? game : null);
  }, [open, game]);

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return f ? SHOP_GAMES.filter((g) => g.name.toLowerCase().includes(f) || g.tagline.toLowerCase().includes(f)) : SHOP_GAMES;
  }, [filter]);
  const has = (g: ShopGame) => owned.some((n) => matches(g, n));
  // came in through a game: no list to go back to
  const entered = Boolean(game);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="inset-x-0 bottom-0 h-[92dvh] rounded-b-none rounded-t-[32px]" style={{ background: "hsl(var(--background))" }} aria-describedby={undefined}>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-10 pt-6">
          <AnimatePresence mode="wait" initial={false}>
            {picked ? (
              <Detail key={picked.name} game={picked} onBack={entered ? undefined : () => setPicked(null)} />
            ) : custom ? (
              <motion.div key="custom" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <DrawerTitle className="text-center font-heading text-title font-bold">{custom}</DrawerTitle>
                <p className="mt-1 text-center text-body-sm text-muted-foreground">Kust osta?</p>
                <Shops query={custom} />
              </motion.div>
            ) : (
              <motion.div key="list" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={spring.soft}>
                <DrawerTitle className="font-heading text-title-xl font-bold">Leia uus mäng</DrawerTitle>
                <p className="mt-0.5 text-body-sm text-muted-foreground">Puuduta mängu, siis näed ülevaadet ja kust osta</p>
                <label className="mt-4 flex items-center gap-2 rounded-[20px] bg-foreground/[0.07] px-4 py-3">
                  <Icon name="Search" size={20} className="shrink-0 text-muted-foreground" />
                  <input
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Otsi mängu"
                    autoCapitalize="words"
                    autoCorrect="off"
                    className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground"
                  />
                </label>
                <ul className="mt-4 grid grid-cols-2 gap-3">
                  {shown.map((g, i) => (
                    <motion.li key={g.name} className="h-full" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.gentle, delay: Math.min(i, 6) * stagger }}>
                      <button
                        type="button"
                        onClick={() => setPicked(g)}
                        className={`${row} relative h-full w-full flex-col justify-start gap-1 overflow-hidden bg-card py-4 shadow-[0_8px_22px_-14px_rgba(60,35,15,0.5)]`}
                      >
                        <span aria-hidden className="absolute inset-x-0 top-0 h-20 opacity-25" style={{ background: `radial-gradient(circle at 50% 100%, hsl(${g.hue} 80% 60%), transparent 70%)` }} />
                        <span className="relative flex"><Art game={g} size={88} /></span>
                        <span className="relative text-body font-semibold leading-tight">{g.name}</span>
                        <span className="relative text-caption text-muted-foreground">{euro(g.price)} · {g.players} mängijat</span>
                        {has(g) && <span className="relative rounded-full bg-foreground/[0.08] px-2 py-0.5 text-caption font-medium">Teil on</span>}
                      </button>
                    </motion.li>
                  ))}
                </ul>
                {shown.length === 0 && (
                  <div className="mt-6 text-center">
                    <p className="text-body-sm text-muted-foreground">Seda mängu siin pole, aga poodidest võid otsida.</p>
                    <Shops query={filter.trim()} />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default StoreSheet;
