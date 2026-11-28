import type { Node } from "@antv/x6";
import { isFlowchartContainer, isSequenceParticipant, type FlowchartPort } from "@quirekit/flowchart";
import { readNode } from "../../codec/read";
import { flowRuntimeText } from "../locale/messages";
import { isLocked } from "../structure/permissions";
import type { FlowRuntime } from "../types";

const sides: readonly FlowchartPort[] = ["top", "right", "bottom", "left"];
const opposite: Readonly<Record<FlowchartPort, FlowchartPort>> = { top: "bottom", bottom: "top", left: "right", right: "left" };

/** Screen-pixel handles outside the selection frame, one per side, clear of the resize handles. */
export const connectHandleStyles = `
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-connect {
  width: 16px; height: 16px; border: 0; border-radius: 50%; background: transparent; cursor: crosshair; touch-action: none;
}
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-connect::after {
  content: ""; position: absolute; inset: 4px; border-radius: 50%; background: var(--qk-flow-control-color);
  opacity: .5; transition: opacity .12s, transform .12s;
}
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-connect:hover { background: transparent; }
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-connect:hover::after { opacity: 1; transform: scale(1.4); }
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-connect[data-side="top"] { top: -24px; left: 50%; margin-left: -8px; }
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-connect[data-side="bottom"] { bottom: -24px; left: 50%; margin-left: -8px; }
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-connect[data-side="left"] { left: -24px; top: 50%; margin-top: -8px; }
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-connect[data-side="right"] { right: -24px; top: 50%; margin-top: -8px; }
[data-quirekit-flowchart] .x6-widget-transform-active > .qk-flow-connect { display: none; }
`;

/** @param runtime - Permission authority. @param node - Candidate source. @returns Whether an ordinary, writable shape may start a connector. */
function connectable(runtime: FlowRuntime, node: Node): boolean {
  const shape = readNode(node).shape;
  return !runtime.readOnly && !runtime.presenting && !runtime.exporting && !isLocked(node) && !isFlowchartContainer(shape)
    && !isSequenceParticipant(shape) && !shape.startsWith("phase-") && shape !== "activation" && shape !== "destruction";
}

/** @param runtime - Graph owning the shape. @param node - Connector source. @param side - Visual side of the pressed handle. @param event - Primary press. */
function press(runtime: FlowRuntime, node: Node, side: FlowchartPort, event: MouseEvent): void {
  if (event.button !== 0) return;
  // The widget sits outside every cell; an unhandled press would read as a blank click and drop the selection.
  event.preventDefault(); event.stopPropagation();
  const { graph } = runtime, document = runtime.mount.ownerDocument;
  if (!graph.hasCell(node) || !connectable(runtime, node)) return;
  const source = readNode(node), mirrored = side === "left" || side === "right" ? source.flipX : source.flipY;
  const magnet = graph.findViewByCell(node)?.container.querySelector(`.x6-port-body[port="${mirrored ? opposite[side] : side}"]`);
  if (!magnet) return;
  const origin = { x: event.clientX, y: event.clientY };
  /** Ends the press; a plain click never creates a connector. */
  function release(): void { document.removeEventListener("mousemove", drag); document.removeEventListener("mouseup", release); }
  /** @param move - Pointer travel since the press. */
  function drag(move: MouseEvent): void {
    if (runtime.destroyed || !graph.hasCell(node)) { release(); return; }
    if (Math.hypot(move.clientX - origin.x, move.clientY - origin.y) < 3) return;
    release();
    // Hand the gesture to the port's own magnet so snapping, validation and history stay with the graph.
    magnet!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0, buttons: 1, clientX: move.clientX, clientY: move.clientY }));
  }
  document.addEventListener("mousemove", drag); document.addEventListener("mouseup", release);
}

/** @param runtime - Instance language. Updates mounted handle labels only. */
export function labelConnectHandles(runtime: FlowRuntime): void {
  const title = flowRuntimeText(runtime.locale, "拖动连线");
  runtime.mount.querySelectorAll<HTMLElement>(".qk-flow-connect").forEach(handle => { handle.title = title; handle.setAttribute("aria-label", title); });
}

/**
 * Lets a selected shape start a connector even though its selection frame covers the ports.
 * @param runtime - Mounted graph and permissions.
 * @param node - Shape owning the current native widget.
 */
export function presentConnectHandles(runtime: FlowRuntime, node: Node): void {
  const widget = runtime.mount.querySelector<HTMLElement>(".x6-widget-transform");
  if (!widget || widget.querySelector(".qk-flow-connect") || !connectable(runtime, node)) return;
  for (const side of sides) {
    const handle = runtime.mount.ownerDocument.createElement("div");
    handle.className = "qk-flow-connect"; handle.dataset.side = side;
    handle.addEventListener("mousedown", event => press(runtime, node, side, event));
    widget.append(handle);
  }
  labelConnectHandles(runtime);
}
