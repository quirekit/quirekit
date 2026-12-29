import { projectQuireKitMenu, type QuireKitMenuEntry } from "@quirekit/ui/shared";

/** Collect the current level's enabled branches, looking through non-interactive groups.
 * @param rows Current menu level.
 * @returns Expandable entries by their existing product key.
 */
function branchesOf(rows: readonly QuireKitMenuEntry[]): Map<string, QuireKitMenuEntry> {
  const branches = new Map<string, QuireKitMenuEntry>();
  for (const row of rows) {
    if (row.disabled) continue;
    if (row.kind === "group") {
      for (const [key, entry] of branchesOf(row.children ?? [])) branches.set(key, entry);
    } else if (row.kind === "submenu" && row.children?.length) branches.set(row.value, row);
  }
  return branches;
}

/** Keep actions synchronous for file pickers, with no adjacent popup on touch.
 * @param item Localized product entry.
 * @returns The same action or an in-panel disclosure.
 */
function compactRow(item: QuireKitMenuEntry): QuireKitMenuEntry {
  const { shortcut: _shortcut, ...row } = item;
  if (row.kind === "submenu") {
    return { ...row, kind: "item", suffix: "›", disabled: row.disabled || !row.children?.length, closeOnSelect: false };
  }
  return row.children ? { ...row, children: row.children.map(compactRow) } : row;
}

/** Project a single open level. Always recheck the path against current permissions and providers.
 * @param files Current product tree.
 * @param path Branch keys entered by the user.
 * @param backLabel Localized label for returning to the parent.
 * @returns Visible rows, valid depth and the current level's navigation keys.
 */
export function fileDirectory(files: readonly QuireKitMenuEntry[], path: readonly string[], backLabel: string) {
  let level = projectQuireKitMenu(files), branches = branchesOf(level), depth = 0;
  for (const key of path) {
    const target = branches.get(key)?.children;
    if (!target) break;
    level = target;
    branches = branchesOf(level);
    depth++;
  }
  const rows = level.map(compactRow);
  let back = "file-back";
  while (level.some(row => row.value === back || row.children?.some(child => child.value === back))) back += "-";
  if (depth) rows.unshift({ value: back, label: backLabel, icon: "chevronLeft", closeOnSelect: false },
    { value: back + "-divider", kind: "separator", label: "" });
  return { rows, depth, branches, back };
}
