import type { QuireKitMenuEntry, QuireKitToolbarEntry } from "@quirekit/ui/shared";

/**
 * @param label - Localized font command.
 * @param text - Current effective family label.
 * @param editable - Whether formatting is permitted.
 * @param targets - Active script choices and document settings.
 * @param selected - Selected font key.
 * @param fonts - Available families, including the document family.
 * @returns A single disclosure presenting script scope and font in the same sheet.
 */
export function classicMobileFontMenu(label:string, text:string, editable:boolean, targets:readonly QuireKitMenuEntry[],
  selected:string | number | null, fonts:readonly {value:string|number; label:string; disabled?:boolean|undefined}[]): QuireKitToolbarEntry {
  const scopes = targets.map((entry): QuireKitMenuEntry => entry.kind === "radio-group"
    ? { ...entry, children: entry.children?.map(child => ({ ...child, closeOnSelect: false })) }
    : entry);
  return {
    value: "family", label, kind: "menu", text, disabled: !editable,
    items: [...scopes, { value: "fonts-separator", label: "", kind: "separator" }, {
      value: "fonts", label, kind: "radio-group", ...(selected === null ? {} : { selectedValue: String(selected) }),
      children: fonts.map(option => ({ value: String(option.value), label: option.label, disabled: option.disabled }))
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
