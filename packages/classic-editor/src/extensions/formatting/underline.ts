import { Underline, isUnderlineActive } from "@quirekit/extension-underline";
import { createClassicUnderlineToolbar } from "./underline/toolbar";
import { createTextAction } from "./action";
import {
  createClassicEditorSelectionPopupAction
} from "../surfaces";

export const underlineAction = createTextAction("underline", ({ editor }) => isUnderlineActive(editor.state.pm));

/** Classic-aware Underline Mark with its existing action and ribbon placement. */
export const ClassicEditorUnderline = Underline.extend({
  /** @returns A split control retaining the existing underline contribution identity. */
  addRibbonWidgets() {
    return [{ kind: "ribbon-widget" as const, id: "ribbon.underline", groupId: "home-format", order: 123,
      toolbar: createClassicUnderlineToolbar }];
  },

  /**
   * Creates the Underline item beside a non-empty text selection.
   *
   * @returns Underline selection-popup contribution.
   */
  addSelectionPopupItems() {
    return [createClassicEditorSelectionPopupAction(
      "selection.underline",
      underlineAction
    )];
  }
});
