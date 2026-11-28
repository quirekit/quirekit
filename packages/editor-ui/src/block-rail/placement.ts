import type { EditorUIBlockRailPlacement, EditorUIBlockRailPlacementInput } from "./types";

/**
 * Places the block rail beside a block, the rule every editor shares: the rail's right edge keeps a fixed gap to the
 * left of the content; a text block centres the handle on its first line of text; a block piece that does not start
 * with that line, and an object such as a table or image, align the rail with the block's top plus a fixed offset.
 * @param input - Block geometry in the host's coordinate space. @returns Rail position in the same space.
 */
export function placeEditorUIBlockRail(input: EditorUIBlockRailPlacementInput): EditorUIBlockRailPlacement {
  const railHeight = input.railHeight ?? 26, inset = input.inset ?? 8;
  const top = input.kind === "text" && input.firstLine ? input.firstLine.y + (input.firstLine.height - railHeight) / 2
    : input.block.y + (input.objectOffset ?? 0);
  return { right: input.contentLeft - inset, top, centerY: top + railHeight / 2 };
}
