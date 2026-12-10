import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Icon } from "@/lib/icons";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { STORES, anyShopUrl } from "@/lib/stores";
import { spring, stagger } from "@/lib/motion";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** a game to look for; empty lets the person type one */
  game?: string;
  /** the game's art, shown big above the shops */
  icon?: string;
}

/** Where to buy a board game: type or arrive with a name, then jump to a shop's search results. */
const StoreSheet = ({ open, onOpenChange, game = "", icon }: Props) => {
  const [query, setQuery] = useState(game);
  useEffect(() => {
    if (open) setQuery(game);
  }, [open, game]);

  const text = query.trim();
  const rows = text ? STORES : [];

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        className="inset-x-0 bottom-0 max-h-[92dvh] rounded-b-none rounded-t-[32px]"
        style={{ background: "hsl(var(--background))" }}
        aria-describedby={undefined}
      >
        <div className="overflow-y-auto overscroll-contain px-4 pb-8 pt-6">
          <div className="text-center">
            {icon ? (
              <img src={icon} alt="" className="mx-auto mb-2 h-20 w-20 object-contain drop-shadow-lg" />
            ) : (
              <motion.div
                initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={spring.bouncy}
                className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-[22px] bg-card shadow-[0_10px_24px_-10px_rgba(60,35,15,0.5)]"
              >
                <Icon name="Dices" size={36} />
              </motion.div>
            )}
            <DrawerTitle className="font-heading text-title font-bold">{game ? "Kust osta?" : "Leia uus mäng"}</DrawerTitle>
            <p className="mt-1 text-body-sm text-muted-foreground">Eesti poed, ühe puudutusega otsingusse</p>
          </div>

          <label className="mt-5 flex items-center gap-2 rounded-[20px] bg-foreground/[0.07] px-4 py-3">
            <Icon name="Search" size={20} className="shrink-0 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Mängu nimi, nt Catan"
              enterKeyHint="search"
              autoCapitalize="words"
              autoCorrect="off"
              className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground"
            />
          </label>

          <ul className="mt-4 flex flex-col gap-2">
            {rows.map((store, i) => (
              <motion.li
                key={store.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...spring.gentle, delay: Math.min(i, 6) * stagger }}
              >
                <a
                  href={store.url(text)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-[22px] bg-card p-3 shadow-[0_8px_22px_-14px_rgba(60,35,15,0.5)] tap-row"
                >
                  <span
                    aria-hidden
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-heading text-body font-bold text-white"
                    style={{ background: `hsl(${store.hue} 70% 55%)` }}
                  >
                    {store.name[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-semibold">{store.name}</span>
                    <span className="block truncate text-body-sm text-muted-foreground">{store.blurb}</span>
                  </span>
                  <Icon name="ArrowRight" size={20} className="shrink-0 text-muted-foreground" />
                </a>
              </motion.li>
            ))}
          </ul>

          {text ? (
            <a
              href={anyShopUrl(text)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 block rounded-[22px] bg-foreground/[0.07] px-4 py-3 text-center text-body font-medium tap-row"
            >
              Otsi kogu veebist
            </a>
          ) : (
            <p className="mt-6 text-center text-body-sm text-muted-foreground">Kirjuta mängu nimi, siis näed poode.</p>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default StoreSheet;
