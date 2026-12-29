import type { Board } from "../../session";
import type { WhiteboardControl } from "../../types";
import { button, iconControl, node } from "../dom";
import { pageFields } from "./pages";
import { styleBar } from "../style";

/**
 * Keep the edge controls alive when formatting replaces the selection's transient fields.
 * @param board - Owner of the view and its command outlets.
 * @param bar - Floating inspector, sized by the board container.
 * @returns Hooks for the existing toolbar mount and resize cycle.
 */
export function propertyStrip(board: Board, bar: HTMLElement) {
  const fields = node(board, "div", "qk-board-properties");
  const native = node(board, "div", "qk-board-native-strip");
  let previous: HTMLButtonElement, next: HTMLButtonElement;
  let context = "", offset = 0;
  let row: HTMLElement | null = null;
  const observer = new ResizeObserver(() => {
    const viewport = row?.closest<HTMLElement>("[data-qk-toolbar-viewport]");
    if (!row || !viewport?.clientWidth) return;
    pageFields(row, viewport, fields.clientWidth);
    if (offset) viewport.scrollLeft = offset;
  });
  board.lifetime.signal.addEventListener("abort", () => observer.disconnect(), { once: true });

  /** @param content - Framework-owned row, replaced only when the active controls change. */
  function bindRow(content: HTMLElement | null): void {
    observer.disconnect();
    row = content;
    const viewport = row?.closest<HTMLElement>("[data-qk-toolbar-viewport]");
    if (viewport) observer.observe(viewport);
  }

  /** @param folded - Remember only in this view. Wide layouts ignore the attribute. */
  function fold(folded: boolean): void {
    bar.toggleAttribute("data-folded", folded);
    board.root.focus({ preventScroll: true });
  }

  /** @param slots - Static host controls, rebuilt on locale or permission changes. */
  function mount(slots: WhiteboardControl[]): void {
    const hide = iconControl(board, slots, board.t("收起属性栏", "Collapse properties"), "panelRightClose", () => fold(true));
    const show = iconControl(board, slots, board.t("展开属性栏", "Expand properties"), "panelRightOpen", () => fold(false));
    hide.classList.add("qk-board-fold");
    show.classList.add("qk-board-unfold");
    previous = button(board, board.t("向前滚动", "Scroll back"), "chevronLeft", () => fields.scrollBy(-fields.clientWidth, 0));
    next = button(board, board.t("向后滚动", "Scroll forward"), "chevronRight", () => fields.scrollBy(fields.clientWidth, 0));
    native.replaceChildren(previous, fields, next);
    bar.replaceChildren(native, hide, show);
  }

  /** QuireToolbar owns scrolling in both framework hosts. Native presets and plain JS need their own edges. */
  function measure(): void {
    if (!native.hasAttribute("data-native") || !native.clientWidth) return;
    const overflow = pageFields(fields, fields, native.clientWidth);
    if (overflow !== native.hasAttribute("data-overflow")) {
      native.toggleAttribute("data-overflow", overflow);
      if (overflow) pageFields(fields, fields, native.clientWidth);
    }
    updateEdges();
  }

  /** A swipe needs only the scroll offsets, never a second layout of the commands. */
  function updateEdges(): void {
    previous.disabled = fields.scrollLeft < 1;
    next.disabled = fields.scrollLeft + fields.clientWidth >= fields.scrollWidth - 1;
  }

  fields.addEventListener("scroll", event => {
    const target = event.target as HTMLElement;
    if (target === fields) updateEdges();
    if (target === fields || target.hasAttribute("data-qk-toolbar-viewport")) offset = target.scrollLeft;
  }, true);

  // One arrow may become disabled at the end of a swipe. Keep shortcuts in the workspace.
  native.addEventListener("click", event => {
    const hit = event.target as Element;
    if (hit.closest("[data-qk-toolbar-scroll]") || previous.contains(hit) || next.contains(hit))
      board.root.focus({ preventScroll: true });
  });

  /** Retain the visible group after committing a size, color or move on the same objects. */
  function update(): void {
    const key = [board.tool, ...board.selected].join("/");
    if (context !== key) offset = 0;
    context = key;
    native.toggleAttribute("data-native", !board.options.onControls || board.tool === "arrow");
    styleBar(board, fields, bindRow);
    if (!native.hasAttribute("data-native")) return;
    board.win.requestAnimationFrame(() => {
      if (!bar.isConnected || context !== key) return;
      measure();
      fields.scrollLeft = offset;
    });
  }
  return { mount, measure, update };
}
