import { BlockSelection, isTextSelection } from "@quirekit/core";
import type { Node as PMNode, Selection } from "@quirekit/pm";
import {
  resolveBuiltinClassicEditorMessage,
  type BuiltinClassicEditorMessageKey
} from "../../../localization";
import type { ClassicEditorLocale } from "../../../types";
import type { ClassicEditorSelectionSummary } from "./types";

/** Status copy of each selected content kind. */
const selectionMessages: Readonly<Record<ClassicEditorSelectionSummary["kind"], BuiltinClassicEditorMessageKey>> = {
  caret: "caret",
  text: "selectedCharacters",
  blocks: "selectedBlocks",
  table: "selectedCells",
  image: "selectedImage",
  node: "selectedObjects"
};

/**
 * Names and counts what is selected from the selection alone, without walking its content.
 *
 * @param selection - Current selection.
 * @returns Selected content kind and quantity; every selection has one.
 */
export function summarizeClassicEditorSelection(selection: Selection): ClassicEditorSelectionSummary {
  if (selection instanceof BlockSelection) {
    return { kind: "blocks", count: selection.$to.index() - selection.$from.index() };
  }
  if (selection.empty) return { kind: "caret", count: 0 };
  if (isTextSelection(selection)) return { kind: "text", count: selection.to - selection.from };
  const { ranges } = selection;
  if (ranges.every(({ $from }) => $from.nodeAfter?.type.spec.tableRole === "cell")) {
    return { kind: "table", count: ranges.length };
  }
  const node = "node" in selection ? selection.node as PMNode : null;
  if (node !== null) return { kind: isPicture(node) ? "image" : "node", count: 1 };
  // Text dragged across tables or other structures, and whole-document selections.
  return { kind: "text", count: ranges.reduce((count, { $from, $to }) => count + $to.pos - $from.pos, 0) };
}

/**
 * Words a selection summary for the status bar of either framework.
 *
 * @param locale - Interface language.
 * @param summary - Selected content.
 * @returns Localized status sentence.
 */
export function formatClassicEditorSelection(locale: ClassicEditorLocale, { kind, count }: ClassicEditorSelectionSummary): string {
  return resolveBuiltinClassicEditorMessage(locale, selectionMessages[kind], { count });
}

/** @param node - Selected node. @returns Whether it is a picture rather than a shape, chart or other object. */
function isPicture({ attrs, type }: PMNode): boolean {
  return type.name === "image" || attrs.drawing?.kind === "picture";
}
