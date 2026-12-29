import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { ClassicEditorToolbarContributionState } from "@classic/types";
import { resolveBuiltinClassicEditorMessage } from "@classic/localization";
import { resolveClassicEffectiveFontSize } from "@classic/extensions/typography/effective-format";
import { createClassicFontSizeOptions, resolveClassicFontSizeControlValue } from "@classic/extensions/typography/size-presets";

/**
 * Presents the size field on the touch edit bar as a current-value menu whose
 * presets open from the bottom; typing a custom size stays a desktop affordance.
 *
 * @param state - Toolbar state whose context follows the current selection and locale.
 * @returns Menu entry with the presets as one radio group.
 */
export function createClassicFontSizeTouchEntry(state: {context: Pick<ClassicEditorToolbarContributionState["context"], "editor" | "locale">}): QuireKitToolbarEntry {
  const locale = state.context.locale;
  const label = resolveBuiltinClassicEditorMessage(locale, "fontSize");
  const effective = resolveClassicEffectiveFontSize(state.context.editor);
  const current = resolveClassicFontSizeControlValue(locale, effective.kind === "single" ? effective.value : null);
  const options = createClassicFontSizeOptions(locale);
  const selected = current === null ? undefined : String(current);
  const text = options.find(option => String(option.value) === selected)?.label
    ?? selected ?? resolveBuiltinClassicEditorMessage(locale, effective.kind === "mixed" ? "mixed" : "fontSize");
  return {
    value: "size", label, kind: "menu", text, disabled: !state.context.editor.isEditable,
    items: [{ value: "sizes", label, kind: "radio-group", ...(selected === undefined ? {} : { selectedValue: selected }),
      children: options.map(option => ({ value: String(option.value), label: option.label })) }]
  };
}
