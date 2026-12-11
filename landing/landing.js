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

import { mountDemo } from "./demo.js";
const demoHint = document.getElementById("demoHint");
mountDemo(document.getElementById("screen"), demoHint);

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
