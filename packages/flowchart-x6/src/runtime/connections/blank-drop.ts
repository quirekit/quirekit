import type { Edge, EventArgs } from "@antv/x6";
import { canReplaceFlowchartShape, createFlowchartNode, type FlowchartNode, type FlowchartPort } from "@quirekit/flowchart";
import { v4 as uuidv4 } from "uuid";
import { readNode } from "../../codec/read";
import { appendNode } from "../content";
import { flowRuntimeText } from "../locale/messages";
import type { FlowRuntime, FlowTextInput } from "../types";
import { openCaption } from "../text/caption";

/**
 * @param source - Connector source shape.
 * @param point - Drop point in world coordinates.
 * @returns Side of the new shape facing the source, so the connector enters it head-on.
 */
function facingSide(source: FlowchartNode, point: { readonly x: number; readonly y: number }): FlowchartPort {
  const dx = point.x - (source.x + source.width / 2), dy = point.y - (source.y + source.height / 2);
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? "left" : "right") : (dy >= 0 ? "top" : "bottom");
}

/**
 * Turns a connector dragged out of a shape and released on empty canvas into a connected shape of the source's kind,
 * centered on the drop point. The release arrives before X6 closes its `add-edge` batch, so the connector and the
 * shape undo as one step. Connectors from containers or special shapes, and endpoints moved later, stay free.
 * @param runtime - Writable graph and locale.
 * @param text - Caption input, opened on the new shape once the connector gesture has finished.
 * @returns Listener cleanup.
 */
export function bindBlankConnectionDrop(runtime: FlowRuntime, text: FlowTextInput): () => void {
  const { graph } = runtime;
  // Only the connector created by the current drag; pasted or restored connectors are added outside that batch.
  let fresh: string | null = null;
  /** @param args - Added connector. */
  function added(args: EventArgs["edge:added"]): void { if (graph.model.hasActiveBatch("add-edge")) fresh = args.edge.id; }
  /** @param args - Release of the drag gesture. */
  function released(args: EventArgs["edge:mouseup"]): void {
    const edge = args.edge as Edge, isFresh = fresh === edge.id;
    fresh = null;
    if (!isFresh || edge.getTargetCell() || runtime.readOnly || runtime.presenting || runtime.exporting || graph.getCellCount() >= 10000) return;
    const sourceCell = edge.getSourceCell();
    if (!sourceCell?.isNode()) return;
    const source = readNode(sourceCell);
    if (!canReplaceFlowchartShape(source.shape)) return;
    try {
      const point = edge.getTargetPoint(), id = `node-${uuidv4()}`;
      const created = createFlowchartNode(id, source.shape, { x: 0, y: 0 }, flowRuntimeText(runtime.locale, "新图形"));
      const node: FlowchartNode = { ...created, width: source.width, height: source.height, x: point.x - source.width / 2, y: point.y - source.height / 2,
        style: { ...source.style }, ...(source.parent ? { parent: source.parent } : {}) };
      appendNode(runtime, node);
      edge.setTarget({ cell: id, port: facingSide(source, point) });
      graph.resetSelection(id);
      openCaption(runtime, text, id);
    } catch (error) { runtime.fail(error); }
  }
  graph.on("edge:added", added); graph.on("edge:mouseup", released);
  return () => { graph.off("edge:added", added); graph.off("edge:mouseup", released); };
}
