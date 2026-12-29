import type { EditorState as PMEditorState } from "@quirekit/pm";
import { isAtParentEdge } from "./positionAnchor";

/**
 * Reports whether the current collapsed selection is at the start of its node.
 *
 * @param state - Current ProseMirror state.
 * @returns Whether the selection is collapsed at the start of the parent node, past position anchors only.
 */
export function isAtStartOfNode(state: PMEditorState): boolean {
  const { $from, $to } = state.selection;

  if (!isAtParentEdge($from, "start") || $from.pos !== $to.pos) {
    return false;
  }

  return true;
}
