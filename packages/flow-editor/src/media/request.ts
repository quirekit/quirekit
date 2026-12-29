import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import type { FlowchartImage } from "@quirekit/flowchart";
import type { FlowMediaRequest } from "./types";

/**
 * Capture the selected node from the document. Clipboard projections can detach parent groups.
 * @param owner - Current graph session.
 * @param version - Host document generation.
 * @param tab - Initial image source.
 * @param replace - Require a single unlocked image.
 * @returns Immutable editing target.
 */
export async function captureFlowMedia(owner: FlowchartEditor, version: number, tab: FlowMediaRequest["tab"], replace: boolean): Promise<FlowMediaRequest> {
  if (!replace) return { owner, version, tab };
  const state = owner.getState();
  const node = (await owner.getDocument()).nodes.find(item => item.id === state.selectedIds[0]);
  if (!node?.image || state.selectedIds.length !== 1 || state.selectionLocked) throw new Error("请选择图片节点");
  return { owner, version, tab, node };
}

/**
 * @param task - Frozen source identity and optional node.
 * @param owner - Currently mounted graph.
 * @param version - Latest host generation.
 * @param image - Validated media.
 */
export function applyFlowMedia(task: FlowMediaRequest, owner: FlowchartEditor | undefined, version: number, image: FlowchartImage): void {
  const state = owner?.getState();
  if (!owner || owner !== task.owner || version !== task.version || !state || state.readOnly || state.composing ||
      (task.node && (state.selectionLocked || state.selectedIds.length !== 1 || state.selectedIds[0] !== task.node.id)))
    throw new Error("编辑目标已改变，请重新打开");
  if (task.node) owner.setImage(task.node.id, image, task.node);
  else owner.addImage(image);
}
