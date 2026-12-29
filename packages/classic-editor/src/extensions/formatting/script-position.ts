import { Subscript, Superscript } from "@quirekit/extension-text-style";
import { createTextAction } from "./action";
import {
  createClassicEditorRibbonAction,
  createClassicEditorSelectionPopupAction
} from "../surfaces";

const superscriptAction = createTextAction("superscript");
const subscriptAction = createTextAction("subscript");

/** Superscript semantics and shortcuts with shared Classic action surfaces. */
export const ClassicEditorSuperscript = Superscript.extend({
  /** @returns Superscript control beside the other character formats. */
  addRibbonItems() {
    return [createClassicEditorRibbonAction("ribbon.superscript", "home-format", superscriptAction)];
  },
  /** @returns The same superscript action for selected text. */
  addSelectionPopupItems() {
    return [{ ...createClassicEditorSelectionPopupAction("selection.superscript", superscriptAction), placement: "secondary" as const }];
  }
});

/** Subscript semantics and shortcuts with shared Classic action surfaces. */
export const ClassicEditorSubscript = Subscript.extend({
  /** @returns Subscript control beside superscript. */
  addRibbonItems() {
    return [createClassicEditorRibbonAction("ribbon.subscript", "home-format", subscriptAction)];
  },
  /** @returns The same subscript action for selected text. */
  addSelectionPopupItems() {
    return [{ ...createClassicEditorSelectionPopupAction("selection.subscript", subscriptAction), placement: "secondary" as const }];
  }
});
