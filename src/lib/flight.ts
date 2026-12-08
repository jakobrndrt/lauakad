/**
 * What was tapped (a game box, a player's bar) lends its icon, name or score to the sheet that opens,
 * and gets them back when it closes. Parts are marked data-flight and data-flight-target.
 * Copies of them fly above everything while the real ones are hidden at both ends.
 */

// the same curve and length as the sheet (index.css), so the parts and the sheet never drift apart
const EASE = "cubic-bezier(0.25, 0.85, 0.3, 1)";
// close to the sheet's own 0.3 s, so the picture and the sheet arrive together and the hand-over cannot be seen
const IN_MS = 340;
const OUT_MS = 340;
const PARTS = ["icon", "title", "score"] as const;
type Part = (typeof PARTS)[number];

/** Where the lettering is, which for a wide centred heading is much less than its element. */
const textRect = (el: HTMLElement) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  const text = range.getBoundingClientRect();
  // a name cut short ends where its element does
  const box = el.getBoundingClientRect();
  return new DOMRect(text.x, text.y, Math.min(text.width, box.width), text.height);
};

const shift = (rect: DOMRect, dy: number) => new DOMRect(rect.x, rect.y + dy, rect.width, rect.height);

interface Flight {
  copy: HTMLElement;
  /** the transform that lays the copy over where it came from */
  onSource: string;
  /** a cover picture takes over from the icon, so it fades as it arrives */
  fades: boolean;
}

const makeFlight = (part: Part, source: HTMLElement, target: HTMLElement, dy: number): Flight => {
  const dest = shift(target.getBoundingClientRect(), dy);
  const fades = part === "icon" && !(target instanceof HTMLImageElement) && !target.hasAttribute("data-flight-swap");
  let copy: HTMLElement;
  let onSource: string;

  if (part === "icon") {
    const from = source.getBoundingClientRect();
    copy = source.cloneNode() as HTMLElement;
    copy.removeAttribute("class");
    // a cover is a large square, and the icon lands smaller in the middle of it
    const size = fades ? dest.width * 0.55 : dest.width;
    const left = dest.x + (dest.width - size) / 2;
    const top = dest.y + (dest.height - size) / 2;
    Object.assign(copy.style, { left: `${left}px`, top: `${top}px`, width: `${size}px`, height: `${size}px`, objectFit: "contain" });
    onSource = `translate(${from.x - left}px, ${from.y - top}px) scale(${from.width / size})`;
  } else {
    const style = getComputedStyle(target);
    copy = document.createElement("div");
    copy.textContent = target.textContent;
    Object.assign(copy.style, {
      left: `${dest.x}px`,
      top: `${dest.y}px`,
      width: `${dest.width}px`,
      // one by one: the `font` shorthand reads back empty when figure styles are set
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      fontVariantNumeric: style.fontVariantNumeric,
      lineHeight: style.lineHeight,
      letterSpacing: style.letterSpacing,
      textAlign: style.textAlign,
      color: style.color,
    });
    const from = textRect(source);
    const to = shift(textRect(target), dy);
    const scale = parseFloat(getComputedStyle(source).fontSize) / parseFloat(style.fontSize);
    // left edge to left edge, middle to middle
    const x = from.x - dest.x - (to.x - dest.x) * scale;
    const y = from.y + from.height / 2 - dest.y - (to.y + to.height / 2 - dest.y) * scale;
    onSource = `translate(${x}px, ${y}px) scale(${scale})`;
  }

  Object.assign(copy.style, {
    position: "fixed",
    margin: "0",
    zIndex: "10002",
    pointerEvents: "none",
    transformOrigin: "0 0",
    willChange: "transform",
  });
  copy.setAttribute("aria-hidden", "true");
  return { copy, onSource, fades };
};

const onScreen = (rect: DOMRect) =>
  rect.width > 0 && rect.right > 0 && rect.left < window.innerWidth && rect.bottom > 0 && rect.top < window.innerHeight;

/**
 * Flies from the source to the sheet ("in") or back ("out"). Returns a function that ends it at once
 * and shows the real parts again; after an "in" flight the source stays bare until that is called.
 */
export function flight(selector: string, sheet: HTMLElement, direction: "in" | "out"): () => void {
  const from = document.querySelector<HTMLElement>(selector);
  // a source on the page being left behind (inert) is not flown back to
  if (!from || from.closest("[inert]") || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !onScreen(from.getBoundingClientRect())) {
    return () => {};
  }
  // on the way in the sheet is still sliding up; aim for where it will stop
  // (offsetTop is a whole number, and half a pixel of difference shows as a jump at the hand-over)
  const sheetRect = sheet.getBoundingClientRect();
  const dy = direction === "in" ? window.innerHeight - parseFloat(getComputedStyle(sheet).bottom) - sheetRect.height - sheetRect.top : 0;
  const hidden: HTMLElement[] = [];
  const hide = (el: HTMLElement) => {
    // opacity, not visibility: iPhone Safari can leave a cut-off name unpainted after visibility returns
    el.style.opacity = "0";
    hidden.push(el);
  };
  const copies: HTMLElement[] = [];
  const atTarget: HTMLElement[] = [];

  for (const part of PARTS) {
    const source = from.querySelector<HTMLElement>(`[data-flight="${part}"]`);
    const target = sheet.querySelector<HTMLElement>(`[data-flight-target="${part}"]`);
    if (!source || !target || !onScreen(shift(target.getBoundingClientRect(), dy))) continue;
    // a bar showing an earlier game night has another number, which must not turn into the total mid-air
    if (part === "score" && source.textContent !== target.textContent) continue;

    const { copy, onSource, fades } = makeFlight(part, source, target, dy);
    document.body.appendChild(copy);
    copies.push(copy);
    hide(source);
    if (!fades) {
      hide(target);
      atTarget.push(target);
    }

    // a shadow on the sheet's picture grows with the flight instead of appearing when the copy is swapped out
    const shadow = part === "icon" ? getComputedStyle(target).filter : "none";
    const away: Keyframe = { transform: onSource, opacity: 1 };
    const landed: Keyframe = { transform: "none", opacity: fades ? 0 : 1 };
    if (shadow && shadow !== "none") {
      away.filter = "none";
      landed.filter = shadow;
    }
    const frames = direction === "in" ? [away, landed] : [landed.opacity ? landed : { ...landed, opacity: 0.4 }, away];
    copy.animate(frames, { duration: direction === "in" ? IN_MS : OUT_MS, easing: EASE, fill: "both" });
  }

  const anims: Animation[] = [];
  for (const copy of copies) anims.push(...copy.getAnimations());
  let done = false;
  const land = () => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    // on the way in only the sheet's parts come back; the source stays emptied until it is closed
    (direction === "in" ? atTarget : hidden).forEach((el) => (el.style.opacity = ""));
    // the copies stay one more frame, so the real part is painted before they go and nothing blinks
    requestAnimationFrame(() => requestAnimationFrame(() => copies.forEach((copy) => copy.remove())));
  };
  // hand over only when the copies have landed AND the sheet has stopped, however slowly the phone got there
  const waitFor = [...anims, ...(direction === "in" ? sheet.getAnimations() : [])];
  const timer = window.setTimeout(land, (direction === "in" ? IN_MS : OUT_MS) + 600);
  Promise.all(waitFor.map((a) => a.finished.catch(() => {}))).then(land);

  return () => {
    done = true;
    window.clearTimeout(timer);
    copies.forEach((copy) => copy.remove());
    hidden.forEach((el) => (el.style.opacity = ""));
  };
}
