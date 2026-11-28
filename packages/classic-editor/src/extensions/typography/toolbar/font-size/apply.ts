import type { ClassicEditorToolbarContributionState } from "@classic/types";
import { resolveClassicFontSizeSelection } from "@classic/extensions/typography/size-presets";

/**
 * Applies one size choice through the extension-owned point-size command.
 *
 * @param state - Toolbar state whose context follows the current selection.
 * @param value - Preset identity or typed value chosen by the field or the touch menu.
 * @returns Whether a size was applied.
 */
export function applyClassicFontSize(state: ClassicEditorToolbarContributionState, value: string | number | null | undefined): boolean {
  if (!state.context.editor.isEditable || state.isTargetCurrent?.() === false || value === undefined) return false;
  const points = resolveClassicFontSizeSelection(value);
  if (points === null) return false;
  state.context.editor.commands.setFontSize(`${points}pt`);
  state.context.instance.refreshProductUi();
  return true;
}
