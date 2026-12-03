import type { MindMapPoint } from "@quirekit/mind-map";
import type { SimpleNode } from "../../vendor/types";

/** A completed drop location expressed in canonical topic identities. */
export type MindMapDropLocation =
  | { /** Inserts by a sibling. */ readonly kind: "reorder"; /** Stationary sibling. */ readonly anchorId: string;
    /** Position in sibling order. */ readonly placement: "before" | "after" }
  | { /** Attaches to a new parent. */ readonly kind: "attach"; /** New parent. */ readonly parentId: string }
  | { /** Detaches attached topics or moves floating ones. */ readonly kind: "float" };

/** A completed gesture, committed atomically after preview cleanup. */
export type MindMapDrop = MindMapDropLocation & {
  /** Topmost moved subtrees, never both an ancestor and its child. */ readonly moves: readonly {
    /** Stable node id. */ readonly id: string;
    /** Root-relative free position. */ readonly position: MindMapPoint;
    /** Original subtree growth direction. */ readonly side: "left" | "right";
  }[];
};

/** Geometry captured once at gesture start, excluding all hidden descendants. */
export interface MindMapHit {
  /** Runtime identity for selection projection only. */ readonly node: SimpleNode;
  /** Stable canonical identity. */ readonly id: string;
  /** World-space left. */ readonly x: number;
  /** World-space top. */ readonly y: number;
  /** World width. */ readonly width: number;
  /** World height. */ readonly height: number;
}

/** A drag outcome projected from visible geometry, before any source mutation. */
export type MindMapDropTarget =
  | { /** Inserts by a sibling. */ readonly kind: "reorder"; /** Stationary sibling. */ readonly hit: MindMapHit;
    /** Position in sibling order. */ readonly placement: "before" | "after"; /** Direction in which siblings are arranged. */ readonly axis: "x" | "y" }
  | { /** Attaches to a new parent. */ readonly kind: "attach"; /** Visible destination parent. */ readonly hit: MindMapHit }
  | { /** Indicates a free placement, an inactive slot, or a would-be cycle. */ readonly kind: "float" | "cancel" | "invalid" };

/** Instance-owned gesture callbacks. */
export interface MindMapGestureOptions {
  /** @returns Whether IME or readonly currently forbids authoring. */ blocked(): boolean;
  /** @returns Whether dragging empty canvas draws a marquee instead of panning. */ marquee(): boolean;
  /** @param drop - Resolved atomic change. @returns Completion of persisted move. */ drop(drop: MindMapDrop): Promise<void>;
  /** @param point - Root-relative position. @returns Completion of adding a topic. */ add(point: MindMapPoint): Promise<void>;
  /** @param error - Event-owned failure. */ report(error: unknown): void;
}
