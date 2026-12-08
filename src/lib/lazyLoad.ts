import { lazy, type ComponentType } from "react";

/**
 * React.lazy that can also be fetched ahead of time, so the first tap does not wait for the network.
 * The part stays out of the first download either way.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const lazyWithPreload = <T extends ComponentType<any>>(load: () => Promise<{ default: T }>) => {
  let pending: Promise<{ default: T }> | undefined;
  const preload = () => (pending ??= load());
  return Object.assign(lazy(preload), { preload });
};

/** Runs once the phone has nothing better to do; returns a cancel. */
export const whenIdle = (run: () => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 2000);
  return () => window.clearTimeout(id);
};

// the story and its picture saver (html-to-image) load only when a story is opened, or when the phone is idle
export const WrapStory = lazyWithPreload(() => import("@/components/WrapStory"));
