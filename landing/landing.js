import "./lugu.css";

const BASE = import.meta.env.BASE_URL;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// installed app users go straight to the app
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) location.replace(`${BASE}app/`);
document.documentElement.classList.add("js");

// hero words come in one by one
$$(".split span").forEach((s, i) => s.style.setProperty("--i", i));

// reveal on scroll
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
$$(".rv").forEach((n, i) => { n.style.setProperty("--d", `${(i % 3) * 90}ms`); io.observe(n); });

// clay strip
const SLUGS = ["catan","azul","splendor","uno","dos","rummy","tiivulised","planet","pikoko","metsas","monopoly-deal","7-wonders","carcassonne","game-of-trains","dobble","halli-galli","magic-keys","mmm-juust","outfoxed","qork","saboteur","the-mind","stone-age","who-did-it"];
const track = $(".track");
[...SLUGS, ...SLUGS].forEach((s) => { const i = new Image(); i.src = `${BASE}app/art/${s}/12.webp`; i.alt = ""; i.loading = "lazy"; i.width = i.height = 104; track.append(i); });

// navbar: more solid once scrolled, tucks away on the way down and returns on the way up
const nav = $("#nav");
let lastY = scrollY;

// the hero phone tilts up and floats as you scroll; the clay pieces drift at different speeds
const stage = $("#heroStage");
const floats = $$(".fl");
// the scrolly: the real app, recorded, scrubbed by scroll
const scrolly = $(".scrolly");
const flow = $("#flow");
const caps = $$(".cap");
const dots = $$(".dots li");
const SCENES = [[3.8, 10.5], [10.8, 23.5], [24, 33], [34, 42], [43, 57.5]];
let cur = SCENES[0][0], target = cur, active = -1, ready = false;
flow.addEventListener("loadedmetadata", () => { ready = true; flow.currentTime = cur; });
// load the whole clip into memory so every browser can jump to any frame instantly
const flowSrc = flow.getAttribute("src");
fetch(flowSrc).then((r) => r.blob()).then((b) => { flow.src = URL.createObjectURL(b); flow.load(); }).catch(() => flow.load());
const setActive = (i) => { if (i === active) return; active = i; caps.forEach((c, k) => c.classList.toggle("on", k === i)); dots.forEach((d, k) => d.classList.toggle("on", k === i)); };
setActive(0);

const lerp = (a, b, t) => a + (b - a) * t;
function frame() {
  const y = scrollY, vh = innerHeight;
  nav.classList.toggle("solid", y > 24);
  nav.classList.toggle("hide", y > lastY + 4 && y > 420 && !(scrolly.getBoundingClientRect().top < 0 && scrolly.getBoundingClientRect().bottom > vh));
  if (y < lastY - 4) nav.classList.remove("hide");
  lastY = y;
  if (!reduce) {
    const r = stage.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, 1 - r.top / vh)); // 0 when it enters, 1 when it reaches the top
    stage.style.setProperty("--rx", `${lerp(14, 0, Math.min(1, p * 1.6))}deg`);
    stage.style.setProperty("--ty", `${lerp(40, -20, p)}px`);
    stage.style.setProperty("--sc", lerp(0.94, 1, Math.min(1, p * 1.4)));
    floats.forEach((f, i) => { const fr = f.getBoundingClientRect(); const d = (fr.top + fr.height / 2 - vh / 2) / vh; f.style.setProperty("--py", `${d * (30 + i * 14)}px`); });
  }
  // scrolly progress
  const r = scrolly.getBoundingClientRect();
  const total = r.height - vh;
  const prog = Math.min(1, Math.max(0, -r.top / total));
  const x = prog * SCENES.length;
  const idx = Math.min(SCENES.length - 1, Math.floor(x));
  const u = Math.min(1, Math.max(0, (x - idx) * 1.18 - 0.05)); // short hold at both ends of every scene
  target = lerp(SCENES[idx][0], SCENES[idx][1], u);
  setActive(idx);
  cur = reduce ? target : lerp(cur, target, 0.16);
  if (ready && Math.abs(flow.currentTime - cur) > 0.025) flow.currentTime = cur;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// keep the looping hero clip going on browsers that pause offscreen videos
const hv = $(".hero-stage .vid");
new IntersectionObserver(([e]) => { e.isIntersecting ? hv.play().catch(() => {}) : hv.pause(); }).observe(hv);
