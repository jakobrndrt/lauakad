/**
 * The icon and name of a game box travel to their places on the game's sheet, and back.
 * Copies of them fly above everything while the real ones are hidden at both ends.
 */

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const IN_MS = 420;
const OUT_MS = 340;
const PARTS = ["icon", "title"] as const;
type Part = (typeof PARTS)[number];

/** Where the lettering is, which for a wide centred heading is much less than its box. */
const textRect = (el: HTMLElement) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  const text = range.getBoundingClientRect();
  // a name cut short on the box ends where the box does
  const box = el.getBoundingClientRect();
  return new DOMRect(text.x, text.y, Math.min(text.width, box.width), text.height);
};

const shift = (rect: DOMRect, dy: number) => new DOMRect(rect.x, rect.y + dy, rect.width, rect.height);

interface Flight {
  copy: HTMLElement;
  /** the transform that lays the copy over the box */
  onBox: string;
  /** a cover picture takes over from the icon, so it fades as it arrives */
  fades: boolean;
}

const makeFlight = (part: Part, source: HTMLElement, target: HTMLElement, dy: number): Flight => {
  const dest = shift(target.getBoundingClientRect(), dy);
  const fades = part === "icon" && !(target instanceof HTMLImageElement);
  let copy: HTMLElement;
  let onBox: string;

  if (part === "icon") {
    const from = source.getBoundingClientRect();
    copy = source.cloneNode() as HTMLElement;
    copy.removeAttribute("class");
    // a cover is a large square, and the icon lands smaller in the middle of it
    const size = fades ? dest.width * 0.55 : dest.width;
    const left = dest.x + (dest.width - size) / 2;
    const top = dest.y + (dest.height - size) / 2;
    Object.assign(copy.style, { left: `${left}px`, top: `${top}px`, width: `${size}px`, height: `${size}px`, objectFit: "contain" });
    onBox = `translate(${from.x - left}px, ${from.y - top}px) scale(${from.width / size})`;
  } else {
    const style = getComputedStyle(target);
    copy = document.createElement("div");
    copy.textContent = target.textContent;
    Object.assign(copy.style, {
      left: `${dest.x}px`,
      top: `${dest.y}px`,
      width: `${dest.width}px`,
      font: style.font,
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
    onBox = `translate(${x}px, ${y}px) scale(${scale})`;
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
  return { copy, onBox, fades };
};

const onScreen = (rect: DOMRect) =>
  rect.width > 0 && rect.right > 0 && rect.left < window.innerWidth && rect.bottom > 0 && rect.top < window.innerHeight;

/**
 * Flies from the box to the sheet ("in") or back ("out"). Returns a function that ends it at once
 * and shows the real parts again; after an "in" flight the box stays bare until that is called.
 */
export function boxFlight(gameId: string, sheet: HTMLElement, direction: "in" | "out"): () => void {
  const box = document.querySelector<HTMLElement>(`[data-game-box="${gameId}"]`);
  if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !onScreen(box.getBoundingClientRect())) {
    return () => {};
  }
  // on the way in the sheet is still sliding up; aim for where it will stop
  const dy = direction === "in" ? sheet.offsetTop - sheet.getBoundingClientRect().top : 0;
  const hidden: HTMLElement[] = [];
  const hide = (el: HTMLElement) => {
    el.style.visibility = "hidden";
    hidden.push(el);
  };
  const copies: HTMLElement[] = [];
  const atTarget: HTMLElement[] = [];

  for (const part of PARTS) {
    const source = box.querySelector<HTMLElement>(`[data-flight="${part}"]`);
    const target = sheet.querySelector<HTMLElement>(`[data-flight-target="${part}"]`);
    if (!source || !target || !onScreen(shift(target.getBoundingClientRect(), dy))) continue;

    const { copy, onBox, fades } = makeFlight(part, source, target, dy);
    document.body.appendChild(copy);
    copies.push(copy);
    hide(source);
    if (!fades) {
      hide(target);
      atTarget.push(target);
    }

    const away = { transform: onBox, opacity: 1 };
    const landed = { transform: "none", opacity: fades ? 0 : 1 };
    const frames = direction === "in" ? [away, landed] : [landed.opacity ? landed : { ...landed, opacity: 0.4 }, away];
    copy.animate(frames, { duration: direction === "in" ? IN_MS : OUT_MS, easing: EASE, fill: "both" });
  }

  const land = () => {
    window.clearTimeout(timer);
    copies.forEach((copy) => copy.remove());
    // on the way in only the sheet's parts come back; the box stays emptied until it is closed
    (direction === "in" ? atTarget : hidden).forEach((el) => (el.style.visibility = ""));
  };
  const timer = window.setTimeout(land, direction === "in" ? IN_MS : OUT_MS);

  return () => {
    land();
    hidden.forEach((el) => (el.style.visibility = ""));
  };
}
