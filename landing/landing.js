import "./landing.css";
import "./variants.css";

const BASE = import.meta.env.BASE_URL;
const ART = `${BASE}app/art`;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// people who installed the app keep landing in the app, not on this page
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) {
  location.replace(`${BASE}app/`);
}
document.documentElement.classList.add("js");

/* ---------------------------------------------------------------- demo */

import { mountDemo } from "./demo.js";
const demoHint = document.getElementById("demoHint");
if (document.getElementById("screen")) mountDemo(document.getElementById("screen"), demoHint);

/* ---------------------------------------------------------------- page chrome */

const nav = document.getElementById("nav");
const onScroll = () => nav.classList.toggle("solid", scrollY > 24);
onScroll();
addEventListener("scroll", onScroll, { passive: true });

// the demo's hint is only useful once the demo is on screen; smooth-scroll to it from "Proovi enne"
document.querySelector(".try-link")?.addEventListener("click", (e) => {
  e.preventDefault();
  document.getElementById("demo").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
});

/* ---- optional sections (present on some page variants only) ---- */
const sp = document.getElementById("storyPreview");
if (sp) import("./demo.js").then((m) => m.mountStoryPreview(sp));

const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
}, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
document.querySelectorAll(".reveal").forEach((n, i) => { n.style.setProperty("--d", `${(i % 3) * 70}ms`); io.observe(n); });

const spinBtn = document.getElementById("spinBtn");
if (spinBtn) {
  const spinImg = document.getElementById("spinImg");
  const spinOut = document.getElementById("spinOut");
  const PICKS = [["Catan", "catan"], ["Azul", "azul"], ["Splendor", "splendor"], ["Uno", "uno"], ["Saboteur", "saboteur"], ["Outfoxed", "outfoxed"], ["Dobble", "dobble"], ["Mmm! Juust", "mmm-juust"], ["The Mind", "the-mind"], ["Pikoko", "pikoko"]];
  let spinning = false;
  spinBtn.addEventListener("click", () => {
    if (spinning) return;
    spinning = true; spinBtn.disabled = true;
    const final = Math.floor(Math.random() * PICKS.length);
    let i = Math.floor(Math.random() * PICKS.length), delay = 70, n = 0;
    const steps = reduce ? 1 : 16 + ((final - i + PICKS.length) % PICKS.length);
    const tick = () => {
      i = (i + 1) % PICKS.length;
      spinImg.src = `${ART}/${PICKS[i][1]}/12.webp`;
      spinOut.textContent = PICKS[i][0];
      spinImg.animate?.([{ transform: "translateY(-10px) scale(0.9)" }, { transform: "none" }], { duration: Math.max(80, delay), easing: "ease-out" });
      if (++n < steps) { delay *= 1.12; setTimeout(tick, delay); }
      else {
        spinOut.textContent = `Täna mängime: ${PICKS[i][0]}!`;
        spinImg.animate?.([{ transform: "scale(0.7) rotate(-12deg)" }, { transform: "scale(1.15) rotate(6deg)", offset: 0.6 }, { transform: "none" }], { duration: 700, easing: "cubic-bezier(0.3, 1.5, 0.5, 1)" });
        spinBtn.textContent = "Keeruta uuesti"; spinBtn.disabled = false; spinning = false;
      }
    };
    tick();
  });
}

/* ---- clay strip (variant 5) and the standings board (variant 3) ---- */
const SLUGS = ["catan","azul","splendor","uno","dos","rummy","tiivulised","planet","pikoko","metsas","monopoly-deal","7-wonders","carcassonne","game-of-trains","6-votab","codenames-duet","courtisans","dobble","got-five","halli-galli","hues-and-cues","magic-keys","mmm-juust","outfoxed","pakapikk","qork","saboteur","the-mind","who-did-it","stone-age"];
document.querySelectorAll(".track").forEach((t, row) => {
  const list = row ? [...SLUGS].reverse() : SLUGS;
  const half = Math.ceil(list.length / 2);
  const mine = row ? list.slice(half) : list.slice(0, half);
  [...mine, ...mine].forEach((s) => { const img = new Image(); img.src = `${ART}/${s}/12.webp`; img.alt = ""; img.loading = "lazy"; img.width = img.height = 120; t.append(img); });
});
const board = document.getElementById("board");
if (board) {
  const run = () => board.querySelectorAll("em[data-to]").forEach((n) => {
    const to = +n.dataset.to, t0 = performance.now();
    const f = (t) => { const k = Math.min(1, (t - t0) / 1100); n.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); };
    reduce ? (n.textContent = to) : requestAnimationFrame(f);
  });
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { board.classList.add("in"); run(); o.disconnect(); } }, { threshold: 0.4 }).observe(board);
}
