import fs from "node:fs";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** One HTML file: screens grouped by flow, a lightbox to look closely. Pictures are inside, so it can be mailed or published as it is. */
export function writeOverview(file, flows, shots, meta) {
  const known = new Set(flows.map((f) => f.id));
  const sections = flows
    .filter((f) => shots.some((s) => s.flow === f.id))
    .map((f) => {
      const items = shots.filter((s) => s.flow === f.id);
      return `<section id="${f.id}">
  <header><h2>${esc(f.title)}</h2><p>${esc(f.blurb)}</p><span class="count">${items.length} screens</span></header>
  <div class="row">${items
    .map(
      (s) => `<figure class="${s.tall ? "tall" : ""}">
      <div class="phone"><img loading="lazy" src="${s.src}" alt="${esc(s.title)}" data-title="${esc(s.title)}" data-note="${esc(s.note)}"></div>
      <figcaption><b>${esc(s.title)}</b>${s.note ? `<span>${esc(s.note)}</span>` : ""}</figcaption>
    </figure>`,
    )
    .join("")}</div>
</section>`;
    })
    .join("\n");
  const nav = flows.filter((f) => shots.some((s) => s.flow === f.id)).map((f) => `<a href="#${f.id}">${esc(f.title)}</a>`).join("");
  const when = new Date().toLocaleString("et-EE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Tallinn" });
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lauakad screens</title>
<style>
:root{--ink:#2a1a0e;--mute:#8a7566;--bg:#faf3ea;--card:#fff;--line:#eadccb;--accent:#c4501b}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:64px}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
.top{position:sticky;top:0;z-index:5;background:rgba(250,243,234,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line);display:flex;gap:6px;align-items:center;padding:10px 20px;overflow-x:auto;white-space:nowrap}
.top strong{margin-right:10px;font-size:16px}
.top a{color:var(--ink);text-decoration:none;font-size:13px;font-weight:600;padding:6px 12px;border-radius:99px;background:#fff;border:1px solid var(--line)}
.top a:hover{background:var(--ink);color:#fff}
.hero{padding:36px 20px 8px;max-width:1400px;margin:0 auto}
.hero h1{margin:0;font-size:34px;letter-spacing:-.02em}
.hero p{margin:6px 0 0;color:var(--mute)}
section{max-width:1400px;margin:0 auto;padding:34px 20px 8px}
section header{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 14px;margin-bottom:16px}
section h2{margin:0;font-size:22px}
section header p{margin:0;color:var(--mute);flex:1 1 300px}
.count{font-size:12px;color:var(--mute);background:#fff;border:1px solid var(--line);border-radius:99px;padding:2px 10px}
.row{display:flex;gap:22px;overflow-x:auto;padding:6px 4px 22px;scroll-snap-type:x proximity}
figure{margin:0;flex:0 0 auto;width:234px;scroll-snap-align:start}
.phone{border-radius:30px;padding:6px;background:#1d1510;box-shadow:0 18px 30px -18px rgba(60,30,10,.55);height:496px;overflow:hidden;cursor:zoom-in}
.phone img{display:block;width:100%;border-radius:24px;background:#fff}
figure.tall .phone{overflow-y:auto;cursor:default}
figure.tall .phone img{height:auto}
figcaption{margin-top:10px;display:flex;flex-direction:column;gap:2px}
figcaption b{font-size:14px}figcaption span{font-size:12.5px;color:var(--mute)}
footer{max-width:1400px;margin:30px auto 60px;padding:0 20px;color:var(--mute);font-size:12.5px}
#lb{position:fixed;inset:0;background:rgba(20,10,4,.88);display:none;align-items:center;justify-content:center;flex-direction:column;gap:12px;z-index:20;padding:20px}
#lb.on{display:flex}#lb img{max-height:calc(100vh - 100px);max-width:100%;border-radius:22px;box-shadow:0 30px 60px rgba(0,0,0,.5)}
#lb p{color:#fff;margin:0;text-align:center}#lb small{display:block;color:#d9c7b6}
</style></head><body>
<div class="top"><strong>Lauakad</strong>${nav}</div>
<div class="hero"><h1>Every screen, one page</h1>
<p>Phone-size pictures of the app with pretend data (four made-up players), grouped by flow. Click a picture to enlarge, then use ← → to step through.<br>
Made ${esc(when)}${meta.commit ? ` from <code>${esc(meta.branch)}@${esc(meta.commit)}</code>` : ""}. Regenerate with <code>npm run screens</code>.</p></div>
${sections}
<footer>Nothing here touches the real database: the app runs against a pretend Supabase (scripts/screens/mock.mjs). Edit scripts/screens/scenarios.mjs to add or change screens.</footer>
<div id="lb"><img alt=""><p></p></div>
<script>
const imgs=[...document.querySelectorAll('.phone img')],lb=document.getElementById('lb'),big=lb.querySelector('img'),cap=lb.querySelector('p');let at=-1;
const show=i=>{at=(i+imgs.length)%imgs.length;const m=imgs[at];big.src=m.src;cap.innerHTML='<b></b><small></small>';cap.firstChild.textContent=m.dataset.title;cap.lastChild.textContent=m.dataset.note;lb.classList.add('on')};
imgs.forEach((m,i)=>m.addEventListener('click',()=>{if(!m.closest('.tall'))show(i)}));
lb.addEventListener('click',()=>lb.classList.remove('on'));
addEventListener('keydown',e=>{if(!lb.classList.contains('on'))return;if(e.key==='Escape')lb.classList.remove('on');if(e.key==='ArrowRight')show(at+1);if(e.key==='ArrowLeft')show(at-1)});
</script></body></html>`;
  fs.writeFileSync(file, html);
  return file;
}
