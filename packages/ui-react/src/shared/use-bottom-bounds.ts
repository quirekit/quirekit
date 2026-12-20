import { useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";

/**
 * @param trigger - Owner of the layout and visual viewports.
 * @param open - Whether a bottom surface is interactive.
 * @param maxHeight - Optional content constraint.
 * @returns Bottom inset and height available above the software keyboard.
 */
export function useBottomBounds(trigger: RefObject<HTMLElement | null>, open: boolean, maxHeight?: string) {
  const [bounds, set] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    const win = trigger.current?.ownerDocument.defaultView;
    if (!win || !open) return;
    let frame = 0;
    /** Project the visible area into layout coordinates. */
    const measure = () => {
      frame = 0;
      const viewport = win.visualViewport;
      const height = viewport?.height ?? win.innerHeight;
      const available = "calc(" + height + "px - var(--qk-space-group))";
      set({ marginBottom: Math.max(0, win.innerHeight - (viewport?.offsetTop ?? 0) - height),
        maxHeight: maxHeight ? "min(" + available + ", " + maxHeight + ")" : available });
    };
    /** Measure only once during a burst of viewport events. */
    const update = () => { if (!frame) frame = win.requestAnimationFrame(measure); };
    measure();
    win.addEventListener("resize", update);
    win.visualViewport?.addEventListener("resize", update);
    win.visualViewport?.addEventListener("scroll", update);
    return () => {
      win.removeEventListener("resize", update);
      win.visualViewport?.removeEventListener("resize", update);
      win.visualViewport?.removeEventListener("scroll", update);
      if (frame) win.cancelAnimationFrame(frame);
    };
  }, [trigger, open, maxHeight]);
  return bounds;
}
