// The demo: the real Lauakad screens, rebuilt in plain DOM. Same colours, boxes, result sheet, tiles and game night story as the app.
const BASE = import.meta.env.BASE_URL;
const ART = `${BASE}app/art`;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------ data (colours copied from src/lib/playerColors.ts) */
const PRESETS = {
  blue: { main: "214 85% 45%", bg: "214 100% 97%", accents: ["250 60% 52%", "175 70% 40%", "195 80% 48%", "220 75% 45%", "240 50% 55%"], confetti: ["#2563eb", "#3b82f6", "#60a5fa"] },
  pink: { main: "344 95% 77%", bg: "344 100% 97%", accents: ["280 60% 65%", "20 80% 72%", "335 80% 65%", "300 55% 70%", "350 90% 75%"], confetti: ["#ec4899", "#f472b6", "#f9a8d4"] },
  yellow: { main: "45 85% 45%", bg: "45 100% 96%", accents: ["15 75% 48%", "85 55% 42%", "42 90% 45%", "30 85% 52%", "55 70% 48%"], confetti: ["#ca8a04", "#eab308", "#facc15"] },
  red: { main: "0 70% 45%", bg: "0 100% 97%", accents: ["340 75% 50%", "30 90% 58%", "10 80% 55%", "355 65% 48%", "20 85% 60%"], confetti: ["#b91c1c", "#dc2626", "#ef4444"] },
};
const PLAYERS = [
  { id: "kaspar", name: "Kaspar", c: PRESETS.blue },
  { id: "mari", name: "Mari", c: PRESETS.pink, light: true },
  { id: "liisa", name: "Liisa", c: PRESETS.yellow },
  { id: "jaan", name: "Jaan", c: PRESETS.red },
];
const byId = Object.fromEntries(PLAYERS.map((p) => [p.id, p]));
// a season in progress: every game has its own history, and tonight four games have already been played
const GAMES = [
  { id: "saboteur", name: "Saboteur", rounds: 9, totals: { kaspar: 28, mari: 25, liisa: 22, jaan: 15 }, hist: [["täna", "kaspar"], ["6. dets", "mari"], ["29. nov", "kaspar"], ["22. nov", "liisa"]] },
  { id: "outfoxed", name: "Outfoxed", rounds: 7, totals: { kaspar: 20, mari: 22, liisa: 12, jaan: 16 }, hist: [["täna", "mari"], ["6. dets", "jaan"], ["29. nov", "mari"], ["15. nov", "kaspar"]] },
  { id: "mmm-juust", name: "Mmm! Juust", rounds: 5, totals: { kaspar: 12, mari: 14, liisa: 17, jaan: 7 }, hist: [["täna", "liisa"], ["29. nov", "liisa"], ["22. nov", "mari"], ["8. nov", "kaspar"]] },
  { id: "dobble", name: "Dobble", rounds: 8, totals: { kaspar: 26, mari: 15, liisa: 22, jaan: 17 }, hist: [["täna", "kaspar"], ["6. dets", "liisa"], ["29. nov", "kaspar"], ["22. nov", "jaan"]] },
  { id: "the-mind", name: "The Mind", rounds: 3, totals: { kaspar: 9, mari: 6, liisa: 4, jaan: 11 }, hist: [["6. dets", "jaan"], ["15. nov", "kaspar"], ["8. nov", "mari"]] },
];
const leaderOf = (g) => PLAYERS.reduce((a, p) => (g.totals[p.id] > g.totals[a.id] ? p : a), PLAYERS[0]);
// tonight, in order
const SEED_PLAYS = [
  { game: "saboteur", places: { kaspar: 1, mari: 2, liisa: 3, jaan: 4 } },
  { game: "outfoxed", places: { mari: 1, kaspar: 2, jaan: 3, liisa: 4 } },
  { game: "mmm-juust", places: { liisa: 1, mari: 2, kaspar: 3, jaan: 4 } },
  { game: "dobble", places: { kaspar: 1, liisa: 2, jaan: 3, mari: 4 } },
];
const POINTS = { 1: 4, 2: 3, 3: 2, 4: 1 };
const MONTHS = ["jaanuar", "veebruar", "märts", "aprill", "mai", "juuni", "juuli", "august", "september", "oktoober", "november", "detsember"];

