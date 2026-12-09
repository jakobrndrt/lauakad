// true from the moment the app is opened until the race has taken its cue; coming back from the background does not reset it
let fresh = true;

export const isFreshLaunch = () => fresh;
export const endFreshLaunch = () => {
  fresh = false;
};

// the app says when its first screen has what it needs; the launch splash waits for it (see LaunchSplash)
let appReady = false;
const readyListeners = new Set<() => void>();
export const markLaunchReady = () => {
  if (appReady) return;
  appReady = true;
  readyListeners.forEach((fn) => fn());
};
export const onLaunchReady = (fn: () => void) => {
  if (appReady) fn();
  else readyListeners.add(fn);
  return () => readyListeners.delete(fn);
};
