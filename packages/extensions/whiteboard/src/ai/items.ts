import type { Node } from "@quirekit/pm";
import type { QuireAiBlockItem } from "@quirekit/ai-contract";
import {
  whiteboardNoteTapes,
  whiteboardWindowNote,
  type WhiteboardElement,
  whiteboardRecord,
  type WhiteboardDocument
} from "@quirekit/whiteboard";
import { readWhiteboardNode } from "../source";

const cache = new WeakMap<WhiteboardDocument, readonly QuireAiBlockItem[]>();

/** @param node - Immutable source atom. @returns Native items with bound labels, omitting binary and private data. */
export function whiteboardItems(node: Node): readonly QuireAiBlockItem[] {
  const board = readWhiteboardNode(node);
  return board ? whiteboardBoardItems(board) : [];
}

/** @param board - Validated board, wherever the document stores it. @returns Native items with bound labels, omitting binary and private data. */
export function whiteboardBoardItems(board: WhiteboardDocument): readonly QuireAiBlockItem[] {
  const cached = cache.get(board);
  if (cached) return cached;
  const visible = board.scene.elements.filter(element => !element.isDeleted) as WhiteboardElement[];
  const tapes = whiteboardNoteTapes(visible);
  const strips = new Set(tapes.values());
  const labels = new Map(
    visible.filter(element => element.type === "text" && element.containerId).map(element => [element.containerId, element])
  );
  const items = visible
    .filter(element => !strips.has(element) && (element.type !== "text" || !element.containerId))
    .map(element => {
      const caption = element.type === "text" ? element : labels.get(element.id);
      const label = caption?.originalText ?? caption?.text;
      const properties: Record<string, string | number | boolean | null> = { type: element.type };
      const kind = whiteboardRecord(element.customData) ? element.customData.quirekitKind : undefined;
      if (kind === "file" || kind === "note") properties.kind = kind;
      if (kind === "note") properties.noteStyle = whiteboardWindowNote(element) ? "window" : tapes.has(element.id) ? "tape" : "plain";
      if (element.locked || caption?.locked || tapes.get(element.id)?.locked) properties.locked = true;
      if (typeof caption?.fontSize === "number") properties.fontSize = caption.fontSize;
      if (typeof element.frameId === "string") properties.frameId = element.frameId;
      for (const [key, value] of [
        ["fill", element.backgroundColor],
        ["color", caption?.strokeColor ?? element.strokeColor]
      ] as const)
        if (typeof value === "string" && /^#[0-9a-f]{6}$/iu.test(value)) properties[key] = value;
      for (const key of ["x", "y", "width", "height", "angle"]) {
        const value = element[key];
        if (typeof value === "number" && (key !== "angle" || value !== 0)) properties[key] = value;
      }
      if (element.type === "arrow")
        for (const [key, binding] of [
          ["from", element.startBinding],
          ["to", element.endBinding]
        ] as const) {
          if (whiteboardRecord(binding) && typeof binding.elementId === "string") properties[key] = binding.elementId;
        }
      return { id: String(element.id), ...(typeof label === "string" ? { label } : {}), properties };
    });
  cache.set(board, items);
  return items;
}
