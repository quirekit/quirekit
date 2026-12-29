import { readTaskViewport } from "../task/media";
import type { QuireKitMenuAnchorPoint, QuireKitMenuEntry } from "../menu/types";
import type { QuireKitCommandListItem } from "./types";

/** Key of the row that leads from a page of options back to the list. */
export const commandListBackKey = "\u0000back";

/** Options of one row, shown beside it or in place of the list. */
export interface QuireKitCommandListBranch {
  /** Row whose options are shown. */
  readonly key: string;
  /** Position of the side menu; absent while the options replace the list. */
  readonly anchor?: { readonly point: QuireKitMenuAnchorPoint; readonly placement: "right-start" | "left-start" };
}

/**
 * A touch layout turns the page inside the same panel, a pointer layout opens a menu beside the row.
 * @param key - Row with options.
 * @param row - Its native element.
 * @returns How to show the options.
 */
export function openCommandListBranch(key: string, row: HTMLElement): QuireKitCommandListBranch {
  const view = row.ownerDocument.defaultView;
  if (!view || readTaskViewport(row.ownerDocument) === "bottom") return { key };
  const rect = row.getBoundingClientRect(), width = 240;
  const start = view.getComputedStyle(row).direction === "rtl" ? rect.left > width : view.innerWidth - rect.right < width;
  return { key, anchor: { point: { x: start ? rect.left : rect.right, y: rect.top }, placement: start ? "left-start" : "right-start" } };
}

/**
 * @param items - Declared rows.
 * @param branch - Options being shown.
 * @param back - Localized word for going back.
 * @returns Rows to draw: the list itself, or the options below a row that returns to it.
 */
export function commandListRows(items: readonly QuireKitCommandListItem[], branch: QuireKitCommandListBranch | undefined,
  back: string): readonly QuireKitCommandListItem[] {
  const parent = branch && !branch.anchor ? items.find(item => item.key === branch.key && item.children) : undefined;
  if (!parent) return items;
  return [{ key: commandListBackKey, label: parent.label, accessibleLabel: `${back} · ${parent.label}` },
    ...parent.children!.map((item, index) => index ? item : { ...item, separatorBefore: true })];
}

/** @param item - Row. @returns Its accessible name, including the current choice of a row with options. */
export function commandListName(item: QuireKitCommandListItem): string {
  const name = item.accessibleLabel ?? item.label;
  return item.children && item.value ? `${name}: ${item.value}` : name;
}

/** @param parent - Row with options. @returns The same options as rows of a menu that closes after a choice. */
export function commandListMenu(parent: QuireKitCommandListItem): readonly QuireKitMenuEntry[] {
  const rows = parent.children!.map(({ key, label, disabled }) => ({ value: key, label, disabled, closeOnSelect: true }));
  const checked = parent.children!.find(item => item.checked);
  return parent.children!.some(item => item.checked !== undefined)
    ? [{ kind: "radio-group", value: parent.key, label: "", selectedValue: checked?.key, children: rows }] : rows;
}
