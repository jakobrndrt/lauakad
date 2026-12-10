/**
 * The shelf in the shop finder: games from brain-games.ee, with the real product page and the price
 * listed there on 10 Dec 2026 (prices change, so the sheet says so). Add a game by adding an entry,
 * and a 3D picture by adding a recipe in art/games.py.
 */
export interface ShopGame {
  name: string;
  /** folder in public/art with the rendered picture */
  art: string;
  /** other names the group may have saved it under, so "Teil on" still matches */
  aliases?: string[];
  hue: number;
  tagline: string;
  players: string;
  minutes: string;
  age: string;
  /** what you do, in a sentence */
  about: string;
  /** why it is fun */
  why: string;
  /** page on brain-games.ee, after /products/ */
  product: string;
  /** euro, as listed */
  price: number;
}

export const BRAIN_GAMES_PRODUCTS = "https://www.brain-games.ee/products/";

export const SHOP_GAMES: ShopGame[] = [
  { name: "CATAN", art: "catan", aliases: ["Catan"], hue: 28, tagline: "Ehita, kaubelda, võida", players: "3–4", minutes: "75", age: "10+", about: "Teenid ressursse täringuheitega, kauplened teistega ning ehitad teid, asulaid ja linnu, kuni jõuad 10 punktini.", why: "Kauplemine ja läbirääkimine hoiab kõik laua ümber elus.", product: "catan-2025", price: 44.99 },
  { name: "Carcassonne", art: "carcassonne", aliases: ["Carcassone"], hue: 220, tagline: "Pane maastik kokku", players: "2–5", minutes: "40", age: "7+", about: "Tõmbad ruudukujulise plaadi, ehitad sellega linnu, teid, põlde ja kloostreid ning paned oma mehikese neid vallutama.", why: "Reeglid selged kolme minutiga, aga koht valida on alati keeruline.", product: "carcassonne", price: 29.99 },
  { name: "Tiivulised", art: "tiivulised", aliases: ["Wingspan"], hue: 200, tagline: "Linnud ja nende elupaigad", players: "1–5", minutes: "60", age: "10+", about: "Meelitad oma kaitsealale linde, kes koguvad toitu, munevad mune või toovad kaarte.", why: "Kaunid linnud ja rahulik, aga sügav mäng.", product: "tiivulised", price: 59.99 },
  { name: "Metsas", art: "metsas", hue: 100, tagline: "Kasvata oma mets", players: "2–5", minutes: "60", age: "10+", about: "Mängid kaarte, mis lisavad metsa puid, taimi ja loomi, ning ühendad need punktideks või lisakäikudeks.", why: "Mõtlik ja kaunis kaardimäng, kus mets kasvab sinu silme all.", product: "metsas", price: 31.99 },
  { name: "Codenames Duet", art: "codenames-duet", hue: 180, tagline: "Kahekesi salaagentidena", players: "2–4", minutes: "30", age: "11+", about: "Annad partnerile ühe sõnaga vihje, et ta leiaks 5×5 ruudustikust teie salaagendid, ja vastupidi.", why: "Võidate või kaotate koos, ideaalne kahele.", product: "codenames-duet", price: 22.99 },
  { name: "The Mind", art: "the-mind", hue: 255, tagline: "Mängige kaardid õiges järjekorras", players: "2–4", minutes: "20", age: "8+", about: "Koostöömäng: kõik mängivad oma kaardid keskele kasvavas järjekorras, ilma rääkimata ega märku andmata.", why: "Imelik ja põnev tunne, kui kõik tunnevad ühe ja sama hetke ära.", product: "the-mind", price: 13.5 },
  { name: "Saboteur", art: "saboteur", hue: 90, tagline: "Kaevurid vs sabotöörid", players: "3–10", minutes: "30", age: "8+", about: "Kaevurid ehitavad tunnelit kulla poole, salajased sabotöörid aga takistavad neid tegevuskaartidega.", why: "Keegi pole päris see, kes ta väidab olevat, ja see on alati naljakas.", product: "saboteur", price: 13.5 },
  { name: "6. võtab!", art: "6-votab", aliases: ["6 nimmt!", "6 Nimmt"], hue: 14, tagline: "Väldi kuuendat kaarti", players: "2–10", minutes: "45", age: "10+", about: "Paned kaardi ritta, aga kui see on rea kuues, pead kogu rea karistuspunktidena endale võtma.", why: "Kiire ja kaval, sobib suurele seltskonnale.", product: "6-votab", price: 13.5 },
  { name: "Outfoxed", art: "outfoxed", hue: 18, tagline: "Leia rebasest varas", players: "2–4", minutes: "20", age: "5+", about: "Koostöömäng: liigute laual, kogu vihjeid ja kontrolli kahtlusaluseid, enne kui rebane pirukaga põgeneb.", why: "Sobib kõige väiksematele detektiividele.", product: "outfoxed", price: 25.99 },
  { name: "Halli Galli", art: "halli-galli", hue: 140, tagline: "Helista kellale õigel hetkel", players: "2–6", minutes: "15", age: "6+", about: "Keerad kaarte lauale ja kui on näha täpselt viis ühesugust puuvilja, löö kellale kõigist kiiremini.", why: "Kiire reaktsioon ja palju naeru.", product: "halli-galli", price: 16.99 },
  { name: "Mmm juust!", art: "mmm-juust", hue: 30, tagline: "Kogu juustuauke, väldi hiirelõksu", players: "2–6", minutes: "15", age: "6+", about: "Kogud juustuauke, aga mida rohkem auke, seda tõenäolisemalt peidab kaart hiirelõksu.", why: "Ennustad, riskid ja loodad õnne peale.", product: "mmm-juust", price: 8.95 },
  { name: "Who Did It?", art: "who-did-it", hue: 320, tagline: "Kes tegi sodi?", players: "3–6", minutes: "15", age: "6+", about: "Mängid kiiresti õige loomakaardi ja veeretad lemmiklooma tehtud sodi kellegi teise kaela.", why: "Kiire, rumal ja väga naljakas.", product: "who-did-it", price: 13.5 },
  { name: "Qork", art: "qork", hue: 205, tagline: "Korgid kiiresti topsi alt ära", players: "3–8", minutes: "15", age: "8+", about: "Üks heidab täringuid, teised peavad oma korgid kiiresti topsi alt päästma, kui tulevad paarid või seitse.", why: "Liiga vara või liiga hilja maksab punkte, süda põksub.", product: "qork", price: 24.99 },
  { name: "Hues and Cues", art: "hues-and-cues", hue: 330, tagline: "Kirjelda värvi kahe sõnaga", players: "3–10", minutes: "30", age: "8+", about: "Annad ühe- või kahesõnalise vihje, et teised leiaksid 480 värvitooni seast sinu värvi.", why: "Kõik näevad värve erinevalt ja see teeb vestlused lõbusaks.", product: "hues-and-cues", price: 29.99 },
  { name: "Dobble K-Pop: Demon Hunters", art: "dobble", aliases: ["Dobble"], hue: 270, tagline: "Leia ühine pilt", players: "2–8", minutes: "15", age: "6+", about: "Kahel kaardil on alati täpselt üks ühine pilt, ja see tuleb leida kõigist kiiremini.", why: "Kiire vaatlusmäng, sobib kogu perele.", product: "dobble-k-pop-demon-hunters", price: 17.99 },
  { name: "Got Five!", art: "got-five", hue: 45, tagline: "Arva oma peidetud numbrid", players: "2–4", minutes: "15", age: "8+", about: "Sa ei näe oma viit numbrit, kuid saad need teada teiste plaatidest, küsimustest ja oma märkmetest.", why: "Nutikas arutlusmäng, mis mahub taskusse.", product: "got-five", price: 25.99 },
  { name: "Courtisans", art: "courtisans", hue: 310, tagline: "Intriig kuninganna pidusöögil", players: "2–5", minutes: "20", age: "8+", about: "Mõjutad aadliperesid ja üllatad vastaseid, paludes igal käigul välja kolm kaarti.", why: "Kiire kaardimäng, kus plaan ja kavalus loevad.", product: "courtisans", price: 19.99 },
  { name: "Magic Keys", art: "magic-keys", hue: 175, tagline: "Võta aardekirstust vääriskive", players: "2–4", minutes: "15", age: "6+", about: "Veeretad täringuid, proovid võtmeid aardekirstule ja võidad võtme värvi vääriskive.", why: "Hoia silm peal, et su täringud magama ei jääks.", product: "magic-keys", price: 27.99 },
  { name: "Tähelepanelik päkapikk", art: "pakapikk", hue: 10, tagline: "Otsi päkapikke", players: "1–6", minutes: "10", age: "4+", about: "Otsid ja sorteerid 48 päkapikku vastavalt ülesandele, igas voorus saad punkte.", why: "Hea lastele, kes tahavad kiirelt otsida ja võrrelda.", product: "tahelepanelik-pakapikk", price: 17.95 },
];

export const euro = (n: number) => `€${n.toFixed(2).replace(".", ",")}`;
