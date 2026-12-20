import { OFDIdAllocator } from "../../id";
import type { OFDAssignedGraphic, OFDAssignedLayer, OFDAssignedPageBlock, OFDAssignedPageBlockChild } from "../types";
import type { OFDLayerSnapshot, OFDPageBlockChildSnapshot } from "../../document/state";

/**
 * Assigns document-wide IDs to one ordered layer sequence.
 *
 * @param layers - Immutable layer snapshots.
 * @param ids - Shared document-wide identifier allocator.
 * @returns Assigned layers and descendants.
 */
export function assignOFDLayers(
  layers: readonly OFDLayerSnapshot[],
  ids: OFDIdAllocator
): readonly OFDAssignedLayer[] {
  return layers.map(layer => ({
    source: layer,
    id: ids.allocate(),
    objects: layer.objects.map(object => assignOFDPageBlockChild(object, ids))
  }));
}

/**
 * Assigns one page-block child while retaining recursive tree order.
 *
 * @param child - Graphic or nested page block to assign.
 * @param ids - Shared document-wide identifier allocator.
 * @returns Assigned graphic or nested page block.
 */
export function assignOFDPageBlockChild(
  child: OFDPageBlockChildSnapshot,
  ids: OFDIdAllocator
): OFDAssignedPageBlockChild {
  if (child.type === "page-block") {
    return assignOFDPageBlock(child, ids);
  }
  return assignOFDGraphic(child, ids);
}

/**
 * Assigns one recursively nested page block.
 *
 * @param source - Source page-block snapshot.
 * @param ids - Shared document-wide identifier allocator.
 * @returns Assigned page block and descendants.
 */
function assignOFDPageBlock(
  source: Extract<OFDPageBlockChildSnapshot, { type: "page-block" }>,
  ids: OFDIdAllocator
): OFDAssignedPageBlock {
  return {
    source,
    id: ids.allocate(),
    children: source.children.map(child => assignOFDPageBlockChild(child, ids))
  };
}

/**
 * Assigns one ordinary graphic object.
 *
 * @param source - Source graphic state.
 * @param ids - Shared document-wide identifier allocator.
 * @returns Assigned graphic object.
 */
function assignOFDGraphic(
  source: Exclude<OFDPageBlockChildSnapshot, { type: "page-block" }>,
  ids: OFDIdAllocator
): OFDAssignedGraphic {
  return { source, id: ids.allocate() };
}
