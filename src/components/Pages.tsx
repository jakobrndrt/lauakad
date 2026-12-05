import { useLocation } from "react-router-dom";
import Games from "@/pages/Games";
import Standings from "@/pages/Standings";
import { cn } from "@/lib/utils";

// built once, so a switch only moves the strips and does not redraw what is on them
const SCREENS = [<Standings />, <Games />];

/**
 * Standings and games side by side, sliding like two screens of one strip.
 * Both stay mounted, so a switch has nothing to load and each page keeps its place.
 * The slide is a CSS transition: the phone's compositor runs it, so busy scripts cannot make it stutter.
 */
const Pages = () => {
  const { pathname } = useLocation();
  const index = pathname === "/games" ? 1 : 0;
  const place = (i: number) => (i === index ? "0%" : i < index ? "-100%" : "100%");

  return (
    <div className="fixed inset-0 overflow-hidden">
      {SCREENS.map((screen, i) => (
        <div
          key={i}
          style={{ transform: `translate3d(${place(i)}, 0, 0)` }}
          // contained, so anything fixed inside a page travels with it
          className={cn(
            "absolute inset-0 will-change-transform [contain:layout_paint]",
            "transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            i !== index && "pointer-events-none",
          )}
          {...(i !== index && { inert: "", "aria-hidden": true })}
        >
          {screen}
        </div>
      ))}
    </div>
  );
};

export default Pages;
