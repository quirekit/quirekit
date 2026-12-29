import { classicClipboardSelection } from "./rows";
import type { ClassicEditorActionSelectionPopupItemContribution } from "@classic/types";
import { classicEditorClipboardActions } from "./actions";

/** Feature-owned compact entries; default desktop toolbars retain keyboard copy. */
export const classicEditorClipboardSelectionItems: readonly ClassicEditorActionSelectionPopupItemContribution[] =
  classicClipboardSelection.map(({operation, ...item}) => ({
    ...item, kind: "selection-popup-item",
    action: classicEditorClipboardActions[operation],
    whenTrigger: (_trigger, context) => context.root.dataset.layout === "compact",
    dismissAfterExecute: true,
    restoreEditorFocus: false
  }));