const hsl = (v, a) => (a === undefined ? `hsl(${v})` : `hsl(${v} / ${a})`);
// the app's soft colour cloud on a player's tile or row
const gradient = (c) => {
  const [a0, a1, a2, a3, a4] = c.accents;
  return `radial-gradient(ellipse 90% 110% at 85% 50%, ${hsl(c.main, 0.35)} 0%, transparent 70%),
    radial-gradient(ellipse 100% 80% at 5% 90%, ${hsl(a0, 0.25)} 0%, transparent 70%),
    radial-gradient(ellipse 85% 90% at 90% 10%, ${hsl(a1, 0.22)} 0%, transparent 65%),
    radial-gradient(ellipse 70% 80% at 75% 60%, ${hsl(a2, 0.15)} 0%, transparent 65%),
    radial-gradient(ellipse 90% 60% at 35% 15%, ${hsl(a3, 0.12)} 0%, transparent 70%),
    radial-gradient(ellipse 60% 70% at 55% 75%, ${hsl(a4, 0.1)} 0%, transparent 60%), ${hsl(c.bg)}`;
};
const vivid = (c) => {
  const [a0, a1, a2] = c.accents;
  return `radial-gradient(ellipse 80% 60% at 15% 10%, ${hsl(a1, 0.85)} 0%, transparent 70%),
    radial-gradient(ellipse 90% 70% at 90% 95%, ${hsl(a0, 0.9)} 0%, transparent 70%),
    radial-gradient(ellipse 70% 60% at 80% 30%, ${hsl(a2, 0.6)} 0%, transparent 70%), ${hsl(c.main)}`;
};
// the sand colour every game box wears (src/lib/sleeves.ts)
const SAND = { paper: "#f6eee0", ink: "#4d3b24" };
const sandFill = `radial-gradient(ellipse 65% 130% at 90% 45%, #dfbc84b8 0%, transparent 70%), radial-gradient(ellipse 75% 120% at 4% 95%, #f0ac90a6 0%, transparent 70%), radial-gradient(ellipse 55% 100% at 60% 0%, #cfcd8c8c 0%, transparent 68%), radial-gradient(ellipse 45% 90% at 30% 55%, #dfbc844d 0%, transparent 65%), ${SAND.paper}`;
const ribbonCloud = (c) => {
  const m = hsl(c.main);
  return `radial-gradient(circle at 28% 22%, color-mix(in srgb, ${m}, white 30%), transparent 55%), radial-gradient(circle at 78% 82%, color-mix(in srgb, ${m}, black 22%), transparent 60%), ${m}`;
};

const el = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstChild;
};
const punkti = (n) => (n === 1 ? "punkt" : "punkti");
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const animate = (node, frames, opts) => (reduce ? null : node.animate(frames, opts));

