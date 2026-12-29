import type { Item } from "../model/types";
import { pageName } from "../pages/tiles";
import type { Board } from "../session";
import { button, node, panel } from "./dom";

/** @param board - Search owner. @param query - Normalized user input. @returns Page and text matches in document order. */
function* matches(board: Board, query: string) {
  for (const [index, page] of board.book.state.pages.entries()) {
    const name = pageName(board, index);
    if (name.toLowerCase().includes(query)) yield { index, name, text: name, item: undefined };
    for (const item of page.scene.elements) {
      if (item.isDeleted || item.type !== "text") continue;
      const text = String(item.originalText ?? item.text ?? "");
      const pos = text.toLowerCase().indexOf(query);
      if (pos < 0) continue;
      const start = Math.max(0, pos - 12);
      yield { index, name, text: (start ? "…" : "") + text.slice(start, pos + 80), item };
    }
  }
}

/** @param board - Workspace. @param index - Page in the live book. @param item - Matched text when navigating within a page. */
function reveal(board: Board, index: number, item?: Item): void {
  board.transition(() => board.book.go(index), true);
  if (item) {
    if (!board.readOnly) {
      board.choose("selection");
      board.select([String(item.containerId ?? item.id)]);
    }
    board.fit(board.readOnly ? [item] : board.selection);
  } else board.choose("selection");
  board.root.focus({ preventScroll: true });
}

/** @param board - Per-mount search owner. */
export function searchBoard(board: Board): void {
  const pane = panel(board, "find", board.t("搜索白板", "Search board"));
  const field = node(board, "input");
  field.type = "search";
  field.placeholder = board.t("搜索页名或页内文字", "Search page names or text");
  field.setAttribute("aria-label", field.placeholder);
  const results = node(board, "div", "qk-board-results");
  const empty = node(board, "small", "", board.t("没有找到匹配的页面或文字", "No matching pages or text"));
  empty.role = "status";
  field.oninput = () => {
    results.replaceChildren();
    results.onscroll = null;
    const query = field.value.trim().toLowerCase();
    if (!query) return;
    const hits = matches(board, query);
    /** Keep the initial DOM small, adding more matches as the user scrolls. */
    function append(): void {
      for (let count = 0; count < 32; count++) {
        const next = hits.next();
        if (next.done) {
          results.onscroll = null;
          if (!results.childElementCount) results.append(empty);
          return;
        }
        const { index, name, item, text } = next.value;
        const row = button(board, text, item ? "type" : "layoutGrid", () => reveal(board, index, item), true);
        const label = item ? name : board.t("页面", "Page");
        row.setAttribute("aria-label", item ? name + " · " + text : name);
        row.append(node(board, "small", "", label));
        results.append(row);
      }
    }
    results.onscroll = () => {
      if (results.scrollTop + results.clientHeight >= results.scrollHeight - 60) append();
    };
    append();
  };
  pane.onkeydown = event => {
    if (event.isComposing) return;
    const first = results.querySelector("button");
    if (event.key === "Enter" && event.target === field) first?.click();
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const focused = board.owner.activeElement;
      const next =
        event.key === "ArrowDown"
          ? focused === field
            ? first
            : focused?.nextElementSibling
          : focused === field
          ? results.lastElementChild
          : focused?.previousElementSibling ?? field;
      if (next instanceof HTMLElement) next.focus();
    }
  };
  pane.append(field, results);
  field.focus();
}
