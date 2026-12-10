/**
 * Estonian online shops where a board game can be found.
 * `direct` shops have their own search address. The others are searched through Google's
 * `site:` filter, which still lands on the right shop if its own address ever changes.
 * Adding a shop is one line here.
 */
export interface Store {
  id: string;
  name: string;
  /** one short line under the name */
  blurb: string;
  /** colour of the round badge, from the app's player palette */
  hue: number;
  url: (query: string) => string;
}

const q = encodeURIComponent;
const site = (domain: string) => (query: string) => `https://www.google.com/search?q=${q(`site:${domain} ${query}`)}`;

export const PRIMARY_STORE: Store = {
  id: "brain-games",
  name: "Brain Games",
  blurb: "brain-games.ee",
  hue: 14,
  url: (s) => `https://www.brain-games.ee/search?q=${q(s)}`,
};

/** The other shops, shown smaller under the main one. */
export const STORES: Store[] = [
  { id: "hinnavaatlus", name: "Hinnavaatlus", blurb: "Võrdleb kõikide poodide hindu", hue: 28, url: (s) => `https://www.hinnavaatlus.ee/search/?q=${q(s)}` },
  { id: "lauamangud", name: "Lauamängud.ee", blurb: "Lauamängude eripood", hue: 160, url: site("lauamangud.ee") },
  { id: "kaardimaailm", name: "Kaardimaailm", blurb: "Kaardid ja lauamängud", hue: 350, url: site("kaardimaailm.ee") },
  { id: "kingiruum", name: "Kingiruum", blurb: "Mängud kingiks", hue: 265, url: site("kingiruum.ee") },
  { id: "kaup24", name: "Kaup24", blurb: "Suur valik, kiire kohaletoimetus", hue: 205, url: (s) => `https://kaup24.ee/et/search?q=${q(s)}` },
];

/** When none of the shops has it: search the whole Estonian web. */
export const anyShopUrl = (query: string) => `https://www.google.com/search?q=${q(`${query} lauamäng osta`)}&hl=et&gl=ee`;
