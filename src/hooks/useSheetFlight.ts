import { useLayoutEffect, useRef } from "react";
import { flight } from "@/lib/flight";

/**
 * Flies the shared parts from what was tapped into a sheet when it opens, and back when it closes.
 * Put the returned ref on the sheet. Pass no `source` selector match to open without a flight.
 */
export function useSheetFlight(open: boolean, source: string, flyIn = true) {
  const sheet = useRef<HTMLDivElement>(null);
  const end = useRef<() => void>(() => {});
  const wasOpen = useRef(false);

  useLayoutEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    const fly = (direction: "in" | "out") => {
      end.current();
      if (sheet.current) end.current = flight(source, sheet.current, direction);
    };
    if (!open) {
      fly("out");
      return;
    }
    if (!flyIn) return;
    // the sheet is only in the page a frame after it is asked for
    const frame = requestAnimationFrame(() => fly("in"));
    return () => cancelAnimationFrame(frame);
  }, [open, source, flyIn]);

  // if the sheet goes away mid-flight, the source gets its parts back
  useLayoutEffect(() => () => end.current(), []);

  return sheet;
}
