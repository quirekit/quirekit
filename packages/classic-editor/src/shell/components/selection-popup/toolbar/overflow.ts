import type { QuireKitMenuEntry, QuireKitToolbarEntry } from "@quirekit/ui";
import { withoutRepeatedIcons } from "../../../context/menu";

/**
 * @param items - Ordered direct actions in the overflow.
 * @param project - Localized action state from the mounted editor.
 * @param submenu - Optional localized group heading.
 * @returns Menu entries grouped by first occurrence, keeping each action's execution key.
 */
export function classicSelectionOverflow<T>(
  items: readonly T[], project: (item: T) => QuireKitToolbarEntry, submenu: (item: T) => string | undefined
): QuireKitMenuEntry[] {
  const entries: QuireKitMenuEntry[] = [];
  const submenus = new Map<string, QuireKitMenuEntry[]>();
  for (const item of items) {
    const entry = project(item);
    const row: QuireKitMenuEntry = { value: entry.value, label: entry.label, icon: entry.icon!, disabled: entry.disabled,
      ...(entry.kind === "toggle" ? { checked: entry.pressed === true } : {}) };
    const parent = submenu(item);
    if (parent === undefined) { entries.push(row); continue; }
    const children = submenus.get(parent);
    if (children !== undefined) { children.push(row); continue; }
    submenus.set(parent, [row]);
    entries.push({ kind: "submenu", value: `submenu:${entry.value}`, label: parent, icon: row.icon!, children: submenus.get(parent)! });
  }
  return entries.map(withoutRepeatedIcons);
}

/**
 * @param items - Grouped menu rows.
 * @param compact - The mobile clipboard strip uses a text disclosure.
 * @param en - English language.
 * @returns Shared disclosure fields. The host owns popup lifecycle and portal placement.
 */
export function classicSelectionMore(items: readonly QuireKitMenuEntry[], compact: boolean, en: boolean): QuireKitToolbarEntry {
  const label = compact ? (en ? "More" : "更多") : (en ? "More text actions" : "更多文本操作");
  return { value: "selection-more", kind: "menu", label, trigger: "disclosure", indicator: false, items,
    ...(compact ? { text: label } : { icon: "moreHorizontal" }), overlayProps: { width: "auto" } };
}
