import type { QuireKitMenuEntry, QuireKitToolbarEntry } from "@quirekit/ui";
import type { ClassicFontLibraryToolbarController } from "./types";

/**
 * Presents the font field on the touch edit bar as a current-value menu: the
 * script scope comes first and keeps the sheet open, then one radio group of fonts.
 *
 * @param controller - Font library state shared with the desktop field.
 * @param editable - Whether the document accepts formatting.
 * @returns Menu entry whose sheet lists scopes and fonts.
 */
export function createClassicFontFamilyTouchEntry(controller: ClassicFontLibraryToolbarController, editable: boolean): QuireKitToolbarEntry {
  const label = controller.message("fontFamily");
  const scopes = controller.targetOptions.value.map((entry): QuireKitMenuEntry => entry.kind === "radio-group"
    ? { ...entry, children: entry.children?.map(child => ({ ...child, closeOnSelect: false })) }
    : entry);
  const selected = controller.currentFamilyOptionKey.value;
  return {
    value: "family", label, kind: "menu", text: controller.currentFamilyLabel.value, disabled: !editable,
    items: [...scopes, { value: "fonts-separator", label: "", kind: "separator" }, {
      value: "fonts", label, kind: "radio-group", ...(selected === null ? {} : { selectedValue: String(selected) }),
      children: controller.fontPickerOptions.value.map(option => ({ value: String(option.value), label: option.label, disabled: option.disabled }))
    }]
  };
}

/**
 * Lists every scope value offered before the fonts.
 *
 * @param entries - Script scope menu rows.
 * @returns Scope identities, so a touch choice can be told apart from a font.
 */
export function classicFontScopeValues(entries: readonly QuireKitMenuEntry[]): ReadonlySet<string> {
  return new Set(entries.flatMap(entry => [entry.value, ...(entry.children ?? []).map(child => child.value)]));
}
