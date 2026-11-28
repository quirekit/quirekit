import type { QuireKitToolbarEntry, QuireKitToolbarRow } from "../../../components/toolbar/types";

/**
 * Leaves out entries marked desktop-only while the Toolbar presents touch controls.
 * @param entries - Configured entries, including group children.
 * @param mobile - Whether the Toolbar is in mobile mode.
 * @returns The configured array when nothing is left out, otherwise the shown entries.
 */
export function shownToolbarEntries(entries: readonly QuireKitToolbarEntry[], mobile: boolean): readonly QuireKitToolbarEntry[] {
  if (!mobile) return entries;
  let changed = false;
  const shown: QuireKitToolbarEntry[] = [];
  for (const entry of entries) {
    if (entry.mobile === false) { changed = true; continue; }
    const children = entry.children === undefined ? undefined : shownToolbarEntries(entry.children, true);
    if (children !== entry.children) changed = true;
    shown.push(children === entry.children ? entry : { ...entry, children: children ?? [] });
  }
  return changed ? shown : entries;
}

/**
 * Applies {@link shownToolbarEntries} to every row.
 * @param rows - Configured rows.
 * @param mobile - Whether the Toolbar is in mobile mode.
 * @returns The configured rows when nothing is left out, otherwise rows with their shown entries.
 */
export function shownToolbarRows(rows: readonly QuireKitToolbarRow[], mobile: boolean): readonly QuireKitToolbarRow[] {
  if (!mobile) return rows;
  let changed = false;
  const shown = rows.map(row => {
    const items = shownToolbarEntries(row.items, true);
    if (items === row.items) return row;
    changed = true;
    return { ...row, items };
  });
  return changed ? shown : rows;
}