// numbers roll with a little overshoot, like the app's AnimatedNumber
function roll(node, from, to, ms = 900) {
  if (reduce || from === to) { node.textContent = to; return; }
  const t0 = performance.now();
  const c = 1.6;
  const ease = (t) => 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  const step = (now) => {
    const t = Math.min(1, (now - t0) / ms);
    node.textContent = Math.round(from + (to - from) * ease(t));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

let confettiFn;
async function fireConfetti(player, origin = { x: 0.5, y: 0.6 }) {
  if (reduce) return;
  confettiFn ||= (await import("canvas-confetti")).default;
  confettiFn({ particleCount: 80, spread: 70, origin, colors: player.c.confetti, ticks: 120, gravity: 1.2, scalar: 0.9, disableForReducedMotion: true, zIndex: 100 });
}

/* ------------------------------------------------------------ game night story (src/components/WrapStory.tsx) */
const nightSlides = (plays) => {
  const d = new Date();
  const wins = {}, seconds = {}, lasts = {}, pts = {};
  PLAYERS.forEach((p) => { wins[p.id] = seconds[p.id] = lasts[p.id] = pts[p.id] = 0; });
  plays.forEach((pl) => {
    for (const [id, place] of Object.entries(pl.places)) {
      pts[id] += POINTS[place];
      if (place === 1) wins[id]++;
      if (place === 2) seconds[id]++;
      if (place === 4) lasts[id]++;
    }
  });
  const order = [...PLAYERS].sort((a, b) => pts[b.id] - pts[a.id] || wins[b.id] - wins[a.id]);
  const king = [...PLAYERS].sort((a, b) => wins[b.id] - wins[a.id] || pts[b.id] - pts[a.id])[0];
  const slides = [
    { kind: "intro", title: `${d.getDate()}. ${MONTHS[d.getMonth()]}`, plays: plays.length, games: [...new Set(plays.map((p) => p.game))] },
    { kind: "champion", player: king, wins: wins[king.id], plays: plays.length },
    { kind: "points", rows: order.map((p) => ({ p, points: pts[p.id], wins: wins[p.id] })), plays: plays.length },
  ];
  if (plays.length >= 2) {
    const taken = new Set();
    const give = (title, tally, note, min) => {
      const best = [...PLAYERS].filter((p) => !taken.has(p.id)).sort((a, b) => tally[b.id] - tally[a.id])[0];
      if (!best || tally[best.id] < min) return null;
      taken.add(best.id);
      return { p: best, title, note: note(tally[best.id]) };
    };
    const rows = [
      give("Õhtu kuningas", wins, (n) => `${n} ${n === 1 ? "võit" : "võitu"}`, 1),
      give("Hõbemedal", seconds, (n) => `${n}× teine koht`, 1),
      give("Seltskonna hing", lasts, (n) => `${n}× viimane, aga rõõmsalt`, 1),
    ].filter(Boolean);
    PLAYERS.filter((p) => !taken.has(p.id)).forEach((p) => rows.push({ p, title: "Hea seltskond", note: "ilma teieta poleks mängu" }));
    slides.push({ kind: "titles", rows });
  }
  slides.push({ kind: "outro" });
  return slides;
};

const chipStyle = (p) => `background:${vivid(p.c)};color:${p.light ? "#2a1b12" : "#fff"}`;
function slideEl(s) {
  const wrap = el(`<div class="sl sl-${s.kind}"></div>`);
  const add = (html, i) => {
    const n = el(html);
    n.style.setProperty("--i", i);
    n.classList.add("rise");
    wrap.append(n);
    return n;
  };
  if (s.kind === "intro") {
    add(`<div><p class="sl-label">Mänguõhtu kokkuvõte</p><h1 class="sl-h1">${s.title}</h1></div>`, 0);
    const row = add(`<div class="sl-pics"></div>`, 1);
    s.games.slice(0, 4).forEach((g, i) => row.append(el(`<img src="${ART}/${g}/12.webp" alt="" class="${i % 2 ? "dn" : "up"}" width="84" height="84">`)));
    add(`<div><div class="sl-bignum"><b class="num" data-to="${s.plays}">0</b><span>${s.plays === 1 ? "mäng" : "mängu"}</span></div><p class="sl-sub">${s.games.length} ${s.games.length === 1 ? "erinev mäng" : "erinevat mängu"}</p></div>`, 2);
  } else if (s.kind === "champion") {
    add(`<p class="sl-label">Õhtu kuningas</p>`, 0);
    add(`<h1 class="sl-name"><span style="background:${vivid(s.player.c)};-webkit-background-clip:text;background-clip:text;color:transparent">${s.player.name}</span></h1>`, 1);
    add(`<div class="sl-bignum big"><b class="num" data-to="${s.wins}">0</b><span>${s.wins === 1 ? "võit" : "võitu"}<small>${s.plays}-st mängust</small></span></div>`, 2);
  } else if (s.kind === "points") {
    add(`<p class="sl-label">Õhtu punktid</p>`, 0);
    s.rows.forEach((r, i) => add(`<div class="chip" style="${chipStyle(r.p)}"><span><b>${r.p.name}</b><small>${r.wins} ${r.wins === 1 ? "võit" : "võitu"} · ${s.plays} mängust</small></span><span class="chip-pts"><i>+</i><b class="num" data-to="${r.points}">0</b></span></div>`, i + 1));
  } else if (s.kind === "titles") {
    add(`<p class="sl-label">Tiitlid</p>`, 0);
    s.rows.forEach((r, i) => add(`<div class="chip tt" style="${chipStyle(r.p)}"><small>${r.p.name}</small><b>${r.title}</b><small>${r.note}</small></div>`, i + 1));
  } else {
    add(`<h1 class="sl-h1 c">Järgmise korrani!</h1>`, 0);
    add(`<p class="sl-sub c">Salvesta pilt ja saada see grupivestlusesse.</p>`, 1);
    if (s.cta) add(`<a class="btn btn-sun" href="${BASE}app/" data-cta="story">Loo oma grupp</a>`, 2);
  }
  wrap.querySelectorAll(".num").forEach((n) => setTimeout(() => roll(n, 0, +n.dataset.to), 350));
  return wrap;
}
const slideBg = (s) => {
  const wash = (c) => `radial-gradient(ellipse 85% 45% at 50% 0%, ${hsl(c.main, 0.16)} 0%, transparent 75%), #f8f5f1`;
  return s.kind === "champion" ? wash(s.player.c) : `#f8f5f1`;
};

/* ------------------------------------------------------------ the phone */
const fireWin = async (player) => {
  if (reduce) return;
  confettiFn ||= (await import("canvas-confetti")).default;
  const o = { ticks: 100, gravity: 1.4, scalar: 0.8, colors: player.c.confetti, disableForReducedMotion: true, zIndex: 100, particleCount: 40, spread: 55 };
  confettiFn({ ...o, origin: { x: 0.3, y: 0.7 } });
  confettiFn({ ...o, origin: { x: 0.7, y: 0.7 } });
};

// "points land": each +N chip lifts off its row and arcs into that player's total (src/lib/landing.ts)
function pointsLand(chips, after = 180) {
  if (reduce) return;
  chips.forEach((chip, i) => {
    const a = chip.from?.getBoundingClientRect();
    if (!a) return;
    setTimeout(() => {
      const b = chip.to.getBoundingClientRect();
      const node = el(`<div aria-hidden="true">${chip.label}</div>`);
      Object.assign(node.style, { position: "fixed", left: 0, top: 0, zIndex: 10002, pointerEvents: "none", padding: "4px 12px", borderRadius: "999px", background: hsl(chip.c.main), color: chip.light ? "#2a1b12" : "#fff", font: "700 18px/1.2 Unbounded Variable, Unbounded, sans-serif", boxShadow: "0 8px 18px -6px rgba(0,0,0,.35)" });
      document.body.append(node);
      const w = 44, h = 28;
      const sx = a.left + a.width / 2 - w / 2, sy = a.top + a.height / 2 - h / 2;
      const ex = b.left + b.width / 2 - w / 2, ey = b.top + b.height / 2 - h / 2;
      const cx = (sx + ex) / 2, cy = Math.min(sy, ey) - 70;
      const frames = Array.from({ length: 25 }, (_, k) => {
        const t = k / 24;
        const x = (1 - t) ** 2 * sx + 2 * (1 - t) * t * cx + t ** 2 * ex;
        const y = (1 - t) ** 2 * sy + 2 * (1 - t) * t * cy + t ** 2 * ey;
        const s = 1 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.2));
        return { transform: `translate(${x}px, ${y}px) scale(${s})`, opacity: t > 0.9 ? 1 - (t - 0.9) * 10 : 1, offset: t };
      });
      node.animate(frames, { duration: 620, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" }).onfinish = () => {
        node.remove();
        chip.to.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)", offset: 0.35 }, { transform: "scale(0.97)", offset: 0.7 }, { transform: "scale(1)" }], { duration: 450, easing: "ease-out" });
        chip.onLand?.();
      };
    }, after + i * 90);
  });
}

