import "./landing.css";

const BASE = import.meta.env.BASE_URL;
const ART = `${BASE}app/art`;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// people who installed the app keep landing in the app, not on this page
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) {
  location.replace(`${BASE}app/`);
}
document.documentElement.classList.add("js");

/* ---------------------------------------------------------------- demo */

const PLAYERS = [
  { id: "mari", name: "Mari", c: "#f0508a", bg: "#fff0f5", border: "#ffd9e6", total: 14 },
  { id: "kaspar", name: "Kaspar", c: "#1f5fd1", bg: "#eef4ff", border: "#d3e3ff", total: 13 },
  { id: "liisa", name: "Liisa", c: "#d99a06", bg: "#fff7de", border: "#fde9a8", total: 10, dark: true },
  { id: "jaan", name: "Jaan", c: "#c0392b", bg: "#fff1ef", border: "#ffd5cf", total: 8 },
];
const GAMES = [
  { name: "Saboteur", slug: "saboteur" },
  { name: "Outfoxed", slug: "outfoxed" },
  { name: "Mmm! Juust", slug: "mmm-juust" },
];
const POINTS = { 1: 4, 2: 3, 3: 2, 4: 1 };
const ROW_H = 66;
const crown = `<svg class="crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#ffc21a" stroke="#c98a00" stroke-width="1.5" stroke-linejoin="round"/></svg>`;

const screen = document.getElementById("screen");
const hint = document.getElementById("demoHint");
const totals = Object.fromEntries(PLAYERS.map((p) => [p.id, p.total]));
let gameIdx = 0;
let placed = {}; // id -> place
let played = 0;

const el = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstChild;
};
const style = (p) => `--pc:${p.c};--pc-bg:${p.bg};--pc-border:${p.border}`;
const punkti = (n) => (n === 1 ? "punkt" : "punkti");

// ---- views
const pickView = el(`<section class="view" aria-live="polite">
  <div class="v-top"><span>Uus tulemus</span><span class="dots" id="dots"><i></i><i></i><i></i></span></div>
  <img class="game-pic" id="pic" alt="" width="132" height="132" />
  <div class="game-name" id="gname"></div>
  <div class="ask" id="ask"></div>
  <div class="picks" id="picks"></div>
  <div class="tip" id="tip"></div>
  <div class="save"><button class="btn" id="save" disabled>Salvesta tulemus</button></div>
</section>`);

const boardView = el(`<section class="view off-right" aria-live="polite">
  <div class="v-top"><span>Hooaeg 2026</span><span class="dots" id="dots2"><i></i><i></i><i></i></span></div>
  <div class="st-head">
    <div class="st-title">Pingerida</div>
    <div class="gap-line" id="gap"></div>
  </div>
  <div class="board" id="board"></div>
  <div class="nudge" id="nudge">
    <p>Täpselt nii lihtne see ongi. Nüüd tee sama oma sõpradega.</p>
    <a class="btn" href="${BASE}app/" data-cta="demo">Loo oma grupp</a>
  </div>
  <div class="st-actions" id="stActions">
    <button class="btn" id="next">Järgmine mäng</button>
  </div>
</section>`);

screen.append(pickView, boardView);
const $ = (root, id) => root.querySelector("#" + id);

const picks = $(pickView, "picks");
PLAYERS.forEach((p) => {
  const b = el(`<button class="pick${p.dark ? " dark-text" : ""}" data-id="${p.id}" style="${style(p)}" aria-pressed="false">
    <span class="pts"></span><span class="avatar">${p.name[0]}</span><span>${p.name}</span><span class="place"></span></button>`);
  b.addEventListener("click", () => tap(p.id));
  picks.append(b);
});

function dots(root, n) {
  root.querySelectorAll(".dots i").forEach((d, i) => d.classList.toggle("on", i === n));
}

function setupRound() {
  const g = GAMES[gameIdx % GAMES.length];
  placed = {};
  const pic = $(pickView, "pic");
  pic.src = `${ART}/${g.slug}/12.webp`;
  pic.alt = g.name;
  $(pickView, "gname").textContent = g.name;
  dots(pickView, gameIdx % 3);
  render();
}

