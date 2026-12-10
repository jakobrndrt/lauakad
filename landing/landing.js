import "./landing.css";
import "./analytics.js";

const BASE = import.meta.env.BASE_URL;
const ART = `${BASE}app/art`;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// people who installed the app keep landing in the app, not on this page
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) {
  location.replace(`${BASE}app/`);
}
document.documentElement.classList.add("js");

/* ---------------------------------------------------------------- demo */

import { mountDemo, mountStoryPreview } from "./demo.js";
const demoHint = document.getElementById("demoHint");
mountDemo(document.getElementById("screen"), demoHint);
mountStoryPreview(document.getElementById("storyPreview"));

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

// "Keeruta": the same idea as the app's game spinner, in miniature
const spinBtn = document.getElementById("spinBtn");
const spinImg = document.getElementById("spinImg");
const spinOut = document.getElementById("spinOut");
const PICKS = [["Catan", "catan"], ["Azul", "azul"], ["Splendor", "splendor"], ["Uno", "uno"], ["Saboteur", "saboteur"], ["Outfoxed", "outfoxed"], ["Dobble", "dobble"], ["Mmm! Juust", "mmm-juust"], ["The Mind", "the-mind"], ["Pikoko", "pikoko"]];
let spinning = false;
spinBtn.addEventListener("click", () => {
  if (spinning) return;
  spinning = true;
  spinBtn.disabled = true;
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
      spinBtn.textContent = "Keeruta uuesti";
      spinBtn.disabled = false;
      spinning = false;
    }
  };
  tick();
});

// pass it on: the share sheet on phones, the link on the clipboard elsewhere
const shareBtn = document.getElementById("shareBtn");
shareBtn.addEventListener("click", async () => {
  const data = { title: "Lauakad", text: "Lauamängude pingerida sõpradega. Tasuta.", url: location.origin + BASE };
  try {
    if (navigator.share) await navigator.share(data);
    else { await navigator.clipboard.writeText(data.url); shareBtn.textContent = "Link kopeeritud"; }
  } catch { /* cancelled */ }
});