export function mountDemo(screen, hint) {
  const plays = SEED_PLAYS.map((p) => ({ ...p }));
  const seasonTotals = () => Object.fromEntries(PLAYERS.map((p) => [p.id, GAMES.reduce((s, g) => s + g.totals[p.id], 0)]));
  let page = 0; // 0 = Mängud, 1 = Üldseis
  let openGame = null;
  let placed = {};
  let saved = 0;
  const rounds = () => GAMES.reduce((s, g) => s + g.rounds, 0);

  screen.innerHTML = `
  <div class="app">
    <header class="appbar">
      <div class="titles">
        <div class="ttl t0"><h2 id="rounds">${rounds()} mängu</h2><p>Hooaeg 2026</p></div>
        <div class="ttl t1"><h2>Üldseis</h2><p>Hooaeg 2026</p></div>
      </div>
      <div class="glassbtns" aria-hidden="true">
        <span class="glass"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg></span>
        <span class="glass"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/></svg></span>
        <span class="glass"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>
      </div>
    </header>
    <div class="pages" id="pages">
      <section class="pg pg-games"><div class="stack" id="stack"></div></section>
      <section class="pg pg-stand">
        <div class="wrapcards show" id="wrapcards"><button class="wrapbtn" id="wrapBtn" type="button"><svg viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/></svg>Viimane õhtu</button><button class="wrapbtn" type="button" data-soon><svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>Aasta 2026</button></div>
        <div class="mosaic" id="mosaic"></div>
        <a class="mini-cta" id="miniCta" href="${BASE}app/" data-cta="demo"><em id="miniTxt">Meeldib? Loo oma grupp</em> <span>→</span></a>
      </section>
    </div>
    <nav class="pagenav glass" aria-label="Leht"><button type="button" aria-label="Mängud" class="on"></button><button type="button" aria-label="Üldseis"></button></nav>

    <div class="detail" id="detail" aria-hidden="true">
      <button class="sheet-x" type="button" aria-label="Sulge" id="detailX"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="d-scroll" id="dScroll">
        <header class="d-head">
          <span class="grain"></span>
          <div class="d-pic"><img id="dPic" alt="" width="150" height="150" draggable="false"></div>
          <h3 id="dName"></h3>
          <p id="dSub"></p>
          <button class="d-start" type="button" data-soon>Alusta mängu</button>
          <div class="d-actions">
            <button type="button" id="dAdd"><span><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>Lisa tulemus</button>
            <button type="button" data-soon><span><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg></span>Osta</button>
            <button type="button" data-soon><span><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/></svg></span>Reeglid</button>
            <button type="button" data-soon><span><svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 13h.01M12 13h.01M15 13h.01M9 17h.01M12 17h.01M15 17h.01"/></svg></span>Punktid</button>
          </div>
        </header>
        <div class="d-body">
          <section class="d-totals" id="dTotals"></section>
          <ul class="d-rounds" id="dRounds"></ul>
        </div>
      </div>
    </div>

    <div class="scrim" id="scrim"></div>
    <div class="sheet" id="sheet" aria-hidden="true">
      <button class="sheet-x" type="button" aria-label="Sulge" id="sheetX"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <div class="sheet-q" id="ask"></div>
      <div class="rowsel" id="rowsel"></div>
      <button class="savebtn" id="save" type="button" disabled>Salvesta</button>
    </div>
    <div class="story" id="story" aria-hidden="true"></div>
    <div class="toast" id="toast">Seda saad päris äpis</div>
    <span class="ghost" id="ghost" aria-hidden="true"></span>
  </div>`;
  const $ = (id) => screen.querySelector("#" + id);
  const pagesEl = $("pages");

  /* ---- toast for buttons that only exist in the real app */
  let toastTimer;
  screen.querySelectorAll("[data-soon]").forEach((b) => b.addEventListener("click", () => {
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 1600);
  }));

  /* ---- game boxes (src/components/GameBox.tsx) */
  const stack = $("stack");
  const lie = (i) => [{ w: 94, s: -2, t: -0.15 }, { w: 96, s: 3, t: 0.15 }, { w: 92, s: -3, t: 0 }, { w: 94, s: 2, t: -0.15 }, { w: 95, s: -1, t: 0.15 }][i];
  GAMES.forEach((g, i) => {
    const l = lie(i);
    const box = el(`<div class="boxwrap" style="width:${l.w}%;left:${l.s}px;--tilt:${l.t}deg">
      <button type="button" class="gbox" data-g="${g.id}"><span class="edge l"></span><span class="edge r"></span><span class="grain"></span>
        <img src="${ART}/${g.id}/12.webp" alt="" width="44" height="44" draggable="false"/>
        <span class="gname">${g.name}</span><span class="gcount">${g.rounds}</span>
        <span class="ribbon"><i style="background:${ribbonCloud(leaderOf(g).c)}"></i></span>
      </button></div>`);
    box.querySelector("button").addEventListener("click", () => openDetail(g));
    stack.append(box);
    g.el = box;
  });
  let boxesIn = false;
  const dropBoxes = () => {
    if (boxesIn) return;
    boxesIn = true;
    GAMES.forEach((g, i) => animate(g.el, [
      { opacity: 0, transform: `translateY(-150px) rotate(${i % 2 ? 4 : -4}deg)` },
      { opacity: 1, transform: `translateY(0) rotate(var(--tilt))` },
    ], { duration: 700, delay: i * 90, easing: "cubic-bezier(0.3, 1.45, 0.5, 1)", fill: "backwards" }));
  };

  /* ---- game view (src/components/GameDetail.tsx): the picture turns, totals, rounds */
  const dPic = $("dPic");
  const FRAMES = 25;
  const frameSrc = (id, f) => `${ART}/${id}/${String(f).padStart(2, "0")}.webp`;
  let frameRun = 0;
  let spinReady = false;
  function spinPicture(g) {
    const run = ++frameRun;
    spinReady = false;
    dPic.src = frameSrc(g.id, 12);
    // load all 25 angles, then sweep through them once and settle on the front: the picture is a little turntable
    Promise.all(Array.from({ length: FRAMES }, (_, f) => new Promise((res) => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = frameSrc(g.id, f); }))).then((ok) => {
      // a missing angle (offline, say) leaves the picture standing still instead of flickering
      if (run !== frameRun || ok.includes(false)) return;
      spinReady = true;
      if (reduce) return;
      const t0 = performance.now();
      const ms = 1500;
      const step = (now) => {
        if (run !== frameRun || dragging) return;
        const t = Math.min(1, (now - t0) / ms);
        const f = Math.round(12 + Math.sin(t * Math.PI * 2) * 12 * (1 - t * 0.4));
        dPic.src = frameSrc(g.id, Math.max(0, Math.min(24, f)));
        if (t < 1) requestAnimationFrame(step); else dPic.src = frameSrc(g.id, 12);
      };
      requestAnimationFrame(step);
    });
  }
  let dragging = false;
  dPic.parentElement.addEventListener("pointerdown", (e) => {
    dragging = true; frameRun++;
    const x0 = e.clientX, f0 = Math.round(+dPic.src.match(/(\d\d)\.webp/)[1]);
    const move = (ev) => {
      if (!spinReady) return;
      const f = Math.max(0, Math.min(24, f0 - Math.round((ev.clientX - x0) / 8)));
      dPic.src = frameSrc(openGame.id, f);
    };
    const up = () => { dragging = false; removeEventListener("pointermove", move); removeEventListener("pointerup", up); };
    addEventListener("pointermove", move); addEventListener("pointerup", up);
  });

  function renderDetail(g, fresh) {
    $("dName").textContent = g.name;
    $("dSub").textContent = `${g.rounds} korda · viimati ${g.hist[0][0]}`;
    const ordered = [...PLAYERS].sort((a, b) => g.totals[b.id] - g.totals[a.id]);
    $("dTotals").innerHTML = ordered.map((p, i) => `<div data-total="${p.id}" class="dt${i === 0 ? " lead" : ""}" style="${i === 0 ? `background:${gradient(p.c)}` : ""};color:${hsl(p.c.main)}"><b class="n">${g.totals[p.id]}</b><span>${p.name}</span></div>`).join("");
    const list = $("dRounds");
    list.innerHTML = g.hist.map(([d, w]) => `<li><div class="rd" style="background:${gradient(byId[w].c)};color:${hsl(byId[w].c.main)}"><span><small>${d}</small><b>${byId[w].name} võitis</b></span><svg viewBox="0 0 24 24"><path d="M4 20l4-1 11-11a2.1 2.1 0 0 0-3-3L5 16z"/></svg></div></li>`).join("");
    if (fresh) {
      const first = list.firstElementChild;
      animate(first, [{ opacity: 0, transform: "translateY(-18px) scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: 600, easing: "cubic-bezier(0.3, 1.3, 0.5, 1)" });
    }
  }
  function openDetail(g) {
    openGame = g;
    const head = screen.querySelector(".d-head");
    head.style.background = `linear-gradient(to bottom, transparent 55%, ${SAND.paper} 100%), ${sandFill}`;
    renderDetail(g);
    $("dScroll").scrollTop = 0;
    screen.classList.add("detail-open");
    $("detail").setAttribute("aria-hidden", "false");
    spinPicture(g);
    hint?.classList.add("gone");
  }
  function closeDetail() {
    screen.classList.remove("detail-open");
    $("detail").setAttribute("aria-hidden", "true");
    frameRun++;
  }
  $("detailX").addEventListener("click", closeDetail);

  /* ---- result sheet (src/components/ResultPicker.tsx) */
  const rowsel = $("rowsel");
  PLAYERS.forEach((p) => {
    const b = el(`<button type="button" class="prow" data-id="${p.id}" style="color:${hsl(p.c.main)}"><span class="pr-l"><b>${p.name}</b><small></small></span><span class="pr-pts"></span><span class="pr-ring"></span></button>`);
    b.addEventListener("click", () => tap(p.id));
    rowsel.append(b);
  });
  const prompt = () => {
    const n = Object.keys(placed).length;
    if (n >= 4) return "Järjekord on paigas";
    const next = [1, 2, 3, 4].find((v) => !Object.values(placed).includes(v));
    return next === 1 ? "Kes võitis?" : `Kes sai ${next}. koha?`;
  };
  function renderSheet() {
    $("ask").textContent = prompt();
    rowsel.querySelectorAll(".prow").forEach((b) => {
      const p = byId[b.dataset.id];
      const pl = placed[p.id];
      const was = b.classList.contains("placed");
      b.classList.toggle("placed", !!pl);
      b.style.background = pl ? gradient(p.c) : "";
      b.querySelector("small").textContent = pl ? `${pl}. koht` : "";
      b.querySelector(".pr-pts").textContent = pl ? `+${POINTS[pl]}` : "";
      if (pl && !was) animate(b.querySelector(".pr-pts"), [{ transform: "scale(0.5)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, easing: SPRING });
    });
    const ready = Object.keys(placed).length === 4;
    const save = $("save");
    if (ready && save.disabled) animate(save, [{ transform: "scale(0.94)" }, { transform: "scale(1)" }], { duration: 420, easing: SPRING });
    save.disabled = !ready;
  }
  function tap(id) {
    if (placed[id]) {
      const full = Object.keys(placed).length === 4;
      delete placed[id];
      if (full) for (const k of Object.keys(placed)) if (placed[k] === 4) delete placed[k];
    } else {
      placed[id] = [1, 2, 3, 4].find((v) => !Object.values(placed).includes(v));
      const open = PLAYERS.filter((p) => !placed[p.id]);
      if (open.length === 1) placed[open[0].id] = [1, 2, 3, 4].find((v) => !Object.values(placed).includes(v));
    }
    renderSheet();
  }
  function openSheet() {
    placed = {};
    renderSheet();
    screen.classList.add("sheet-open");
    $("sheet").setAttribute("aria-hidden", "false");
  }
  function closeSheet() {
    screen.classList.remove("sheet-open");
    $("sheet").setAttribute("aria-hidden", "true");
  }
  $("dAdd").addEventListener("click", openSheet);
  $("sheetX").addEventListener("click", closeSheet);
  $("scrim").addEventListener("click", closeSheet);

  /* ---- standings mosaic (src/components/ScoreMosaic.tsx): a tile's area is the player's share of the points */
  const mosaic = $("mosaic");
  const SUJEFA = { kaspar: 3, mari: 2, liisa: 1, jaan: 0 };
  const tiles = {};
  const totals = seasonTotals();
  PLAYERS.forEach((p) => {
    tiles[p.id] = el(`<div class="tile" style="background:${gradient(p.c)};color:${hsl(p.c.main)}"><span class="grain"></span><div class="tl"><p class="tn">${p.name}</p><span class="suj"><svg viewBox="0 0 24 24"><path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.4L3.4 16a2 2 0 0 1 3.2-2.4L8 15"/></svg>${SUJEFA[p.id] ?? 0}</span></div><p class="ts">${totals[p.id]}</p></div>`);
  });
  const rowEls = [el(`<div class="mrow"></div>`), el(`<div class="mrow"></div>`)];
  mosaic.append(...rowEls);
  const sorted = (t) => [...PLAYERS].sort((a, b) => t[b.id] - t[a.id] || PLAYERS.indexOf(a) - PLAYERS.indexOf(b));
  function layoutMosaic(t, flip = true) {
    const sum = Object.values(t).reduce((a, b) => a + b, 0);
    const weight = (s) => Math.max(s, sum * 0.1);
    const before = Object.fromEntries(PLAYERS.map((p) => [p.id, tiles[p.id].getBoundingClientRect()]));
    const o = sorted(t);
    rowEls[0].replaceChildren(tiles[o[0].id], tiles[o[1].id]);
    rowEls[1].replaceChildren(tiles[o[2].id], tiles[o[3].id]);
    [o.slice(0, 2), o.slice(2)].forEach((row, r) => {
      rowEls[r].style.flexGrow = row.reduce((a, p) => a + weight(t[p.id]), 0);
      row.forEach((p) => (tiles[p.id].style.flexGrow = weight(t[p.id])));
    });
    if (flip && !reduce && page === 1) {
      requestAnimationFrame(() => PLAYERS.forEach((p) => {
        const a = before[p.id], b = tiles[p.id].getBoundingClientRect();
        if (!a.width || (Math.abs(a.left - b.left) < 2 && Math.abs(a.top - b.top) < 2)) return;
        tiles[p.id].animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 650, easing: "cubic-bezier(0.3, 1.25, 0.5, 1)" });
      }));
    }
  }
  layoutMosaic(totals, false);

  /* ---- save: points land in the game's totals, then the results page shows the season move */
  $("save").addEventListener("click", () => {
    if (Object.keys(placed).length < 4) return;
    const g = openGame;
    const before = seasonTotals();
    const winnerId = Object.keys(placed).find((k) => placed[k] === 1);
    const winner = byId[winnerId];
    const chips = PLAYERS.slice().sort((a, b) => placed[a.id] - placed[b.id]).map((p) => ({
      from: rowsel.querySelector(`[data-id="${p.id}"]`), c: p.c, light: p.light, label: `+${POINTS[placed[p.id]]}`, id: p.id,
    }));
    plays.push({ game: g.id, places: { ...placed } });
    saved++;

    // the sheet leaves, the game view scrolls to its totals, and the chips fly there
    const old = { ...g.totals };
    closeSheet();
    $("dScroll").scrollTo({ top: screen.querySelector(".d-body").offsetTop - 14, behavior: reduce ? "auto" : "smooth" });
    PLAYERS.forEach((p) => (g.totals[p.id] += POINTS[placed[p.id]]));
    g.rounds++;
    g.hist.unshift(["täna", winnerId]);
    renderDetail(g, true);
    // totals show the old numbers until their chip lands
    chips.forEach((c) => {
      c.to = $("dTotals").querySelector(`[data-total="${c.id}"]`);
      const n = c.to.querySelector(".n");
      n.textContent = old[c.id];
      c.onLand = () => roll(n, old[c.id], g.totals[c.id], 600);
    });
    if (reduce) chips.forEach((c) => (c.to.querySelector(".n").textContent = g.totals[c.id]));
    pointsLand(chips, 420);
    setTimeout(() => fireWin(winner), reduce ? 0 : 900);

    // box on the shelf takes the new round and its ribbon changes hands
    setTimeout(() => {
      const count = g.el.querySelector(".gcount");
      count.textContent = g.rounds;
      animate(count, [{ transform: "scale(1.6)" }, { transform: "scale(1)" }], { duration: 520, easing: SPRING });
      const rib = g.el.querySelector(".ribbon i");
      rib.style.background = ribbonCloud(leaderOf(g).c);
      $("rounds").textContent = `${rounds()} mängu`;
    }, 700);

    // then the page slides over to the season
    setTimeout(() => {
      closeDetail();
      goPage(1);
      PLAYERS.forEach((p) => { tiles[p.id].querySelector(".ts").textContent = before[p.id]; });
      layoutMosaic(before, false);
      setTimeout(() => {
        const after = seasonTotals();
        PLAYERS.forEach((p) => {
          roll(tiles[p.id].querySelector(".ts"), before[p.id], after[p.id]);
          const d = el(`<span class="delta">+${POINTS[placed[p.id]]}</span>`);
          tiles[p.id].append(d);
          animate(d, [{ transform: "translateY(10px) scale(0.5)", opacity: 0 }, { transform: "translateY(0) scale(1)", opacity: 1, offset: 0.25 }, { transform: "translateY(-28px)", opacity: 0 }], { duration: 1500, easing: "ease-out" }).onfinish = () => d.remove();
          if (reduce) d.remove();
          animate(tiles[p.id], [{ transform: "scale(0.96)" }, { transform: "scale(1)" }], { duration: 600, easing: SPRING });
        });
        layoutMosaic(after, true);
        $("wrapBtn").classList.add("nudge");
        setTimeout(() => {
          $("miniTxt").textContent = saved >= 2 ? "Nii lihtne see ongi. Loo oma grupp" : "Meeldib? Loo oma grupp";
          $("miniCta").classList.add("show");
          mosaic.parentElement.classList.add("has-cta");
        }, saved >= 2 ? 600 : 2400);
      }, 380);
    }, reduce ? 0 : 2900);
  });

  /* ---- pages */
  function goPage(n) {
    page = n;
    pagesEl.style.setProperty("--p", n);
    screen.dataset.page = n;
    screen.querySelectorAll(".pagenav button").forEach((b, i) => b.classList.toggle("on", i === n));
    if (n === 0) dropBoxes();
  }
  screen.querySelectorAll(".pagenav button").forEach((b, i) => b.addEventListener("click", () => goPage(i)));
  goPage(0);

  // a touch dot taps the first box if nobody has touched the phone for a while
  const ghostTimer = setTimeout(() => { if (!screen.classList.contains("touched")) $("ghost").classList.add("go"); }, reduce ? 99999 : 4200);
  screen.addEventListener("pointerdown", () => {
    screen.classList.add("touched");
    $("ghost").classList.remove("go");
    clearTimeout(ghostTimer);
  }, { once: true });

  /* ---- game night story */
  const story = $("story");
  let slides = [], idx = 0;
  function showSlide() {
    const s = slides[idx];
    story.querySelector(".story-body")?.remove();
    const body = el(`<div class="story-body"></div>`);
    body.style.background = slideBg(s);
    body.append(el(`<span class="grain"></span>`), slideEl(s));
    story.prepend(body);
    story.querySelectorAll(".seg i").forEach((b, i) => b.style.setProperty("--w", i <= idx ? "100%" : "0%"));
    if (s.kind === "champion") setTimeout(() => fireConfetti(s.player, { x: 0.5, y: 0.45 }), 250);
  }
  function openStory() {
    slides = nightSlides(plays);
    slides[slides.length - 1].cta = true;
    idx = 0;
    story.innerHTML = `<div class="seg">${slides.map(() => "<i></i>").join("")}</div>
      <button type="button" class="story-x" aria-label="Sulge"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      <button type="button" class="tz tz-l" aria-label="Eelmine"></button><button type="button" class="tz tz-r" aria-label="Järgmine"></button>
      <span class="savepic">↓ Salvesta pilt</span>`;
    story.querySelector(".tz-l").addEventListener("click", () => { if (idx > 0) { idx--; showSlide(); } });
    story.querySelector(".tz-r").addEventListener("click", () => { if (idx < slides.length - 1) { idx++; showSlide(); } else closeStory(); });
    story.querySelector(".story-x").addEventListener("click", closeStory);
    showSlide();
    screen.classList.add("story-open");
    story.setAttribute("aria-hidden", "false");
  }
  function closeStory() {
    screen.classList.remove("story-open");
    story.setAttribute("aria-hidden", "true");
  }
  $("wrapBtn").addEventListener("click", () => { $("wrapBtn").classList.remove("nudge"); openStory(); });

  return { dropBoxes };
}

// the looping story shown in the features section: the same night the demo starts from
export function mountStoryPreview(host) {
  const slides = nightSlides(SEED_PLAYS).filter((s) => s.kind !== "outro");
  host.innerHTML = `<div class="pv-seg">${slides.map(() => "<i></i>").join("")}</div><div class="pv-body"></div>`;
  const body = host.querySelector(".pv-body");
  const segs = [...host.querySelectorAll(".pv-seg i")];
  let i = -1, timer;
  const next = () => {
    i = (i + 1) % slides.length;
    const s = slides[i];
    body.style.background = slideBg(s);
    body.replaceChildren(el(`<span class="grain"></span>`), slideEl(s));
    segs.forEach((b, k) => { b.style.transition = "none"; b.style.setProperty("--w", k < i ? "100%" : "0%"); });
    requestAnimationFrame(() => requestAnimationFrame(() => { segs[i].style.transition = "--w 3000ms linear"; segs[i].style.setProperty("--w", "100%"); }));
    timer = setTimeout(next, 3200);
  };
  let running = false;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !running) { running = true; next(); }
    else if (!e.isIntersecting && running) { running = false; clearTimeout(timer); i = -1; }
  }, { threshold: 0.4 }).observe(host);
}
