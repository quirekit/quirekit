import type { Node } from "@quirekit/pm";
import type { QuireAiBlockItem } from "@quirekit/ai-contract";
import { whiteboardDiagramItems, type WhiteboardDocument } from "@quirekit/whiteboard";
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
  const items = whiteboardDiagramItems(board.scene);
  cache.set(board, items);
  return items;
}
