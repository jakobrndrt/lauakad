import { useEffect, useRef, useState } from "react";
import { onLaunchReady } from "@/lib/launch";
import { startSplash, type SplashPlan } from "@/lib/launchSplash";
import { toDayKey } from "@/lib/sessionDate";
import { readSession } from "@/lib/timerSession";

const KEY = "lauakad.launchDay";
/** the longest the splash will wait for data; after this the app shows whatever state it is in */
const GIVE_UP_MS = 7000;

/** full on the first open of the day, short after that, none when a game is being timed */
const decide = (): SplashPlan | null => {
  if (readSession()) return null;
  const today = toDayKey(new Date());
  try {
    const seen = localStorage.getItem(KEY) === today;
    localStorage.setItem(KEY, today);
    return seen ? "short" : "full";
  } catch {
    return "short";
  }
};
const plan = decide();

/** Plays once per app start, above everything, and removes itself when it is done. */
const LaunchSplash = () => {
  const host = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(!plan);

  useEffect(() => {
    if (!plan || !host.current) return;
    const run = startSplash(host.current, plan, () => setGone(true));
    const stop = onLaunchReady(() => run.ready());
    const giveUp = window.setTimeout(() => run.ready(), GIVE_UP_MS);
    return () => {
      stop();
      window.clearTimeout(giveUp);
      run.cancel();
    };
  }, []);

  if (gone) return null;
  return <div ref={host} aria-hidden="true" className="fixed inset-0 z-[10010] overflow-hidden" />;
};

export default LaunchSplash;
