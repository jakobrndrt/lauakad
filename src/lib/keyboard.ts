let proxy: HTMLInputElement | null = null;

export const releaseKeyboard = () => {
  proxy?.remove();
  proxy = null;
};

/**
 * iOS only opens the keyboard when something is focused directly inside a tap.
 * Call this in the tap handler when the real input mounts a moment later: a hidden
 * input opens the keyboard, and focusing the real one afterwards keeps it up.
 */
export const holdKeyboard = () => {
  releaseKeyboard();
  proxy = document.createElement("input");
  proxy.setAttribute("aria-hidden", "true");
  proxy.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
  document.body.appendChild(proxy);
  proxy.focus({ preventScroll: true });
  window.setTimeout(releaseKeyboard, 2000);
};
