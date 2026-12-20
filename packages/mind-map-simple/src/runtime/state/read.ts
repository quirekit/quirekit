import type { MindMapDocument } from "@quirekit/mind-map";
import type { MindMapEditorState } from "../../types";
import type { SimpleInstance } from "../../vendor/types";
import { mindMapStructureState } from "../authoring/state";

/**
 * Projects selection and viewport without converting the document tree.
 * @param instance - Mounted runtime.
 * @param base - Source layout fallback.
 * @param annotationId - Selected annotation, if any.
 * @param status - Controller state captured for this notification.
 * @returns Observable state of the editor.
 */
export function readEditorState(
  instance: SimpleInstance,
  base: MindMapDocument,
  annotationId: string | null | undefined,
  status: Pick<MindMapEditorState, "busy" | "geometryVersion" | "selectionVersion" | "editingText" | "composing" | "readOnly">
): MindMapEditorState {
  const { renderer, command, view } = instance;
  // A commit clears selection until layout completes. Keep the last announced nodes in that interval.
  const active = status.busy && !renderer.activeNodeList.length ? renderer.lastActiveNodeList ?? [] : renderer.activeNodeList;
  const node = active[0];
  const data = renderer.renderTree.data;
  const annotation = annotationId ? data._quirekitAnnotations?.find(entry => entry.id === annotationId) : undefined;
  return {
    ...status,
    rootText: data.text,
    structure: mindMapStructureState(instance),
    layout: data._quirekitLayout ?? base.layout,
    selectedId: node ? String(node.getData("uid")) : null,
    selectedIsRoot: node?.isRoot ?? false,
    selectedCount: active.length,
    selectedAnnotation: annotation ? { id: annotation.id, kind: annotation.kind } : null,
    canUndo: command.activeHistoryIndex > 0,
    canRedo: command.activeHistoryIndex < command.history.length - 1,
    scale: view.scale,
    x: view.x,
    y: view.y
  };
}
