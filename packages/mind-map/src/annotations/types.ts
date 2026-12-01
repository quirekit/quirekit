/** Shared persistent identity and presentation for semantic annotations. */
export interface MindMapAnnotationBase {
  /** Document-local annotation identity, separate from topic identities. */ readonly id: string;
  /** Literal caption, at most 160 UTF-16 code units. */ readonly text: string;
  /** Explicit six-digit color; absence follows the host theme. */ readonly color?: string;
}

/** Edge of a topic a relation attaches to, at its midpoint. */
export type MindMapAnchorSide = "top" | "right" | "bottom" | "left";

/** Directed relationship between two existing topics. */
export interface MindMapRelation extends MindMapAnnotationBase {
  /** Discriminator. */ readonly kind: "relation";
  /** Starting topic identity. */ readonly from: string;
  /** Different ending topic identity. */ readonly to: string;
  /** Edge of the starting topic the line leaves from; absence picks the edge facing the other end. */ readonly fromSide?: MindMapAnchorSide;
  /** Edge of the ending topic the arrow attaches to; absence picks the edge facing the other end. */ readonly toSide?: MindMapAnchorSide;
  /**
   * Cubic curve handles, each an offset in world units from the centre of its own topic (start, then
   * end), as XMind stores them, so the curve keeps its shape when topics move; absence routes around
   * other topics automatically.
   */
  readonly controls?: readonly [MindMapRelationControl, MindMapRelationControl];
}

/** Offset of a relation's curve handle from the centre of the topic it belongs to. */
export interface MindMapRelationControl {
  /** Horizontal offset. */ readonly x: number;
  /** Vertical offset. */ readonly y: number;
}

/** Semantic grouping following topic identities across structural moves. */
export interface MindMapTopicGroup extends MindMapAnnotationBase {
  /** Bracket with caption, or enclosing frame. */ readonly kind: "summary" | "boundary";
  /** Unique members; their visible descendants participate in geometry. */ readonly topicIds: readonly string[];
}

/** Renderer-neutral annotation whose geometry is always derived. */
export type MindMapAnnotation = MindMapRelation | MindMapTopicGroup;