function render() {
  const count = Object.keys(placed).length;
  const next = [1, 2, 3, 4].find((n) => !Object.values(placed).includes(n));
  $(pickView, "ask").textContent = count >= 4 ? "Järjekord on paigas" : next === 1 ? "Kes võitis?" : `Kes sai ${next}. koha?`;
  picks.querySelectorAll(".pick").forEach((b) => {
    const pl = placed[b.dataset.id];
    b.classList.toggle("placed", !!pl);
    b.classList.toggle("p1", pl === 1);
    b.setAttribute("aria-pressed", String(!!pl));
    b.querySelector(".place").textContent = pl || "";
    b.querySelector(".pts").textContent = pl ? `+${POINTS[pl]}` : "";
  });
  const ready = count >= 4;
  const save = $(pickView, "save");
  save.disabled = !ready;
  $(pickView, "tip").textContent = ready ? "" : count === 0 ? "Võitja saab 4 punkti, viimane 1." : "Puudutad uuesti, et muuta.";
}

function tap(id) {
  if (placed[id]) {
    const full = Object.keys(placed).length === 4;
    delete placed[id];
    if (full) for (const k of Object.keys(placed)) if (placed[k] === 4) delete placed[k]; // the auto-filled last place goes too
  } else {
    const free = [1, 2, 3, 4].find((n) => !Object.values(placed).includes(n));
    placed[id] = free;
    const open = PLAYERS.filter((p) => !placed[p.id]);
    if (open.length === 1) placed[open[0].id] = [1, 2, 3, 4].find((n) => !Object.values(placed).includes(n));
  }
  hint.classList.add("gone");
  render();
}

// ---- standings board
const board = $(boardView, "board");
const rows = {};
PLAYERS.forEach((p) => {
  const r = el(`<div class="row" style="${style(p)}">
    <span class="fill"></span><span class="rank"></span><span class="avatar">${p.name[0]}</span>
    <span class="nm">${p.name}${crown}</span><span class="delta"></span><span class="tot">${totals[p.id]}</span></div>`);
  board.append(r);
  rows[p.id] = r;
});

const order = () => [...PLAYERS].sort((a, b) => totals[b.id] - totals[a.id] || PLAYERS.indexOf(a) - PLAYERS.indexOf(b));

function layout() {
  const max = Math.max(...Object.values(totals));
  order().forEach((p, i) => {
    const r = rows[p.id];
    r.style.transform = `translateY(${i * ROW_H}px)`;
    r.querySelector(".rank").textContent = i + 1;
    r.querySelector(".fill").style.width = `${(totals[p.id] / max) * 100}%`;
    r.classList.toggle("lead", i === 0);
    r.style.zIndex = String(10 - i);
  });
}

function gapText() {
  const o = order();
  const gap = totals[o[0].id] - totals[o[1].id];
  const g = $(boardView, "gap");
  if (gap === 0) g.innerHTML = `<b>Viigis!</b> ${o[0].name} ja ${o[1].name} on võrdsed.`;
  else g.innerHTML = `<b>${o[0].name}</b> juhib <b class="n">${gap}</b> ${punkti(gap)}ga.`;
}

