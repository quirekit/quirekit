import { useLayoutEffect, useState, type RefObject } from "react";
import { readScrollOffset, scrollWithWheel, writeScrollOffset } from "@quirekit/ui/shared";

const empty = { overflow: false, previous: false, next: false, rtl: false };

/**
 * @param viewport - The toolbar's only scroll owner.
 * @param enabled - Only horizontal scroll mode needs measurement.
 * @returns Logical page navigation and edge availability.
 */
export function useScroll(viewport: RefObject<HTMLDivElement | null>, enabled: boolean) {
  const [edges, setEdges] = useState(empty);
  useLayoutEffect(() => {
    if (!enabled) return;
    const row = viewport.current!;
    const root = row.parentElement!;
    const content = row.firstElementChild!;
    let current = empty;

    /** Compare with the full host width so arrows never force their own presence. */
    function measure() {
      const style = getComputedStyle(root);
      const width = root.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const overflow = width > 0 && content.scrollWidth > width + 1;
      const rtl = style.direction === "rtl";
      const offset = readScrollOffset(row, rtl);
      const previous = overflow && offset > 1;
      const next = overflow && offset < row.scrollWidth - row.clientWidth - 1;
      if (current.overflow === overflow && current.previous === previous && current.next === next && current.rtl === rtl) return;
      current = { overflow, previous, next, rtl };
      setEdges(current);
    }
    /** @param event - Native wheel input, with passive handling disabled only inside the strip. */
    function wheel(event: WheelEvent) {
      if (current.overflow && scrollWithWheel(row, current.rtl, event)) measure();
    }

    setEdges(empty);
    measure();
    const resize = new ResizeObserver(measure);
    for (const node of [root, row, content]) resize.observe(node);
    const observer = new MutationObserver(measure);
    observer.observe(content, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
    for (let node: HTMLElement | null = root; node; node = node.parentElement) {
      observer.observe(node, { attributes: true, attributeFilter: ["dir", "class", "style"] });
    }
    row.addEventListener("wheel", wheel, { passive: false });
    row.addEventListener("scroll", measure, { passive: true });
    return () => {
      resize.disconnect();
      observer.disconnect();
      row.removeEventListener("wheel", wheel);
      row.removeEventListener("scroll", measure);
    };
  }, [viewport, enabled]);

  /** @param step - Logical previous or next page. */
  function scroll(step: -1 | 1) {
    const row = viewport.current!;
    const reduced = row.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches;
    writeScrollOffset(row, readScrollOffset(row, edges.rtl) + step * Math.max(1, row.clientWidth * 0.8),
      edges.rtl, reduced ? "instant" : "smooth");
  }
  return { ...(enabled ? edges : empty), scroll };
}
