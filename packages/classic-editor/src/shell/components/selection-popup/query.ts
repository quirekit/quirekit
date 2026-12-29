import type {
  ClassicEditorRenderContext,
  ClassicEditorSelectionPopupTrigger
} from "@classic/types";
import {
  resolveClassicEditorContributionBehavior
} from "../../contribution/utils";
import { isClassicEditorPresentationActionAvailable } from "../../../runtime/ui/presentation/actions";

import type { ClassicEditorAnySelectionPopupItemContribution } from "@classic/types";
export type { ClassicEditorAnySelectionPopupItemContribution } from "@classic/types";

export { resolveClassicEditorSelectionPopupTrigger } from "./geometry";

/**
 * Resolves applicable and installed items for the current selection.
 *
 * @param context - Current mounted editor context.
 * @param trigger - Current normalized selection trigger.
 * @param contributions - Registered selection Popup Menu items.
 * @returns Applicable selection actions in registry order.
 */
export function resolveClassicEditorSelectionPopupItems(
  context: ClassicEditorRenderContext | undefined,
  trigger: ClassicEditorSelectionPopupTrigger | null,
  contributions: readonly ClassicEditorAnySelectionPopupItemContribution[]
): readonly ClassicEditorAnySelectionPopupItemContribution[] {
  if (context === undefined || trigger === null) return [];
  return contributions.filter((item) => (
    ("toolbar" in item || item.whenTrigger?.(trigger, context) !== false)
    && (() => {
      if ("toolbar" in item) return true;
      const payload = item.payload?.(trigger, context);
      if ("action" in item) {
        return isClassicEditorPresentationActionAvailable(
          item.action, context, payload, "selection-popup", trigger
        );
      }
      const behavior = resolveClassicEditorContributionBehavior(item);
      return behavior !== undefined && context.instance.isContributionAvailable(behavior, payload);
    })()
  ));
}
