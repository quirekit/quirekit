import { Strike } from "@quirekit/starter-kit";
import { createTextAction } from "./action";
import {
  createClassicEditorRibbonAction,
  createClassicEditorSelectionPopupAction
} from "../surfaces";

const strikeAction = createTextAction("strike");

/** Classic-aware Strike Mark with one direct action and surface contributions. */
export const ClassicEditorStrike = Strike.extend({
  /**
   * Creates the Strike ribbon item.
   *
   * @returns Strike ribbon contribution.
   */
  addRibbonItems() {
    return [createClassicEditorRibbonAction(
      "ribbon.strike",
      "home-format",
      strikeAction
    )];
  },

  /**
   * Creates the Strike item beside a non-empty text selection.
   *
   * @returns Strike selection-popup contribution.
   */
  addSelectionPopupItems() {
    return [{ ...createClassicEditorSelectionPopupAction(
      "selection.strike", strikeAction
    ), placement: "primary" as const }];
  }
});
