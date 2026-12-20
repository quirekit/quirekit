import { createContext, useId, useContext, useLayoutEffect, useRef, type KeyboardEvent, type RefObject } from "react";
import {
  resolveToolbarNavigationTarget, resolveToolbarTabStop, revealElement, type QuireKitToolbarOrientation
} from "@quirekit/ui/shared";

export const Orientation = createContext<QuireKitToolbarOrientation | undefined>(undefined);
/** Use the toolbar's resolved mode so an explicit mobile toolbar also suppresses hover hints on desktop. */
export const MobileToolbar = createContext(false);

/** @param root - Owning toolbar. @param target - Native event target. @returns Only an item in this toolbar. */
export function ownedItem(root: HTMLElement, target: EventTarget | null) {
  const item = target instanceof Element ? target.closest<HTMLElement>("[data-qk-toolbar-item]") : null;
  return item?.closest('[role="toolbar"]') === root ? item : null;
}

/** @param root - Owning toolbar. @returns Roving items in physical DOM order, excluding nested toolbars. */
function entries(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-qk-toolbar-item]"))
    .filter(element => ownedItem(root, element) === element)
    .map(element => ({ element, id: element.dataset.qkToolbarItem!, disabled: element.hasAttribute("disabled") || element.getAttribute("aria-disabled") === "true" || !!element.closest("[hidden]") }));
}

/**
 * @param root - Local toolbar, excluding content portalled outside it.
 * @param viewport - Scrollable row.
 * @param orientation - Arrow key policy.
 * @param loop - Whether arrows wrap at the ends.
 * @returns Handlers shared by actions and toggles.
 */
export function useNavigation(root: RefObject<HTMLDivElement | null>, viewport: RefObject<HTMLDivElement | null>,
  orientation: QuireKitToolbarOrientation, loop: boolean) {
  const preferred = useRef<string | undefined>(undefined);

  /** @param target - Optional newly focused control. */
  function reconcile(target?: HTMLElement) {
    if (!root.current) return;
    const items = entries(root.current);
    preferred.current = resolveToolbarTabStop(items, target?.dataset.qkToolbarItem ?? preferred.current);
    for (const { element, id } of items) element.tabIndex = id === preferred.current ? 0 : -1;
  }

  useLayoutEffect(() => {
    const node = root.current!;
    reconcile();
    // React may insert, disable or reorder children without rendering this root.
    const observer = new MutationObserver(() => reconcile());
    observer.observe(node, { subtree: true, childList: true, attributes: true, attributeFilter: ["disabled", "aria-disabled", "hidden"] });
    return () => observer.disconnect();
  }, [root]);

  /** @param event - Key on an item in this scope. */
  function move(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented) return;
    const node = event.currentTarget;
    const item = ownedItem(node, event.target);
    if (!item) return;
    const items = entries(node);
    const direction = getComputedStyle(node).direction === "rtl" ? "rtl" : "ltr";
    const next = resolveToolbarNavigationTarget(items, item.dataset.qkToolbarItem!, event.key, { orientation, direction, loop });
    if (next === undefined) return;
    event.preventDefault();
    items.find(entry => entry.id === next)?.element.focus();
  }

  /** @param target - Newly focused element. */
  function focus(target: EventTarget) {
    const item = root.current && ownedItem(root.current, target);
    if (!item) return;
    reconcile(item);
    const row = viewport.current;
    if (row && row.scrollWidth > row.clientWidth) revealElement(item, row, getComputedStyle(row).direction === "rtl");
  }
  return { move, focus };
}

/**
 * @param disabled - Whether a custom native button is unavailable.
 * @returns Stable identity, element ref and native props for a custom roving target.
 */
export function useQuireToolbarItem(disabled: boolean | (() => boolean) = false) {
  const id = useId();
  const element = useRef<HTMLButtonElement>(null);
  if (!useContext(Orientation)) throw new Error("Toolbar controls require a QuireToolbar");
  const blocked = typeof disabled === "function" ? disabled() : disabled;
  const itemProps = { id, ref: element, "aria-disabled": blocked || undefined,
    "data-qk-toolbar-item": id, tabIndex: -1, type: "button" as const };
  return { id, element, itemProps };
}
