/** A topic's rectangle in mount coordinates. */
export interface MindMapHandleBox {
  /** Left edge. */ readonly left: number;
  /** Top edge. */ readonly top: number;
  /** Width. */ readonly width: number;
  /** Height. */ readonly height: number;
}

/** Side of the topic a handle sits on. */
export type MindMapHandleSide = "left" | "right" | "bottom";

/** Where the two quick-add handles of a topic go. */
export interface MindMapHandleSides {
  /** Side that adds a subtopic. */ readonly child: MindMapHandleSide;
  /** Side that adds a sibling below or beside; absent for a root topic. */ readonly sibling?: MindMapHandleSide;
}

/** Gap between a topic's edge and its handle's center, in CSS pixels. */
const HANDLE_GAP = 16;
/** Smaller gap below a topic, where the next sibling is usually close. */
const BOTTOM_GAP = 12;
/** Minimum perpendicular separation from the fold dot, in CSS pixels. */
const FOLD_CLEARANCE = 22;

/**
 * Chooses handle sides from the direction children grow: tree layouts add subtopics on the
 * growth side and siblings below; organization and timeline layouts add subtopics below and
 * siblings to the right.
 * @param layout - Renderer layout name. @param direction - Branch growth direction of the topic.
 * @param root - Whether the topic is a root, which has no siblings.
 * @returns Handle sides.
 */
export function mindMapHandleSides(layout: string, direction: "left" | "right" | undefined, root: boolean): MindMapHandleSides {
  const vertical = layout === "organizationStructure" || layout === "timeline";
  const child: MindMapHandleSide = vertical ? "bottom" : layout === "logicalStructureLeft" || direction === "left" ? "left" : "right";
  return root ? { child } : { child, sibling: vertical ? "right" : "bottom" };
}

/** @param box - Topic rectangle. @param side - Handle side. @param clearFold - Whether the fold dot shares this side.
 * @returns Handle center in mount coordinates.
 */
export function mindMapHandleCenter(box: MindMapHandleBox, side: MindMapHandleSide, clearFold = false): { readonly x: number; readonly y: number } {
  const centerX = box.left + box.width / 2, centerY = box.top + box.height / 2;
  const right = box.left + box.width, bottom = box.top + box.height;
  if (side === "bottom") return { x: clearFold ? Math.min(box.left, centerX - FOLD_CLEARANCE) : centerX, y: bottom + BOTTOM_GAP };
  return { x: side === "left" ? box.left - HANDLE_GAP : right + HANDLE_GAP,
    y: clearFold ? Math.max(bottom, centerY + FOLD_CLEARANCE) : centerY };
}
