import { bindFlowLocale } from "../locale/controls";
import { flowRuntimeText } from "../locale/messages";
import type { FlowRuntime } from "../types";
import type { Node, Transform } from "@antv/x6";
import { readNode } from "../../codec/read";
import { connectHandleStyles, labelConnectHandles, presentConnectHandles } from "../connections/handles";

// The vendor scales the selection bounds, not the handle elements. Keep this
// chrome in screen CSS pixels so zooming never shrinks its hit target.
const styles = `
[data-quirekit-flowchart] {
  --qk-flow-control-color: color-mix(in srgb, var(--qk-flow-control-accent) 82%, var(--qk-flow-control-line));
}
[data-quirekit-flowchart] .x6-widget-transform {
  border-color: var(--qk-flow-control-color); border-style: solid; border-radius: 0;
}
[data-quirekit-flowchart] .x6-widget-selection-box,
[data-quirekit-flowchart] .x6-widget-selection-inner {
  border-color: transparent; outline: 1px solid var(--qk-flow-control-color); box-shadow: none;
}
[data-quirekit-flowchart] .x6-widget-transform-active { border-color: transparent; }
[data-quirekit-flowchart] .x6-widget-transform > .x6-widget-transform-resize {
  border-color: var(--qk-flow-control-color); background: var(--qk-flow-control-surface);
}
[data-quirekit-flowchart] .x6-widget-transform > .x6-widget-transform-resize:hover,
[data-quirekit-flowchart] .x6-widget-transform > .x6-widget-transform-resize.x6-widget-transform-active-handle {
  border-color: var(--qk-flow-control-accent);
  background: color-mix(in srgb, var(--qk-flow-control-accent) 14%, var(--qk-flow-control-surface));
}
/* Off the top-right corner: the top-center line belongs to the connect handle and incoming connectors. */
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-rotate {
  top: -34px; right: -34px; left: auto; width: 28px; height: 28px; transform: none;
  border-radius: 0; border: 0; background: transparent; box-shadow: none;
  color: var(--qk-flow-control-color); cursor: grab; touch-action: none;
}
[data-quirekit-flowchart] .qk-flow-rotate > svg {
  position: absolute; top: 4px; left: 4px; width: 20px; height: 20px;
  fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round;
  stroke-linejoin: round; pointer-events: none;
}
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-rotate:hover,
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-rotate.x6-widget-transform-active-handle {
  color: var(--qk-flow-control-accent);
}
[data-quirekit-flowchart] .x6-widget-transform > .qk-flow-rotate.x6-widget-transform-active-handle { cursor: grabbing; }
`;

/** @param runtime - Instance-owned screen controls and current appearance. */
export function updateTransformAppearance(runtime: FlowRuntime): void {
  runtime.mount.style.setProperty("--qk-flow-control-accent", runtime.appearance.primary);
  runtime.mount.style.setProperty("--qk-flow-control-line", runtime.appearance.line);
  runtime.mount.style.setProperty("--qk-flow-control-surface", runtime.appearance.surface);
}

/** @param runtime - Instance language. Updates the mounted rotate handle label only. */
function labelRotate(runtime: FlowRuntime): void {
  const handle = runtime.mount.querySelector<HTMLElement>(".qk-flow-rotate");
  if (handle) { handle.title = flowRuntimeText(runtime.locale, "拖动旋转图形"); handle.setAttribute("aria-label", handle.title); }
}

/** @param runtime - Mounted graph. @param node - Shape owning the native widget that was just created. */
function decorate(runtime: FlowRuntime, node: Node): void {
  const document = runtime.mount.ownerDocument, handle = runtime.mount.querySelector<HTMLElement>(".x6-widget-transform-rotate");
  if (handle && !handle.classList.contains("qk-flow-rotate")) {
    handle.classList.add("qk-flow-rotate"); labelRotate(runtime);
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24"); icon.setAttribute("aria-hidden", "true");
    // Native graph adornment stays independent of framework UI and document SVG.
    const arc = document.createElementNS(icon.namespaceURI, "path");
    arc.setAttribute("d", "M12 5a7 7 0 1 0 7 7");
    const head = document.createElementNS(icon.namespaceURI, "path");
    head.setAttribute("d", "m11 1 6 4-6 4Z"); head.setAttribute("fill", "currentColor"); head.setAttribute("stroke", "none");
    icon.append(arc, head); handle.append(icon);
  }
  presentConnectHandles(runtime, node);
}

/**
 * Gives the one selected shape its handles when the selection did not come from a click on it.
 * @param runtime - Selection and permission authority; the plugin still decides whether a widget is admitted.
 */
export function showTransformControls(runtime: FlowRuntime): void {
  const selected = runtime.graph.getSelectedCells(), node = selected[0];
  // A group keeps the widget of its clicked member, so it never claims one itself.
  if (selected.length !== 1 || !node?.isNode() || readNode(node).shape === "group") return;
  runtime.graph.getPlugin<Transform>("transform")?.createWidget(node); decorate(runtime, node);
}

/** @param runtime - Mounted graph after the native Transform plugin. @returns Instance listener/style cleanup. */
export function bindTransformControls(runtime: FlowRuntime): () => void {
  const { graph, mount } = runtime;
  const style = mount.ownerDocument.createElement("style"); style.textContent = styles + connectHandleStyles; mount.append(style);
  updateTransformAppearance(runtime);
  /** @param args - Clicked shape; Transform's own listener has already created its widget. */
  function clicked({ node }: { node: Node }): void { decorate(runtime, node); }
  /** Follows keyboard, command and rubber-band selection. */
  function selected(): void { showTransformControls(runtime); }
  const unbindLocale = bindFlowLocale(runtime, () => { labelRotate(runtime); labelConnectHandles(runtime); });
  graph.on("node:click", clicked); graph.on("selection:changed", selected);
  return () => { unbindLocale(); graph.off("node:click", clicked); graph.off("selection:changed", selected); style.remove(); };
}
