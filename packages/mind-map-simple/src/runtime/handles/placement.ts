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

/** @param box - Topic rectangle. @param side - Handle side. @returns Handle center in mount coordinates. */
export function mindMapHandleCenter(box: MindMapHandleBox, side: MindMapHandleSide): { readonly x: number; readonly y: number } {
  if (side === "bottom") return { x: box.left + box.width / 2, y: box.top + box.height + BOTTOM_GAP };
  return { x: side === "left" ? box.left - HANDLE_GAP : box.left + box.width + HANDLE_GAP, y: box.top + box.height / 2 };
}
