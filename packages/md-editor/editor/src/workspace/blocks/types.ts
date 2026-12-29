import type { QuireBlockTone } from "@quirekit/ui/shared";
import type { MdObjectRect } from "../../objects/types";
import type { blockBadge } from "../../vue/blocks/labels";

/** Position in CSS lengths, shared by both native editor hosts. */
type RailPosition = Record<"left" | "top", string>;
/** Selection or insertion rectangle in the layer's CSS coordinate space. */
type RailFrame = Record<keyof MdObjectRect, string>;

/** Projected source block and its drag feedback. */
export interface MdBlockRail {
  /** Handle text or icon. */
  badge: ReturnType<typeof blockBadge>;
  /** Framework-independent palette key. */
  tone: QuireBlockTone;
  /** Handle origin in the document layer. */
  position: RailPosition;
  /** Highlight bounds in the same layer. */
  frame: RailFrame;
  /** Candidate insertion mark during a drag. */
  drop: RailFrame | null;
  /** Bounded source excerpt shown beside the pointer. */
  summary: string;
  /** Viewport position of the dragged excerpt. */
  ghost: RailPosition | null;
}
