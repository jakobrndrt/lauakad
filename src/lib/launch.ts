// true from the moment the app is opened until the race has taken its cue; coming back from the background does not reset it
let fresh = true;

export const isFreshLaunch = () => fresh;
export const endFreshLaunch = () => {
  fresh = false;
};