// numbers roll with a little overshoot, like the app's score numbers
function roll(node, from, to, ms = 800) {
  if (reduce || from === to) { node.textContent = to; return; }
  const t0 = performance.now();
  const c = 1.9;
  const ease = (t) => 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  const step = (now) => {
    const t = Math.min(1, (now - t0) / ms);
    node.textContent = Math.round(from + (to - from) * ease(t));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

async function celebrate(leaderId) {
  if (reduce) return;
  const lead = PLAYERS.find((p) => p.id === leaderId);
  const { default: confetti } = await import("canvas-confetti");
  const rect = rows[leaderId].getBoundingClientRect();
  confetti({
    particleCount: 70, spread: 75, startVelocity: 34, ticks: 160, scalar: 0.9,
    origin: { x: (rect.left + rect.width / 2) / innerWidth, y: Math.min(0.9, rect.top / innerHeight + 0.05) },
    colors: [lead.c, "#ffc21a", "#ff6b57", "#ffffff"],
    disableForReducedMotion: true,
  });
}

function save() {
  const before = Object.fromEntries(Object.entries(totals));
  const oldLeader = order()[0].id;
  PLAYERS.forEach((p) => (totals[p.id] += POINTS[placed[p.id]]));
  played++;

  // show the board first at the old numbers, then let it move
  PLAYERS.forEach((p) => {
    rows[p.id].querySelector(".tot").textContent = before[p.id];
    const d = rows[p.id].querySelector(".delta");
    d.textContent = `+${POINTS[placed[p.id]]}`;
    d.classList.remove("show");
  });
  const prevOrder = [...PLAYERS].sort((a, b) => before[b.id] - before[a.id] || PLAYERS.indexOf(a) - PLAYERS.indexOf(b));
  const max0 = Math.max(...Object.values(before));
  prevOrder.forEach((p, i) => {
    const r = rows[p.id];
    r.style.transition = "none";
    r.style.transform = `translateY(${i * ROW_H}px)`;
    r.querySelector(".fill").style.transition = "none";
    r.querySelector(".fill").style.width = `${(before[p.id] / max0) * 100}%`;
    r.classList.toggle("lead", i === 0);
  });
  $(boardView, "gap").textContent = "";
  $(boardView, "nudge").classList.toggle("show", played >= 2);
  $(boardView, "stActions").style.display = played >= 2 ? "none" : "";
  dots(boardView, (gameIdx) % 3);

  pickView.classList.add("off-left");
  boardView.classList.remove("off-right");

  setTimeout(() => {
    PLAYERS.forEach((p) => {
      rows[p.id].style.transition = "";
      rows[p.id].querySelector(".fill").style.transition = "";
      roll(rows[p.id].querySelector(".tot"), before[p.id], totals[p.id]);
      rows[p.id].querySelector(".delta").classList.add("show");
    });
    layout();
    gapText();
    const g = $(boardView, "gap").querySelector(".n");
    if (g) g.animate?.([{ transform: "scale(1.5)" }, { transform: "scale(1)" }], { duration: 600, easing: "cubic-bezier(.16,1,.3,1)" });
    const nl = order()[0].id;
    if (nl !== oldLeader || placed[nl] === 1) setTimeout(() => celebrate(nl), 450);
  }, reduce ? 0 : 420);
}

$(pickView, "save").addEventListener("click", save);
$(boardView, "next").addEventListener("click", () => {
  gameIdx++;
  setupRound();
  boardView.classList.add("off-right");
  pickView.classList.remove("off-left");
  // the delta chips go quietly
  Object.values(rows).forEach((r) => r.querySelector(".delta").classList.remove("show"));
});

setupRound();
layout();

/* ---------------------------------------------------------------- page chrome */

const nav = document.getElementById("nav");
const sticky = document.getElementById("stickyCta");
const heroCta = document.querySelector('[data-cta="hero"]');
const finalSection = document.querySelector(".final");
const onScroll = () => nav.classList.toggle("solid", scrollY > 24);
onScroll();
addEventListener("scroll", onScroll, { passive: true });

// the floating button appears once the hero button is gone and leaves again at the closing section
let heroGone = false;
let atEnd = false;
const syncSticky = () => {
  const on = heroGone && !atEnd;
  sticky.classList.toggle("show", on);
  document.body.classList.toggle("sticky-on", on);
};
new IntersectionObserver(([e]) => { heroGone = !e.isIntersecting && e.boundingClientRect.top < 0; syncSticky(); }).observe(heroCta);
new IntersectionObserver(([e]) => { atEnd = e.isIntersecting; syncSticky(); }, { threshold: 0.15 }).observe(finalSection);

// reveal on scroll
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  });
}, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
document.querySelectorAll(".reveal").forEach((n, i) => {
  n.style.setProperty("--d", `${(i % 3) * 70}ms`);
  io.observe(n);
});

// the strip of clay pictures: two rows, each list twice so the loop has no seam
const SLUGS = ["catan","azul","splendor","uno","dos","rummy","tiivulised","planet","pikoko","metsas","monopoly-deal","7-wonders","carcassonne","game-of-trains","6-votab","codenames-duet","courtisans","dobble","got-five","halli-galli","hues-and-cues","magic-keys","mmm-juust","outfoxed","pakapikk","qork","saboteur","the-mind","who-did-it","stone-age"];
document.querySelectorAll(".track").forEach((t, row) => {
  const list = row ? [...SLUGS].reverse() : SLUGS;
  const half = Math.ceil(list.length / 2);
  const mine = row ? list.slice(half) : list.slice(0, half);
  const set = [...mine, ...mine];
  set.forEach((s) => {
    const img = new Image();
    img.src = `${ART}/${s}/12.webp`;
    img.alt = "";
    img.loading = "lazy";
    img.width = img.height = 120;
    t.append(img);
  });
});

// confetti in the closing section: cheap CSS pieces
const cf = document.querySelector(".confetti-bg");
if (cf && !reduce) {
  const cols = ["#ffb84d", "#ff6b57", "#f06aa8", "#6aa8ff", "#7ed6a0"];
  for (let i = 0; i < 26; i++) {
    const p = document.createElement("i");
    p.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % cols.length]};animation-duration:${6 + Math.random() * 6}s;animation-delay:${-Math.random() * 10}s;opacity:${0.35 + Math.random() * 0.5}`;
    cf.append(p);
  }
}
