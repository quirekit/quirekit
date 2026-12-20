import type { QuireDisplayList } from "@quirekit/renderer";
import {
  createQuirePageStackDisplayListsForRects,
  createQuirePageStackDisplayListChunkIndex,
  readQuireDisplayChunkDisplayListDirtyBounds
} from "@quirekit/view-engine";
import { replaceMountedDrawingPreviewCommands } from "../display-chunks/replace";
import { replaceMountedSelectionOverlayCommands } from "../selection-overlay";
import type { QuirePageStackDisplayListChunkIndex } from "./types";

/**
 * Reprojects only the requested family against the retained page set.
 * @param index - Previous chunks in page order.
 * @param list - Incoming commands in document coordinates.
 * @param ids - Explicitly replaced command ids.
 * @param family - Selection owns caret and range commands in addition to the supplied ids.
 * @returns Updated chunks with the other paint layer and its bounds retained.
 */
function refreshPageCommands(
  index: QuirePageStackDisplayListChunkIndex | undefined,
  list: QuireDisplayList,
  ids: ReadonlySet<string>,
  family: "selection" | "overlay" | "content"
): QuirePageStackDisplayListChunkIndex | undefined {
  if (index === undefined) return undefined;
  const pages = createQuirePageStackDisplayListsForRects(list, index.chunks.map(chunk => chunk.pageRect));
  const replace = family === "selection" ? replaceMountedSelectionOverlayCommands : replaceMountedDrawingPreviewCommands;
  return createQuirePageStackDisplayListChunkIndex(index.chunks.map((chunk, pageIndex) => {
    const incoming = pages[pageIndex]!;
    const previous = family === "content" ? chunk.contentDisplayList : chunk.overlayDisplayList;
    // Page clipping precedes replacement. Dirty bounds must include the retained commands too.
    const refreshed = { ...incoming, commands: replace(previous.commands, incoming.commands, ids) };
    const bounds = readQuireDisplayChunkDisplayListDirtyBounds(refreshed, chunk.pageRect);
    return family === "content"
      ? { ...chunk, contentDirtyBounds: bounds, contentDisplayList: refreshed }
      : { ...chunk, overlayDirtyBounds: bounds, overlayDisplayList: refreshed };
  }));
}

/**
 * Refreshes caret and selection commands while preserving document content.
 * @param index - Existing page-local chunk index.
 * @param overlayDisplayList - New selection in document coordinates.
 * @param replacedCommandIds - Additional runtime-activated command ids.
 * @returns Updated chunk index, or undefined if no chunks were retained.
 */
export function refreshQuirePageStackOverlayDisplayListChunks(
  index: QuirePageStackDisplayListChunkIndex | undefined,
  overlayDisplayList: QuireDisplayList,
  replacedCommandIds: ReadonlySet<string> = new Set()
): QuirePageStackDisplayListChunkIndex | undefined {
  return refreshPageCommands(index, overlayDisplayList, replacedCommandIds, "selection");
}

/**
 * Replaces an explicitly owned preview without removing the selection.
 * @param index - Existing page-local chunk index.
 * @param overlayDisplayList - Preview in document coordinates.
 * @param replacedCommandIds - Exact accepted and previous-preview ids to remove.
 * @returns Updated chunk index, or undefined if no chunks were retained.
 */
export function refreshQuirePageStackExactOverlayCommands(
  index: QuirePageStackDisplayListChunkIndex | undefined,
  overlayDisplayList: QuireDisplayList,
  replacedCommandIds: ReadonlySet<string>
): QuirePageStackDisplayListChunkIndex | undefined {
  return refreshPageCommands(index, overlayDisplayList, replacedCommandIds, "overlay");
}

/**
 * Replaces an explicitly owned family of content commands.
 * @param index - Existing page-local chunk index.
 * @param contentDisplayList - Replacement content in document coordinates.
 * @param replacedCommandIds - Exact accepted command ids to remove.
 * @returns Updated chunk index, or undefined if no chunks were retained.
 */
export function refreshQuirePageStackExactContentCommands(
  index: QuirePageStackDisplayListChunkIndex | undefined,
  contentDisplayList: QuireDisplayList,
  replacedCommandIds: ReadonlySet<string>
): QuirePageStackDisplayListChunkIndex | undefined {
  return refreshPageCommands(index, contentDisplayList, replacedCommandIds, "content");
}
