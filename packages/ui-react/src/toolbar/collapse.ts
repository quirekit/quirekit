import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { listToolbarCollapseSlots, splitToolbarCollapseSlots, resolveQuireKitToolbarVisibleUnits,
  shownToolbarEntries, shownToolbarRows, subscribeTaskViewport, type QuireKitToolbarEntry } from "@quirekit/ui/shared";
import type { QuireToolbarProps } from "./types";

const empty: readonly QuireKitToolbarEntry[] = [];

/**
 * @param root - Owner of the measured controls.
 * @param props - Display policy and contributions.
 * @param paused - Preserve the active overflow panel, including its exit transition.
 * @returns Mobile policy and measured partitions in document order.
 */
export function useToolbarLayout(root: RefObject<HTMLElement | null>, props: QuireToolbarProps, paused: boolean) {
  const { mode, overflow, children, items, rows, sizing, orientation } = props;
  const [small, resize] = useState(false);
  useLayoutEffect(() => {
    if (mode === "auto" && root.current)
      return subscribeTaskViewport(root.current.ownerDocument, value => resize(value === "bottom"))?.release;
  }, [mode, root]);
  const mobile = mode === "mobile" || (mode === "auto" && small);
  const configured = children == null;
  const shownRows = useMemo(() => configured && rows ? shownToolbarRows(rows, mobile) : undefined, [configured, rows, mobile]);
  const shown = useMemo(() => shownToolbarEntries(items ?? empty, mobile), [items, mobile]);
  const single = configured && !rows && !!items && orientation !== "vertical";
  const units = single && (paused || (overflow ? overflow === "collapse" : mobile));
  const slots = useMemo(() => units ? listToolbarCollapseSlots(shown) : [], [units, shown]);
  const signature = JSON.stringify([units, mobile, sizing, slots.map(({ key, entry }) =>
    [key, entry.kind, entry.text ?? (entry.icon || entry.iconData ? undefined : entry.label), !!(entry.icon || entry.iconData), entry.span, entry.renderer])]);
  const [fit, setFit] = useState({ signature, count: Infinity });
  const cache = useRef(new Map<string, number>());
  const more = useRef(0);
  const restore = useRef(false);
  const count = paused || signature === fit.signature ? fit.count : Infinity;
  useLayoutEffect(() => {
    if (restore.current) {
      root.current?.querySelector<HTMLButtonElement>("[data-qk-toolbar-more] button")?.focus();
      restore.current = false;
    }
    const element = root.current;
    if (!element || !units || paused) return;
    if (signature !== fit.signature) { cache.current.clear(); more.current = 0; }
    const controls = [...element.querySelectorAll<HTMLElement>("[data-qk-toolbar-unit]")].filter(node => node.closest('[role="toolbar"]') === element);
    const button = element.querySelector<HTMLElement>("[data-qk-toolbar-more]");
    /** Cache measured advances so a resize can reclaim hidden controls without mounting them for measurement. */
    function measure() {
      if (!element || !element.clientWidth) return;
      const style = getComputedStyle(element);
      const gap = parseFloat(style.columnGap) || 0;
      let previous: number | undefined;
      for (const node of controls) {
        const bounds = node.getBoundingClientRect();
        const end = style.direction === "rtl" ? -bounds.left : bounds.right;
        cache.current.set(node.dataset.qkToolbarUnit!, previous === undefined ? bounds.width : end - previous);
        previous = end;
      }
      if (button) more.current = button.getBoundingClientRect().width + gap;
      else if (!more.current) more.current = (controls[0]?.getBoundingClientRect().height ?? 28) + gap;
      if (slots.some(slot => !cache.current.has(slot.key))) return;
      const available = element.clientWidth - (parseFloat(style.paddingInlineStart) || 0) - (parseFloat(style.paddingInlineEnd) || 0);
      const next = resolveQuireKitToolbarVisibleUnits(slots.map(slot => ({
        advance: cache.current.get(slot.key)!, separator: slot.entry.kind === "separator"
      })), available, more.current);
      const target = next === slots.length ? Infinity : next;
      if (target === count && fit.signature === signature) return;
      const current = element.ownerDocument.activeElement?.closest<HTMLElement>("[data-qk-toolbar-unit]");
      if (current && element.contains(current) && slots.findIndex(slot => slot.key === current.dataset.qkToolbarUnit) >= next)
        restore.current = true;
      setFit(old => old.count === target && old.signature === signature ? old : { signature, count: target });
    }
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const node of controls) observer.observe(node);
    if (button) observer.observe(button);
    return () => observer.disconnect();
    // The signature intentionally excludes payload, pressed state and other non-geometric inputs.
  }, [signature, fit.signature, count, paused, units, root]);
  const split = useMemo(() => Number.isFinite(count) && units ? splitToolbarCollapseSlots(slots, count) : undefined, [slots, count, units]);
  return { mobile, units, shownRows, visible: split?.visible ?? shown, collapsed: split?.collapsed ?? empty };
}
