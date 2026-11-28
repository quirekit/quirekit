import { rebaseQuireInlineSourceAnchors } from "../../../../layout/cache/block/relocation/identity";
import type { QuireBlockTextFlowPlacement } from "../../../../layout/engine/block-types";
import type { ShapeTextblockFragmentsRequest } from "../shaping/types";

/**
 * Creates a reader of one retained shaping request at any document placement.
 *
 * Shaping is position-independent, so a request collected at one position
 * answers for another by moving its content bounds, run ranges and source
 * anchors together, and for another block id by renaming the ids it prefixes. The request of the last placement is kept, so repeated
 * reflow of a block that stays where it is shifts once.
 *
 * @param request - Shaping request retained from the collection that built the service.
 * @returns Reader resolving the request for a block's current placement.
 */
export function createPlacedShapeRequestReader(
  request: ShapeTextblockFragmentsRequest
): (placement: QuireBlockTextFlowPlacement) => ShapeTextblockFragmentsRequest {
  let placed = request;
  return (placement) => {
    const contentStart = placement.from + 1;
    const id = placement.id ?? request.id;
    if (placed.contentStart !== contentStart || placed.id !== id) {
      placed = contentStart === request.contentStart && id === request.id
        ? request
        : placeShapeRequest(request, contentStart - request.contentStart, id);
    }
    return placed;
  };
}

/**
 * Moves every document position of a shaping request by one delta and renames its block.
 *
 * @param request - Request at the position and id it was collected under.
 * @param delta - Current minus collected content start.
 * @param id - Current block id.
 * @returns Request at the current position and id.
 */
function placeShapeRequest(
  request: ShapeTextblockFragmentsRequest,
  delta: number,
  id: string
): ShapeTextblockFragmentsRequest {
  // Capabilities are resolved against one document state; their owner must be
  // collected again at the new position instead of being moved here.
  if (request.sourceCapabilities.length > 0) {
    throw new RangeError(
      `Textblock "${request.id}" carries source capabilities and must be rebound by its collector before it is reflowed at another position.`
    );
  }
  return {
    ...request,
    id,
    contentStart: request.contentStart + delta,
    contentEnd: request.contentEnd + delta,
    runs: request.runs.map((run) => ({
      ...run, range: { from: run.range.from + delta, to: run.range.to + delta }
    })),
    sourceAnchors: rebaseQuireInlineSourceAnchors(request.sourceAnchors, delta, request.id, id)
  };
}
