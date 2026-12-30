import { bindQuireResizeGrip } from "@quirekit/ui/shared";
import type { ClassicSidebarResizeOptions } from "./types";

/** Widths of the left sidebar in CSS pixels; `body` is the room the document always keeps. */
export const classicSidebarWidths = { default: 236, min: 180, max: 480, body: 360 } as const;

const property = "--qk-classic-left-sidebar-width";
const storageKey = "quirekit.classic-editor.outline-width";

/**
 * Lets the left sidebar's divider set its width, which the next visit keeps.
 *
 * Dragging moves only the divider; the sidebar and the pages take the new width
 * once, on release, so no drag sample lays the document out again. A window too
 * narrow for the chosen width shows a narrower sidebar without forgetting the choice.
 *
 * @param grip - Divider at the sidebar's document-facing edge.
 * @param options - Root, sidebar and where the choice is remembered.
 * @returns Cleanup that cancels a drag and removes observers and listeners.
 */
export function bindClassicSidebarResize(grip: HTMLElement, options: ClassicSidebarResizeOptions): () => void {
  const { root, sidebar, notify } = options;
  const storage = options.storage === undefined ? readLocalStorage(root) : options.storage;
  const view = root.ownerDocument.defaultView;
  let chosen = readStoredWidth(storage);
  let frame = 0;
  /** Width when the last measurement was taken; drag previews offset the divider from it. */
  let measured: number = classicSidebarWidths.default;

  /** @returns Bounds for the current window, the current width and the remembered choice. */
  function measure() {
    const aside = sidebar();
    const now = aside?.getBoundingClientRect().width || classicSidebarWidths.default;
    const center = aside?.parentElement?.querySelector<HTMLElement>(":scope > :is(.qk-classic-editor__center, .qk-editor-workspace__center)");
    const room = center ? center.getBoundingClientRect().width + now - classicSidebarWidths.body : classicSidebarWidths.max;
    const max = Math.max(classicSidebarWidths.min, Math.min(classicSidebarWidths.max, Math.floor(room)));
    measured = Math.round(now);
    return { min: classicSidebarWidths.min, max, now: measured, chosen };
  }

  /** @param width - Width to show, or undefined for the default. */
  function show(width: number | undefined): void {
    const value = width === undefined ? "" : `${width}px`;
    if (root.style.getPropertyValue(property) !== value) {
      if (value) root.style.setProperty(property, value);
      else root.style.removeProperty(property);
    }
  }

  /** Narrows a remembered width that leaves the document too little room, and widens it back when there is room again. */
  function fit(): void {
    frame = 0;
    if (!sidebar()) return;
    const limits = measure(), now = chosen === undefined ? limits.now : Math.min(chosen, limits.max);
    if (chosen !== undefined) show(now);
    notify?.({ min: limits.min, max: limits.max, now, dragging: false });
  }

  /** Direction read when the last drag or key began. */
  let sign: 1 | -1 = 1;
  const handle = bindQuireResizeGrip({
    grip,
    enabled: () => sidebar() !== null,
    measure,
    direction: () => sign = view?.getComputedStyle(root).direction === "rtl" ? -1 : 1,
    update(width, commit) {
      if (!commit) {
        // Preview: only the divider follows the pointer.
        grip.style.transform = `translateX(${((width ?? classicSidebarWidths.default) - measured) * sign}px)`;
        return;
      }
      grip.style.removeProperty("transform");
      chosen = width;
      show(width);
      writeStoredWidth(storage, width);
    },
    notify
  });
  show(chosen === undefined ? undefined : Math.min(chosen, classicSidebarWidths.max));
  const observer = view?.ResizeObserver ? new view.ResizeObserver(() => {
    if (!frame && !handle.isDragging()) frame = view.requestAnimationFrame(fit);
  }) : undefined;
  observer?.observe(root);
  // Opening a docked panel narrows the document column without resizing the root.
  const center = sidebar()?.parentElement?.querySelector<HTMLElement>(":scope > :is(.qk-classic-editor__center, .qk-editor-workspace__center)");
  if (center) observer?.observe(center);
  return () => {
    handle.destroy();
    observer?.disconnect();
    if (frame) view?.cancelAnimationFrame(frame);
  };
}

/** @param root - Mounted product root. @returns The page's local storage, or null where it is unavailable. */
function readLocalStorage(root: HTMLElement): Storage | null {
  try { return root.ownerDocument.defaultView?.localStorage ?? null; } catch { return null; }
}

/** @param storage - Where the choice is kept. @returns Remembered width within bounds, or undefined. */
function readStoredWidth(storage: ClassicSidebarResizeOptions["storage"]): number | undefined {
  try {
    const width = Number(storage?.getItem(storageKey) ?? Number.NaN);
    return Number.isFinite(width) ? Math.max(classicSidebarWidths.min, Math.min(classicSidebarWidths.max, Math.round(width))) : undefined;
  } catch { return undefined; }
}

/** @param storage - Where the choice is kept. @param width - New choice, or undefined to forget it. */
function writeStoredWidth(storage: ClassicSidebarResizeOptions["storage"], width: number | undefined): void {
  try {
    if (width === undefined) storage?.removeItem(storageKey);
    else storage?.setItem(storageKey, String(width));
  } catch { /* A full or blocked storage keeps the choice for this page only. */ }
}
