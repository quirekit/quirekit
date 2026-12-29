import type { QuireKitMenuEntry } from "./types";

/**
 * Remove unavailable contribution groups and carry a group restriction through
 * the same tree on desktop, in a context menu and in a touch directory.
 * @param entries Ordered actions after host capability filtering.
 * @returns A presentation tree retaining the original actions wherever possible.
 */
export function projectQuireKitMenu(entries: readonly QuireKitMenuEntry[]): readonly QuireKitMenuEntry[] {
  return projectLevel(entries);
}

/**
 * Disable inherited actions before computing parent availability. A reason can
 * stand in for a whole submenu only when all its actions agree.
 * @param entries One level of localized actions.
 * @param parent Enclosing group or branch, if present.
 * @returns A level without empty groups or leading, repeated and trailing separators.
 */
function projectLevel(entries: readonly QuireKitMenuEntry[], parent?: QuireKitMenuEntry): readonly QuireKitMenuEntry[] {
  const rows: QuireKitMenuEntry[] = [];
  let divider: QuireKitMenuEntry | undefined;
  for (const entry of entries) {
    if (entry.kind === "separator") {
      if (rows.length) divider ??= entry;
      continue;
    }
    let row = parent?.disabled && (!entry.disabled || !entry.reason && parent.reason)
      ? { ...entry, disabled: true, reason: entry.reason ?? parent.reason } : entry;
    if (row.kind === "submenu" || row.kind === "group" || row.kind === "radio-group") {
      const children = projectLevel(row.children ?? [], row);
      if (!children.length && !row.disabled) continue;
      if (children !== row.children) row = { ...row, children };
      const reason = children[0]?.reason;
      if (!row.disabled && reason && children.every(child =>
        child.kind === "separator" || child.disabled && child.reason === reason)) {
        row = { ...row, disabled: true, reason };
      }
    }
    if (divider) rows.push(divider);
    divider = undefined;
    rows.push(row);
  }
  return rows.length === entries.length && rows.every((row, index) => row === entries[index]) ? entries : rows;
}

/**
 * Keep scope and consequences visible when a temporary restriction is added.
 * @param item Current menu action.
 * @returns One explanation, without repeating a supplied reason.
 */
export function menuDescription(item: QuireKitMenuEntry): string {
  if (!item.disabled || !item.reason || item.reason === item.description) return item.description ?? "";
  return item.description ? item.description + " · " + item.reason : item.reason;
}

/**
 * Let file formats share an extension column without widening unrelated submenus.
 * @param item Parent entry in the localized directory.
 * @returns Width constraints for format lists, or the ordinary menu defaults.
 */
export function fileSubmenuSize(item: QuireKitMenuEntry) {
  return item.children?.some(child => child.fileKind) ? { minWidth: 264, maxWidth: 336 } : {};
}

/**
 * Finds whether the rows of one column need a common text edge.
 * @param rows - One level; the rows of its groups stand in the same column.
 * @returns Whether any of them has a leading icon.
 */
export function menuHasIcons(rows: readonly QuireKitMenuEntry[]): boolean {
  return rows.some(row => !!(row.icon || row.iconData || row.fileKind)
    || (row.kind === "group" || row.kind === "radio-group") && menuHasIcons(row.children ?? []));
}
