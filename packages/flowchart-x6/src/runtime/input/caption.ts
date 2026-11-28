import type { FlowchartNode } from "@quirekit/flowchart";
import { captionLayout } from "../../geometry/caption";
import type { FlowRuntime } from "../types";

/**
 * Lays the native input over the caption's safe area so text is edited where it is drawn.
 * @param runtime - Coordinate and theme authority.
 * @param node - Caption owner at the moment editing starts.
 * @param input - Native text owner; styled borderless and transparent.
 * @returns Mounted frame; removing it releases the input and its listener.
 */
export function frameCaptionInput(runtime: FlowRuntime, node: FlowchartNode, input: HTMLTextAreaElement): HTMLDivElement {
  const caption = captionLayout(node), scale = runtime.graph.zoom(), theme = runtime.appearance;
  const host = runtime.mount.getBoundingClientRect();
  const origin = runtime.graph.localToClient(node.x + caption.left, node.y + caption.top);
  const height = caption.height * scale, color = node.style.color ?? theme.text;
  const frame = runtime.mount.ownerDocument.createElement("div");
  // The frame carries position and rotation only; pointer hits outside the text fall through to the graph.
  Object.assign(frame.style, { position: "absolute", zIndex: "10", left: `${origin.x - host.x}px`, top: `${origin.y - host.y}px`,
    width: `${caption.width * scale}px`, height: `${height}px`, pointerEvents: "none" });
  if (node.rotation) {
    frame.style.transformOrigin = `${(node.width / 2 - caption.left) * scale}px ${(node.height / 2 - caption.top) * scale}px`;
    frame.style.transform = `rotate(${node.rotation}deg)`;
  }
  // Plain captions are drawn with one-em line advance, rich captions with 1.4; match both.
  Object.assign(input.style, { position: "absolute", left: "0", width: "100%", boxSizing: "border-box", resize: "none", border: "0",
    outline: "none", margin: "0", padding: "0", overflow: "hidden", background: "transparent", pointerEvents: "auto", color, caretColor: color,
    font: `${node.style.bold ? 600 : 400} ${(node.style.fontSize ?? 14) * scale}px ${theme.fontFamily}`,
    textAlign: node.style.textAlign ?? "center", lineHeight: node.textSpans?.length ? "1.4" : "1" });
  const share = caption.verticalAnchor === "top" ? 0 : caption.verticalAnchor === "bottom" ? 1 : 0.5;
  /** Keeps the text block on the caption's vertical anchor; overflowing text grows around that anchor. */
  function fit(): void {
    input.style.paddingTop = "0"; input.style.height = "0";
    const content = input.scrollHeight, free = height - content;
    input.style.paddingTop = `${Math.max(0, free) * share}px`;
    input.style.top = `${Math.min(0, free) * share}px`;
    input.style.height = `${Math.max(height, content)}px`;
  }
  input.addEventListener("input", fit);
  frame.append(input); runtime.mount.append(frame); fit();
  return frame;
}
