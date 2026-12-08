import { getPlayerSlot } from "@/data/gamesData";
import { getDisplayName } from "@/lib/playerNames";

const SHAPE = "polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)";
// solid where it comes over the lid, thinning out downwards
const FADE = "linear-gradient(#000 35%, rgba(0,0,0,0.25))";

const tone = (name: string) => `hsl(var(--p-${getPlayerSlot(name)}-main))`;
const mix = (colour: string, other: string) => `color-mix(in srgb, ${colour}, ${other})`;

/** A cloud of the leader's colour, or of everyone's who shares the lead, melting where they meet. */
const cloud = (names: string[]) => {
  const colours = names.map(tone);
  if (colours.length === 1) {
    const [c] = colours;
    return `radial-gradient(circle at 28% 22%, ${mix(c, "white 30%")}, transparent 55%),
      radial-gradient(circle at 78% 82%, ${mix(c, "black 22%")}, transparent 60%), ${c}`;
  }
  const share = 100 / colours.length;
  // each colour holds the middle of its slice and blends over the edges into the next
  const stops = colours.map((c, i) => `${c} ${share * i + share * 0.2}% ${share * (i + 1) - share * 0.2}%`);
  return `conic-gradient(from ${colours.length === 2 ? 245 : 0}deg, ${stops.join(", ")}, ${colours[0]} 100%)`;
};

/** Hangs over a box from the top, showing who leads that game. */
const LeaderRibbon = ({ names }: { names: string[] }) => (
  <span
    role="img"
    aria-label={`${names.length > 1 ? "Viik" : "Juhib"}: ${names.map(getDisplayName).join(", ")}`}
    className="relative block h-[44px] w-[24px] shrink-0"
    style={{ filter: `drop-shadow(0 3px 5px ${mix(tone(names[0]), "transparent 75%")})` }}
  >
    <span
      className="absolute inset-0"
      style={{ background: cloud(names), clipPath: SHAPE, WebkitMaskImage: FADE, maskImage: FADE }}
    />
  </span>
);

export default LeaderRibbon;
