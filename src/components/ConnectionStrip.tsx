import { WifiOff } from "@/lib/icons";
import { useGames } from "@/contexts/GamesContext";

/** Says when results are waiting for a connection, so nobody wonders whether a round was kept. */
const ConnectionStrip = () => {
  const { online, pendingSaves } = useGames();
  if (online && !pendingSaves) return null;

  const waiting =
    pendingSaves === 1 ? "1 tulemus ootab saatmist" : `${pendingSaves} tulemust ootavad saatmist`;
  const text = !online ? (pendingSaves ? `Ei ole ühendust · ${waiting}` : "Ei ole ühendust") : `${waiting}…`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[10001] flex justify-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))]"
    >
      <span className="flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-body-sm font-semibold text-background shadow-lg animate-fade-in">
        {!online && <WifiOff aria-hidden className="h-4 w-4" />}
        {text}
      </span>
    </div>
  );
};

export default ConnectionStrip;
