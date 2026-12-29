import { projectQuireKitMenu } from "../../menu/projection";
import type { QuireKitMenuEntry } from "../../menu/types";
import type { QuireKitToolbarEntry, QuireKitToolbarSheetDismissal } from "../types";

/**
 * Split menus need room to scroll. A composed split gallery owns its size and
 * stays next to its trigger. External disclosures still belong to their host.
 *
 * @param item - Configured toolbar control.
 * @param bottom - Whether the enclosing toolbar prefers bottom sheets.
 * @param hasContent - Whether the host supplies a fallback popup renderer.
 * @returns Whether this control should mount the toolbar's bottom sheet.
 */
export function toolbarUsesSheet(item: QuireKitToolbarEntry, bottom: boolean, hasContent: boolean): boolean {
  if (!bottom) return false;
  return item.kind === "menu" || item.kind === "selector"
    || (item.kind === "split" && item.items !== undefined)
    || (item.kind === "disclosure" && (!!item.contentRenderer || hasContent));
}

/**
 * Projects menu rows onto Toolbar entries for a touch sheet, so the sheet reuses
 * the same controls, labels and focus model as the overflow panel.
 *
 * @param entries - Declarative menu rows of one menu-trigger entry.
 * @returns Entries where radio options and checkable rows become toggles.
 */
export function toolbarSheetEntries(entries: readonly QuireKitMenuEntry[]): QuireKitToolbarEntry[] {
  return sheetRows(projectQuireKitMenu(entries));
}

/**
 * @param entries One level with inherited restrictions already resolved.
 * @returns Commands in the same order as the desktop menu.
 */
function sheetRows(entries: readonly QuireKitMenuEntry[]): QuireKitToolbarEntry[] {
  return entries.map((entry): QuireKitToolbarEntry => {
    if (entry.kind === "separator") return { value: entry.value, label: "", kind: "separator" };
    const description = [entry.suffix, entry.description, entry.disabled && entry.reason]
      .filter((part, index, all) => part && all.indexOf(part) === index).join(" · ");
    const base = {
      ...(entry.fileKind ? { fileKind: entry.fileKind } : {}),
      ...(description ? { description, text: [entry.label, description].filter(Boolean).join(" · ") } : {}),
      value: entry.value, label: entry.label,
      ...(entry.icon === undefined ? {} : { icon: entry.icon }),
      ...(entry.disabled === true ? { disabled: true } : {}),
      ...(entry.reason === undefined ? {} : { disabledReason: entry.reason })
    };
    if (entry.kind === "radio-group") {
      return { ...base, kind: "group", children: (entry.children ?? []).map(child => ({
        ...sheetRows([child])[0]!, kind: "toggle" as const, pressed: child.value === entry.selectedValue
      })) };
    }
    if (entry.kind === "group" || entry.kind === "submenu") return { ...base, kind: "group", children: sheetRows(entry.children ?? []) };
    return entry.checked === undefined ? base : { ...base, kind: "toggle", pressed: entry.checked };
  });
}

/**
 * Decides whether choosing a sheet row ends the sheet: checkable rows stay open
 * for further changes, every other choice closes it unless the row opts out.
 *
 * @param entries - Declarative menu rows of the sheet.
 * @param value - Chosen row identity.
 * @returns Whether the sheet closes after this choice.
 */
export function toolbarSheetClosesOn(entries: readonly QuireKitMenuEntry[], value: string): boolean {
  for (const entry of entries) {
    if (entry.value === value && entry.kind !== "group" && entry.kind !== "submenu" && entry.kind !== "radio-group") {
      return entry.closeOnSelect ?? entry.checked === undefined;
    }
    const children = entry.children ?? [];
    if (entry.kind === "radio-group" && children.some(child => child.value === value)) {
      return children.find(child => child.value === value)?.closeOnSelect ?? true;
    }
    if (children.length > 0 && entry.kind !== "radio-group" && children.some(function contains(child): boolean {
      return child.value === value || (child.children ?? []).some(contains);
    })) return toolbarSheetClosesOn(children, value);
  }
  return true;
}

/**
 * Names the button that leaves a bottom sheet. Only rows that stay open after they
 * apply leave changes behind, so a sheet of plain commands can still be cancelled.
 *
 * @param item - Entry presented as a sheet.
 * @returns Declared meaning, or the one its rows imply.
 */
export function toolbarSheetDismissal(item: QuireKitToolbarEntry): QuireKitToolbarSheetDismissal {
  if (item.dismissal) return item.dismissal;
  return item.items && !staysOpen(item.items) ? "cancel" : "done";
}

/** @param entries - One menu level. @returns Whether some row applies without closing the sheet. */
function staysOpen(entries: readonly QuireKitMenuEntry[]): boolean {
  return entries.some(({ kind, checked, closeOnSelect, children = [] }) => {
    if (kind === "separator") return false;
    if (kind === "radio-group") return children.some(child => child.closeOnSelect === false);
    if (kind === "group" || kind === "submenu") return staysOpen(children);
    return !(closeOnSelect ?? checked === undefined);
  });
}
