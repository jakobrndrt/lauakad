import { useEffect, useState } from "react";

const read = () => {
  const viewport = window.visualViewport;
  const full = document.documentElement.clientHeight;
  if (!viewport) return { height: full, keyboard: 0 };
  return {
    height: viewport.height,
    // iOS lays the keyboard over the page; this is how much of the bottom it covers.
    keyboard: Math.max(0, Math.round(full - viewport.height - viewport.offsetTop)),
  };
};

/** The part of the screen that is not behind the on-screen keyboard. */
export const useVisibleViewport = () => {
  const [state, setState] = useState(read);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setState(read());
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    update();
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);

  return state;
};
