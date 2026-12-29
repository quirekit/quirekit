import { useEffect, useState } from "react";

/**
 * Activates a menu-launched task after the closing menu restores focus to its trigger.
 * @param active - Keep false when a persistent owner has no pending task.
 * @returns Whether the dialog or sheet can now take focus. File choosers still open synchronously.
 */
export function useMenuTaskReady(active = true): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!active) { setReady(false); return; }
    const source = document.activeElement?.closest('[role="menu"], [role="dialog"]');
    // A bottom sheet first releases its focused row, then restores the trigger in
    // the following frame. A removed trigger must never block the next dialog.
    let exitFrames = 2;
    /** Let the menu own focus restoration, including when the user moved elsewhere. */
    function activate() {
      const focused = document.activeElement;
      // When React already unmounted the source, body still precedes Ark's focus return.
      const exiting = source && (!source.isConnected || source.getAttribute("data-state") === "closed");
      if (exitFrames > 0 && (focused === document.body || (exiting && source.contains(focused)))) {
        exitFrames--;
        frame = requestAnimationFrame(activate);
      } else setReady(true);
    }
    let frame = requestAnimationFrame(activate);
    return () => cancelAnimationFrame(frame);
  }, [active]);
  return active && ready;
}
