import type { QuireKitToolbarEntry, QuireKitToolbarRow } from "@quirekit/ui";

/**
 * @param items - Installed actions and widgets in product order.
 * @param project - Adapter for a direct action or a toolbar feature.
 * @param more - Overflow disclosure when a menu has items.
 * @param en - English copy.
 * @returns Nonempty rows, with one overflow menu at the end of the second row.
 */
export function classicSelectionRows<T extends { placement?: string | undefined }>(
  items: readonly T[],
  project: (item: T) => readonly QuireKitToolbarEntry[],
  more: QuireKitToolbarEntry | undefined,
  en: boolean
): QuireKitToolbarRow[] {
  return ["primary", "secondary"].map(placement => {
    const entries = items.flatMap(item => (item.placement ?? "primary") === placement ? project(item) : []);
    if (placement === "secondary" && more) entries.push(more);
    return { value: placement, label: placement === "primary" ? (en ? "Text formatting" : "文字格式") : (en ? "Text actions" : "文本操作"), items: entries };
  }).filter(row => row.items.length);
}

/**
 * @param entries - Primary clipboard actions in surface order.
 * @param more - Optional disclosure for the remaining actions.
 * @returns Compact text buttons with no redundant icons.
 */
export function classicCompactSelection(entries: readonly QuireKitToolbarEntry[], more?: QuireKitToolbarEntry): QuireKitToolbarEntry[] {
  const items: QuireKitToolbarEntry[] = entries.map(({ icon: _icon, ...entry }) => ({ ...entry, text: entry.label }));
  if (more) items.push(more);
  return items;
}
