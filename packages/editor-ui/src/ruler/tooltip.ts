import { editorRulerClass } from "./class-names";
import type { EditorRulerAppearance } from "./types";

/** Construction options of one ruler tooltip controller. */
export interface EditorRulerTooltipOptions {
  /** Positioning root that also clamps the tooltip. */ readonly root: HTMLElement;
  /** Ruler track whose lower edge anchors the tooltip. */ readonly track: HTMLElement;
  /** Controls that show their `data-ruler-tooltip` copy. */ readonly targets: readonly HTMLElement[];
  /** Hover delay in milliseconds; focus and drag stay immediate. */ readonly hoverDelayMs?: number;
  /** Host naming. */ readonly appearance: Pick<EditorRulerAppearance, "legacyClassPrefix" | "tooltipIdPrefix">;
}

/** Shared tooltip surface of one mounted ruler. */
export interface EditorRulerTooltipController {
  /** Stable tooltip element. */ readonly element: HTMLElement;
  /** Shows and pins feedback to the dragged control. @param target - Dragged control. */ pin(target: HTMLElement): void;
  /** Releases the dragged control and closes the tooltip. */ unpin(): void;
  /** Re-reads copy and geometry of the visible target. */ refresh(): void;
  /** Closes any scheduled or visible tooltip. */ hide(): void;
  /** Removes listeners, timers, accessibility links and DOM. */ destroy(): void;
}

let sequence = 0;

/**
 * Creates one reusable tooltip for all controls of a mounted ruler.
 * @param options - Root, track, targets, timing and naming. @returns Tooltip surface and listener lifecycle.
 */
export function createEditorRulerTooltipController(options: EditorRulerTooltipOptions): EditorRulerTooltipController {
  const document = options.root.ownerDocument, window = document.defaultView, element = document.createElement("div");
  const hoverDelayMs = options.hoverDelayMs ?? 320, releases: (() => void)[] = [];
  let activeTarget: HTMLElement | undefined, pinnedTarget: HTMLElement | undefined, openTimer: number | undefined;
  sequence += 1;
  element.id = `${options.appearance.tooltipIdPrefix ?? "qk-editor-ruler-tooltip"}-${sequence}`;
  element.className = editorRulerClass("tooltip", options.appearance);
  element.setAttribute("role", "tooltip");
  element.hidden = true;
  options.root.append(element);

  /** Clears a delayed hover open. */
  function clearScheduledOpen(): void {
    if (openTimer === undefined) return;
    window?.clearTimeout(openTimer);
    openTimer = undefined;
  }
  /** @param target - Control providing copy and geometry. */
  function open(target: HTMLElement): void {
    clearScheduledOpen();
    const copy = target.dataset.rulerTooltip;
    if (copy === undefined || target.hidden || !target.isConnected) { hide(); return; }
    if (activeTarget !== target) activeTarget?.removeAttribute("aria-describedby");
    activeTarget = target;
    target.setAttribute("aria-describedby", element.id);
    element.textContent = copy;
    element.hidden = false;
    position(target);
  }
  /** @param target - Hovered control. */
  function scheduleOpen(target: HTMLElement): void {
    clearScheduledOpen();
    if (window === null) { open(target); return; }
    openTimer = window.setTimeout(() => open(target), hoverDelayMs);
  }
  /** Clamps the tooltip body to the root while keeping its arrow on the target. @param target - Active control. */
  function position(target: HTMLElement): void {
    const rootRect = options.root.getBoundingClientRect(), trackRect = options.track.getBoundingClientRect(), targetRect = target.getBoundingClientRect();
    const targetCenter = targetRect.left + targetRect.width / 2 - rootRect.left, width = element.offsetWidth;
    const left = Math.min(Math.max(targetCenter - width / 2, 8), Math.max(8, rootRect.width - width - 8));
    element.style.left = `${left}px`;
    element.style.top = `${trackRect.bottom - rootRect.top + 10}px`;
    element.style.setProperty("--qk-editor-ruler-tooltip-arrow-x", `${Math.min(Math.max(targetCenter - left, 12), width - 12)}px`);
  }
  /** Closes scheduled or visible feedback. */
  function hide(): void {
    clearScheduledOpen();
    activeTarget?.removeAttribute("aria-describedby");
    activeTarget = undefined;
    element.hidden = true;
  }
  for (const target of options.targets) {
    const enter = () => scheduleOpen(target), leave = () => { if (pinnedTarget === undefined) hide(); }, focus = () => open(target);
    target.addEventListener("pointerenter", enter);
    target.addEventListener("pointerleave", leave);
    target.addEventListener("focus", focus);
    target.addEventListener("blur", leave);
    releases.push(() => {
      target.removeEventListener("pointerenter", enter);
      target.removeEventListener("pointerleave", leave);
      target.removeEventListener("focus", focus);
      target.removeEventListener("blur", leave);
    });
  }
  return {
    element,
    pin(target) { pinnedTarget = target; open(target); },
    unpin() { pinnedTarget = undefined; hide(); },
    refresh() { if (activeTarget !== undefined) open(activeTarget); },
    hide,
    destroy() {
      pinnedTarget = undefined;
      hide();
      for (const release of releases.splice(0)) release();
      element.remove();
    }
  };
}
