import { reelHint } from "./hint";
import { isRegion } from "../model/regions";
import type { Board } from "../session";
import { button, iconControl, node } from "../ui/dom";
import { pageOptions } from "./actions";
import { addButton, overview } from "./menu";
import type { WhiteboardControl } from "../types";
import { miniature, pageName, pageTile } from "./tiles";
import type { Page, PageState } from "./types";

/** @param board - Current mount. @param dock - Shared navigation and drawing controls. @returns Lightweight invalidation for presentation and committed content. */
export function pageControls(board: Board, dock: HTMLElement) {
  if (board.options.bookPage) return () => {};
  const strip = node(board, "div", "qk-board-bar qk-board-pages");
  dock.append(strip);
  const hideHint = reelHint(board, strip);
  let collapsed = true,
    previous: PageState | undefined,
    language: boolean | undefined,
    locked: boolean | undefined,
    exported: number | undefined,
    mode: boolean | undefined;
  const pending = new WeakMap<HTMLCanvasElement, Page>();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        const canvas = entry.target as HTMLCanvasElement,
          page = pending.get(canvas);
        observer.unobserve(canvas);
        pending.delete(canvas);
        if (page) miniature(board, canvas, page);
      }
  });
  board.lifetime.signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  /** @param tile - Thumbnail button. @param index - Position of the committed scene. */
  function observe(tile: HTMLElement, index: number): void {
    const canvas = tile.querySelector("canvas")!;
    if (board.panel?.contains(tile)) board.panel.addEventListener("close", () => observer.unobserve(canvas), { once: true });
    pending.set(canvas, board.book.state.pages[index]!);
    observer.observe(canvas);
  }
  /** Keep pen movement and camera changes off the thumbnail path. */
  function refresh(): void {
    const { state } = board.book,
      { active, pages } = state;
    const relabel = board.english !== language || board.readOnly !== locked;
    if (previous === state && !relabel) return;
    const book = !!state.pdf || pages.length > 1 || !!pages[0]!.title;
    const regions = pages[active]!.scene.elements.filter(isRegion).length;
    if (mode !== book || exported !== regions || previous?.pdf !== state.pdf) {
      exported = regions;
      mode = book;
      board.options.onFileModeChange?.(book, state.pdf ? 0 : regions, !!state.pdf);
    }
    const prior = previous;
    previous = state;
    language = board.english;
    locked = board.readOnly;
    const sameOrder =
      !relabel &&
      prior?.pages.length === pages.length &&
      pages.every((p, i) => p.id === prior.pages[i]!.id && p.title === prior.pages[i]!.title);
    const count = active + 1 + " / " + pages.length;
    if (sameOrder && active === prior.active) {
      const tile = strip.querySelector<HTMLElement>("[aria-current=true]");
      if (tile) observe(tile, active);
      return;
    }
    hideHint();
    observer.disconnect();
    const list = node(board, "div", "qk-board-reel");
    const old = strip.querySelector(".qk-board-reel");
    const offset = old?.scrollLeft ?? 0;
    const tiles = pages.map((page, i) => {
      const cached = sameOrder && prior.pages[i] === page && old?.children[i];
      const tile = cached instanceof HTMLButtonElement ? cached : pageTile(board, i);
      tile.setAttribute("aria-current", String(i === active));
      if (!cached || pending.has(tile.querySelector("canvas")!)) observe(tile, i);
      return tile;
    });
    list.append(...tiles);
    list.onwheel = event => {
      if (!event.deltaY || list.scrollWidth <= list.clientWidth) return;
      event.preventDefault();
      list.scrollLeft += event.deltaY;
    };
    const arrows: WhiteboardControl[] = [];
    /** @param step - Relative page to reveal. @returns Page control owned by the host if present. */
    function arrow(step: number): HTMLElement {
      const label = step < 0 ? board.t("上一页", "Previous page") : board.t("下一页", "Next page");
      const icon = step < 0 ? "chevronLeft" : "chevronRight";
      const disabled = !pages[active + step];
      const execute = () => {
        if (disabled || board.book.state.active !== active) return;
        board.transition(() => board.book.go(active + step), true);
        board.root.focus({ preventScroll: true });
      };
      const target = iconControl(board, arrows, label, icon, execute, disabled);
      target.classList.add("qk-board-step");
      return target;
    }
    const label = board.t("页面总览", "Page overview"), name = pageName(board, active);
    /** @param trigger - Focusable page switcher in the current host. */
    function toggle(trigger: HTMLElement): void {
      if (board.root.dataset.panel === "overview") return board.closePanel();
      overview(board, observe);
      trigger.setAttribute("aria-expanded", "true");
      board.panel?.addEventListener("close", () => trigger.setAttribute("aria-expanded", "false"), { once: true });
    }
    const all = board.options.onControls ? node(board, "span", "qk-board-slot") : button(board, label, "layoutGrid", () => toggle(all));
    all.classList.add("qk-board-overview-picker");
    all.toggleAttribute("data-many", pages.length > 9);
    if (board.options.onControls) arrows.push({ kind: "overview", target: all, label, name, count, execute: toggle });
    else {
      all.title = name;
      all.setAttribute("aria-description", name + " · " + count);
      all.setAttribute("aria-expanded", "false");
      all.append(node(board, "span", "qk-board-summary", name), node(board, "span", "qk-board-count", count));
    }
    const fold = button(
      board,
      collapsed ? board.t("展开页面", "Expand pages") : board.t("收起页面", "Collapse pages"),
      collapsed ? "chevronUp" : "chevronDown",
      () => {
        collapsed = !collapsed;
        previous = undefined;
        refresh();
        board.root.focus({ preventScroll:true });
      }
    );
    fold.classList.add("qk-board-fold");
    strip.toggleAttribute("data-compact", collapsed);
    strip.toggleAttribute("data-multiple", pages.length > 1);
    fold.setAttribute("aria-expanded", String(!collapsed));
    strip.replaceChildren(arrow(-1), all, arrow(1), fold);
    if (!locked && !state.pdf) {
      const add = addButton(board);
      add.classList.add("qk-board-new");
      if (collapsed) strip.append(add);
      else {
        const tile = node(board, "div", "qk-board-add-tile");
        tile.append(add, node(board, "span", "", add.title));
        list.append(tile);
      }
    }
    strip.append(pageOptions(board), list);
    board.options.onControls?.("pages", arrows);
    const selected = tiles[active]!;
    list.scrollLeft = Math.max(selected.offsetLeft + selected.offsetWidth - list.clientWidth, Math.min(offset, selected.offsetLeft));
  }
  return refresh;
}
