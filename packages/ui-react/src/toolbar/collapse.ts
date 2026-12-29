import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { fitToolbarSlots, listToolbarCollapseSlots, measureToolbarSlots, partitionToolbarMore, splitToolbarCollapseSlots,
  shownToolbarEntries, shownToolbarRows, subscribeTaskViewport, type QuireKitToolbarEntry, type ToolbarSlotSize } from "@quirekit/ui/shared";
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
  const units = single && (paused || (overflow ? overflow === "collapse" || overflow === "menu" : mobile));
  const { row, fixed } = useMemo(() => units && overflow === "menu" ? partitionToolbarMore(shown) : { row: shown, fixed: empty }, [units, overflow, shown]);
  const resident = fixed.length > 0;
  const slots = useMemo(() => units ? listToolbarCollapseSlots(row) : [], [units, row]);
  const signature = JSON.stringify([units, mobile, sizing, resident, slots.map(({ key, entry, group }) =>
    [key, entry.kind, entry.collapse ?? group?.collapse, entry.text ?? (entry.icon || entry.iconData ? undefined : entry.label), !!(entry.icon || entry.iconData), entry.span, entry.renderer])]);
  const [fit, setFit] = useState({ signature, count: Infinity });
  const cache = useRef(new Map<string, ToolbarSlotSize>());
  const more = useRef(0);
  const restore = useRef(false);
  const count = paused || signature === fit.signature ? fit.count : Infinity;
  const split = useMemo(() => Number.isFinite(count) && units ? splitToolbarCollapseSlots(slots, count) : undefined, [slots, count, units]);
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
    /** Cache measured sizes so a resize can reclaim hidden controls without mounting them for measurement. */
    function measure() {
      if (!element || !element.clientWidth) return;
      const style = getComputedStyle(element);
      const gap = parseFloat(style.columnGap) || 0;
      measureToolbarSlots(cache.current, slots, split?.shown ?? slots, controls.map(node => {
        const bounds = node.getBoundingClientRect();
        return style.direction === "rtl" ? { start: -bounds.right, end: -bounds.left } : { start: bounds.left, end: bounds.right };
      }));
      if (button) more.current = button.getBoundingClientRect().width + gap;
      else if (!more.current) more.current = (controls[0]?.getBoundingClientRect().height ?? 28) + gap;
      const available = element.clientWidth - (parseFloat(style.paddingInlineStart) || 0) - (parseFloat(style.paddingInlineEnd) || 0);
      const next = fitToolbarSlots(cache.current, slots, { available, more: more.current, resident });
      if (next === undefined) return;
      const target = next === slots.length ? Infinity : next;
      if (target === count && fit.signature === signature) return;
      const current = element.ownerDocument.activeElement?.closest<HTMLElement>("[data-qk-toolbar-unit]");
      if (current && element.contains(current) && !splitToolbarCollapseSlots(slots, next).shown.some(slot => slot.key === current.dataset.qkToolbarUnit))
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
  return { mobile, units, shownRows, visible: split?.visible ?? row, collapsed: split?.collapsed ?? empty, fixed, menu: overflow === "menu" && !mobile };
}
