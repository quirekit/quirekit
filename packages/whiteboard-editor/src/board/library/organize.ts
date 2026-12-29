import { thumbnail } from "./thumbnail";
import { v4 as uuid } from "uuid";
import type { Board } from "../session";
import type { WhiteboardControl } from "../types";
import { button, node } from "../ui/dom";
import type { Asset } from "./types";

/** @param items - Current tab. @returns Distinct categories in display order. */
export function categoriesOf(items: readonly Asset[]): string[] {
  return [...new Set(items.flatMap(item => (item.category ? [item.category] : [])))];
}

/**
 * @param board - Live workspace.
 * @param grid - Personal tile surface.
 * @param items - Current personal collection.
 * @param entry - Entry being organized.
 * @param name - Effective tile caption.
 * @param save - Atomic collection replacement.
 * @param cancel - Return to the same filter without writing.
 */
export function organize(
  board: Board,
  grid: HTMLElement,
  items: readonly Asset[],
  entry: Asset,
  name: string,
  save: (items: Asset[]) => void,
  cancel: () => void
): void {
  const form = node(board, "form", "qk-board-organize");
  const controls: WhiteboardControl[] = [];
  const t = board.t.bind(board);
  const editing = items.includes(entry);
  const preview = thumbnail(board, entry);
  preview.className = "qk-board-asset-preview";
  preview.setAttribute("aria-label", name);
  form.append(preview);
  const suggestions = node(board, "datalist");
  suggestions.id = uuid();
  for (const group of categoriesOf(items)) suggestions.append(new Option(group, group));
  /** @param label - Visible caption. @param value - Initial title or category. @param limit - Character limit. @param list - Optional group suggestions. @returns Current draft value. */
  function field(label: string, value: string, limit: number, list?: string) {
    const target = node(board, "span", "qk-board-slot");
    const row = node(board, "label", "", label);
    row.append(target);
    form.append(row);
    if (board.options.onControls) controls.push({ kind: "field", target, label, value, limit, list });
    else {
      const input = node(board, "input");
      input.value = value;
      input.maxLength = limit;
      if (list) input.setAttribute("list", list);
      target.append(input);
    }
    return () => target.querySelector("input")?.value.trim() ?? value;
  }
  const title = field(t("素材名称", "Asset name"), name, 64);
  const category = field(t("素材分组", "Collection"), entry.category ?? "", 32, suggestions.id);
  /** Save visible input, including unblurred text and a newly typed group. */
  function commit(): void {
    if (!form.isConnected) return;
    const next = { ...entry, name: title() || name, category: category() || undefined };
    save(editing ? items.map(item => item === entry ? next : item) : [next, ...items]);
  }
  const actions = node(board, "div", "qk-board-row");
  /** @param label - Action label. @param icon - Shared glyph. @param execute - Form command. @param primary - Highlight save. */
  function action(label: string, icon: string, execute: () => void, primary = false): void {
    const target = node(board, "span", "qk-board-slot");
    if (board.options.onControls) controls.push({ kind: "action", target, label, icon, execute, primary });
    else target.append(button(board, label, icon, execute, true));
    actions.append(target);
  }
  if (editing) {
    const target = node(board, "span", "qk-board-slot qk-board-remove");
    const label = t("删除", "Delete"), title = t("删除素材“" + name + "”？", 'Delete “' + name + '”?');
    const execute = () => save(items.filter(item => item !== entry));
    if (board.options.onControls) controls.push({ kind: "remove", label, title, target, execute });
    else target.append(button(board, label, "trash", () => { if (board.win.confirm(title)) execute(); }, true));
    actions.append(target);
  }
  action(t("取消", "Cancel"), "close", cancel);
  action(editing ? t("保存", "Save") : t("创建", "Create"), "check", commit, true);
  form.append(suggestions, actions);
  form.onsubmit = event => {
    event.preventDefault();
    commit();
  };
  form.onkeydown = event => {
    if (event.isComposing || event.defaultPrevented || (event.key === "Enter" && !(event.target instanceof HTMLInputElement))) return;
    if (event.key === "Escape" || event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") cancel();
      else commit();
    }
  };
  grid.replaceChildren(form);
  grid.scrollTop = 0;
  board.options.onControls?.("library", controls);
  board.win.requestAnimationFrame(() => {
    if (form.isConnected) form.querySelector("input")?.select();
  });
}
