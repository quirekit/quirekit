import { whiteboardPageLimit } from "@quirekit/whiteboard";
import { pageOptions } from "./actions";
import type { Board } from "../session";
import { button, node, panel } from "../ui/dom";
import { pageTile } from "./tiles";

/** @param board - Current workspace. @returns Localized action shared by compact and expanded layouts. */
export function addButton(board: Board): HTMLButtonElement {
  const add = button(board, board.t("新增页面", "Add page"), "plus", () => {
    board.transition(() => board.book.change("add"));
    board.root.focus({ preventScroll:true });
  });
  add.disabled = board.book.state.pages.length >= whiteboardPageLimit;
  return add;
}

/** @param board - Host. @param observe - Observe only previews that can become visible. */
export function overview(board: Board, observe: (tile: HTMLElement, index: number) => void): void {
  const pane = panel(board, "overview", board.t("全部页面", "All pages") + " · " + board.book.state.pages.length);
  const actions = node(board, "div", "qk-board-row");
  if (!board.readOnly && !board.book.state.pdf) {
    const add = addButton(board);
    add.append(node(board, "span", "", add.title));
    actions.append(add);
  }
  const options = pageOptions(board, true);
  actions.append(options);
  const grid = node(board, "div", "qk-board-pages-grid");
  const query = node(board, "input");
  query.type = "search";
  query.placeholder = board.t("搜索页名或页内文字", "Find a page or text");
  query.setAttribute("aria-label", query.placeholder);
  pane.append(query, actions, grid);
  // Build the search index only for this overview. Navigation always uses the document index.
  const entries = board.book.state.pages.map((page, index) => {
    const tile = pageTile(board, index, true, to => {
      overview(board, observe);
      const next = board.panel?.querySelector<HTMLInputElement>("input[type=search]");
      if (next && query.value) {
        next.value = query.value;
        next.dispatchEvent(new Event("input"));
      }
      board.panel?.querySelector<HTMLElement>('[data-page="' + to + '"]')?.focus();
    });
    const text = page.scene.elements
      .filter(item => !item.isDeleted && item.type === "text")
      .map(item => item.originalText ?? item.text)
      .join(" ");
    grid.append(tile);
    observe(tile, index);
    return { tile, keywords: (tile.title + " " + text).toLowerCase() };
  });
  const empty = node(board, "span", "", board.t("没有匹配的页面", "No matching pages"));
  empty.hidden = true;
  grid.append(empty);
  query.oninput = () => {
    const value = query.value.trim().toLowerCase();
    for (const entry of entries) entry.tile.hidden = !entry.keywords.includes(value);
    empty.hidden = entries.some(entry => !entry.tile.hidden);
    // The menu acts on the current page. Never offer it beside only unrelated results.
    options.hidden = !!entries[board.book.state.active]?.tile.hidden;
    grid.scrollTop = 0;
  };
  query.onkeydown = event => {
    if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
    const matches = entries.filter(entry => !entry.tile.hidden);
    if (matches.length !== 1) return;
    event.preventDefault();
    matches[0]!.tile.click();
    board.root.focus({ preventScroll: true });
  };
  if (!board.win.matchMedia("(pointer: coarse)").matches) query.focus({ preventScroll: true });
}
