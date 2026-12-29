import { headsIntoSubmenu } from "./intent";
import type { MenuPointerApi, MenuPointerSource } from "./types";

const levels = new WeakMap<HTMLElement, ReturnType<typeof bindLevel>>();

/**
 * @param panel - Open child of the menu receiving a pointer exit.
 * @param target - New hit target after a pointer move or a popup layout change.
 * @returns Whether the pointer entered this panel or one of its portalled descendants.
 */
function containsMenuTarget(panel: HTMLElement, target: EventTarget | null): boolean {
  if (!(target instanceof Node)) return false;
  if (panel.contains(target)) return true;
  // Keyboard navigation may place a grandchild over the original pointer. Portals
  // disconnect the DOM ancestors, so follow only reciprocal menu and trigger links.
  const visited = new Set<Element>();
  let menu = (target instanceof Element ? target : target.parentElement)?.closest('[role="menu"]');
  while (menu?.id && !visited.has(menu)) {
    visited.add(menu);
    const trigger = panel.ownerDocument.getElementById(menu.getAttribute("aria-labelledby") ?? "");
    if (trigger?.getAttribute("aria-controls") !== menu.id) return false;
    if (panel.contains(trigger)) return true;
    menu = trigger.closest('[role="menu"]');
  }
  return false;
}

/**
 * Share one mouse route per mounted menu level. Ark still owns focus, open state,
 * activation and keyboard navigation. Its fixed hover delays cannot distinguish
 * a vertical row change from travel through another row toward a child.
 * @param root - Parent menu content.
 * @returns Child registrations and their shared listener cleanup.
 */
function bindLevel(root: HTMLElement) {
  const children = new Map<HTMLElement, MenuPointerSource>();
  /** @returns Live parent API from a mounted sibling, even if the original trigger left. */
  function parent(): MenuPointerApi {
    return children.values().next().value!.parent;
  }
  const win = root.ownerDocument.defaultView!;
  let current: HTMLElement | undefined;
  let previous: { x: number; y: number } | undefined;
  let bounds: DOMRect | undefined;
  let crossing: HTMLElement | undefined;
  let pause: number | undefined;
  let frame: number | undefined;

  /** Cancel a pending switch when moving again, navigating by keyboard or leaving this level. */
  function cancel(): void {
    if (frame !== undefined) win.cancelAnimationFrame(frame);
    if (pause !== undefined) win.clearTimeout(pause);
    crossing?.removeEventListener("pointerenter", cancel);
    crossing = undefined;
    frame = pause = undefined;
    previous = bounds = undefined;
  }

  /** @param row - Menu trigger. @returns The mounted panel, which may live outside the parent. */
  function panelFor(row: HTMLElement): HTMLElement | null {
    return root.ownerDocument.getElementById(row.getAttribute("aria-controls") ?? "");
  }

  /** @param row - Enabled row under the pointer, absent over headers or embedded controls. */
  function activate(row: HTMLElement | undefined): void {
    const last = current;
    cancel();
    current = row && children.has(row) ? row : undefined;
    if (last && last !== current) {
      // A searchable child can own DOM focus. Keep the parent keyboard-ready on return.
      if (!current && panelFor(last)?.contains(root.ownerDocument.activeElement)) root.focus({ preventScroll: true });
      children.get(last)?.child.setOpen(false);
    }
    const value = row?.dataset.value;
    if (value !== (parent().highlightedValue ?? undefined)) parent().setHighlightedValue(value ?? "");
    if (!current || children.get(current)?.child.open) return;
    // Coalesce rows crossed before one paint without imposing a dwell on every switch.
    frame = win.requestAnimationFrame(() => {
      frame = undefined;
      if (current && parent().open) children.get(current)?.child.setOpen(true);
    });
  }

  /** @param event - Mouse movement captured before the native submenu delay starts. */
  function move(event: PointerEvent): void {
    if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
    if (event.target.closest('[role="menu"]') !== root) return;
    const row = event.target.closest<HTMLElement>('[role^="menuitem"]:not([data-disabled])') ?? undefined;
    const point = { x: event.clientX, y: event.clientY };
    if (row && children.has(row)) event.stopPropagation();
    if (current && row !== current && previous && children.get(current)?.child.open) {
      // Read geometry only on departure. Advancing through intermediate rows
      // shares this measurement until the child is reached or direction changes.
      bounds ??= panelFor(current)?.getBoundingClientRect();
      if (bounds && headsIntoSubmenu(previous, point, bounds)) {
        event.stopPropagation();
        previous = point;
        win.clearTimeout(pause);
        pause = win.setTimeout(() => activate(row), 300);
        return;
      }
    }
    if (row !== current && (current || (row && children.has(row)))) activate(row);
    else if (!row && parent().highlightedValue != null) parent().setHighlightedValue("");
    if (current) {
      if (pause !== undefined) cancel();
      previous = point;
    }
  }

  /** @param event - A trigger or the parent itself is being left with the mouse. */
  function leave(event: PointerEvent): void {
    if (event.pointerType !== "mouse") return;
    if (children.has(event.target as HTMLElement)) {
      // Do not start a second trajectory timer or lock the parent's highlighted row.
      event.stopPropagation();
      return;
    }
    if (event.target !== root || !current) return;
    const panel = panelFor(current);
    if (panel && containsMenuTarget(panel, event.relatedTarget)) {
      cancel();
      return;
    }
    if (panel && previous && headsIntoSubmenu(previous, { x: event.clientX, y: event.clientY }, panel.getBoundingClientRect())) {
      cancel();
      crossing = panel;
      crossing.addEventListener("pointerenter", cancel, { once: true });
      pause = win.setTimeout(() => activate(undefined), 300);
    } else activate(undefined);
  }

  root.addEventListener("pointermove", move, true);
  root.addEventListener("pointerleave", leave, true);
  root.addEventListener("keydown", cancel, true);
  root.addEventListener("pointerdown", cancel, true);
  return {
    children,
    /** @param row - Registered trigger. @param open - Accepted visibility, including keyboard navigation. */
    sync(row: HTMLElement, open: boolean): void {
      if (open === (current === row)) return;
      cancel();
      current = open ? row : undefined;
    },
    /** @param row - Unmounted trigger, including lazy menu teardown. */
    remove(row: HTMLElement): void {
      children.delete(row);
      if (current === row) {
        cancel();
        current = undefined;
      }
      if (children.size) return;
      root.removeEventListener("pointermove", move, true);
      root.removeEventListener("pointerleave", leave, true);
      root.removeEventListener("keydown", cancel, true);
      root.removeEventListener("pointerdown", cancel, true);
      levels.delete(root);
    }
  };
}

/**
 * Join the pointer handling of this menu until its trigger unmounts.
 * @param row - Mounted Ark submenu trigger.
 * @param source - Current parent and child APIs supplied by the framework adapter.
 * @returns State synchronization and cleanup for the mounted trigger.
 */
export function registerSubmenuPointer(row: HTMLElement, source: MenuPointerSource) {
  const root = row.closest<HTMLElement>('[role="menu"]');
  if (!root) return;
  const level = levels.get(root) ?? bindLevel(root);
  levels.set(root, level);
  level.children.set(row, source);
  level.sync(row, source.child.open);
  return {
    /** @param open - Accepted menu state after controlled or keyboard changes. */
    sync(open: boolean): void { level.sync(row, open); },
    /** Release the listener group when its last trigger leaves. */
    dispose(): void { level.remove(row); }
  };
}
