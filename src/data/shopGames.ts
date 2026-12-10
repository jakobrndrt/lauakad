/** A hand-picked shelf of games worth buying, for the shop finder. Add one by adding an entry. */
export interface ShopGame {
  /** also what the shops are searched for */
  name: string;
  /** same name as in gameIcons.ts when we have a rendered picture of it */
  artName?: string;
  hue: number;
  tagline: string;
  players: string;
  minutes: string;
  /** one friendly sentence on what you do */
  about: string;
  /** why it is fun */
  why: string;
}

export const SHOP_GAMES: ShopGame[] = [
  { name: "Catan", artName: "Catan", hue: 28, tagline: "Ehita, kaubelda, võida", players: "3–4", minutes: "60–90", about: "Ehitad saarele külasid ja teid ning teenid ressursse täringuheitega.", why: "Kauplemine ja läbirääkimine hoiab kõik laua ümber elus." },
  { name: "Carcassonne", artName: "Carcassone", hue: 130, tagline: "Pane maastik kokku", players: "2–5", minutes: "30–45", about: "Tõmbad plaadi, paned selle kaardile ja asetad oma mehikese teele, linna või põllule.", why: "Reeglid selged kolme minutiga, aga koht valida on alati keeruline." },
  { name: "Azul", artName: "Azul", hue: 205, tagline: "Plaadid nagu pisikesed kunstiteosed", players: "2–4", minutes: "30–45", about: "Valid värvilisi plaate ja ladestad need oma seinale mustriks.", why: "Kaunis, rahulik ja siiski natuke kaval: teise mängija plaate võib ära näpata." },
  { name: "Splendor", artName: "Splendor", hue: 265, tagline: "Kogu kalliskive, ehita impeerium", players: "2–4", minutes: "30", about: "Kogud kalliskivide žetoone ja ostad nendega kaarte, mis annavad sulle järjest rohkem.", why: "Kiire, rahulik võidujooks, kus iga käik tundub tasuv." },
  { name: "7 Wonders", artName: "7 Wonders", hue: 45, tagline: "Ehita iidne tsivilisatsioon", players: "3–7", minutes: "30", about: "Kõik valivad korraga kaardi ja annavad ülejäänud naabrile edasi.", why: "Suur mäng väikese ajaga, ka seitsmekesi." },
  { name: "Stone Age", artName: "Stone Age", hue: 18, tagline: "Kiviaja küla ehitamine", players: "2–4", minutes: "60–90", about: "Saadad oma inimesed jahti, metsa ja põldudele ning ehitad küla.", why: "Täringud toovad juhust, plaan hoiab sind siiski juhis." },
  { name: "Wingspan", artName: "Tiivulised", hue: 175, tagline: "Linnud ja nende pesad", players: "1–5", minutes: "40–70", about: "Kogud oma elupaikadesse linde, kes annavad sulle toitu, mune ja punkte.", why: "Kaunid illustratsioonid ja rahulik, aga sügav mäng." },
  { name: "Ticket to Ride", hue: 355, tagline: "Rongiga üle kaardi", players: "2–5", minutes: "45–60", about: "Kogud vaguneid ja ehitad rongiteed linnade vahele, et täita salajasi marsruute.", why: "Esimene mäng, mida selgitada pole peaaegu vaja." },
  { name: "Codenames", hue: 195, tagline: "Üks sõna, mitu vihjet", players: "4–8", minutes: "15", about: "Kaks tiimi, kus vihjeandja ütleb ühe sõna ja teised arvavad õiged kaardid.", why: "Suurepärane seltskonnamäng ja naerukohad on garanteeritud." },
  { name: "Dixit", hue: 300, tagline: "Pildid räägivad lugu", players: "3–6", minutes: "30", about: "Räägid lause oma pildi kohta ja teised proovivad arvata, milline see on.", why: "Loov ja soe, sobib ka neile, kes ei armasta strateegiat." },
  { name: "Kingdomino", hue: 95, tagline: "Domino kuningriigi ehitamiseks", players: "2–4", minutes: "15–20", about: "Valid dominoplaate ja ehitad oma 5×5 kuningriigi, mis annab punkte.", why: "Kiire, lihtne ja sobib lastega." },
  { name: "Uno", artName: "Uno", hue: 5, tagline: "Klassikaline kaardimäng", players: "2–10", minutes: "15–30", about: "Mängi kaart sama värvi või numbriga ja ole esimene, kes kaartidest vabaneb.", why: "Selgitada pole midagi, naerda saab alati." },
];
