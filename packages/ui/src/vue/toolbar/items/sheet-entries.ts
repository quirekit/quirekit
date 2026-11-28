import type { QuireKitMenuEntry } from "../../../components/menu/types";
import type { QuireKitToolbarEntry } from "../../../components/toolbar/types";

/**
 * Projects menu rows onto Toolbar entries for a touch sheet, so the sheet reuses
 * the same controls, labels and focus model as the overflow panel.
 *
 * @param entries - Declarative menu rows of one menu-trigger entry.
 * @returns Entries where radio options and checkable rows become toggles.
 */
export function toolbarSheetEntries(entries: readonly QuireKitMenuEntry[]): QuireKitToolbarEntry[] {
  return entries.map((entry): QuireKitToolbarEntry => {
    if (entry.kind === "separator") return { value: entry.value, label: "", kind: "separator" };
    const base = {
      value: entry.value, label: entry.label,
      ...(entry.icon === undefined ? {} : { icon: entry.icon }),
      ...(entry.disabled === true ? { disabled: true } : {}),
      ...(entry.reason === undefined ? {} : { disabledReason: entry.reason })
    };
    if (entry.kind === "radio-group") {
      return { ...base, kind: "group", children: (entry.children ?? []).map(child => ({
        ...toolbarSheetEntries([child])[0]!, kind: "toggle" as const, pressed: child.value === entry.selectedValue
      })) };
    }
    if (entry.kind === "group" || entry.kind === "submenu") return { ...base, kind: "group", children: toolbarSheetEntries(entry.children ?? []) };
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
