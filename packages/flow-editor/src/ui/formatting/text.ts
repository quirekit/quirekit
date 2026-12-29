import type { FlowchartNode, FlowchartTextFormat } from "@quirekit/flowchart";

/** @param node - Complete detached caption. @returns Plain runs and explicit inline overrides, retaining unstyled gaps. */
export function flowTextPreview(node: FlowchartNode) {
  const result: { text: string; format: FlowchartTextFormat }[] = [];
  let position = 0;
  for (const span of node.textSpans ?? []) {
    if (span.from > position) result.push({ text: node.text.slice(position, span.from), format: {} });
    result.push({ text: node.text.slice(span.from, span.to), format: span });
    position = span.to;
  }
  if (position < node.text.length) result.push({ text: node.text.slice(position), format: {} });
  return result;
}

/** @param node - Caption source. @returns Inherited type metrics resolved in preview space. */
export function flowCaptionStyle(node: FlowchartNode) {
  return { fontSize: (node.style.fontSize ?? 14) + "px", fontWeight: node.style.bold ? 600 : 400, color: node.style.color };
}

/** @param format - Explicit inline overrides. @returns Run CSS without changing the caption source. */
export function flowRunStyle(format: FlowchartTextFormat) {
  return { fontWeight: format.bold === undefined ? undefined : format.bold ? 600 : 400,
    fontStyle: format.italic ? "italic" : "normal", fontSize: format.fontSize ? format.fontSize + "px" : undefined,
    color: format.color, textDecoration: [format.underline ?? !!format.link ? "underline" : "", format.strike ? "line-through" : ""].filter(Boolean).join(" ") || "none" };
}
