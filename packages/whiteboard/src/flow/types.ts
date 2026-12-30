/** One step keyed independently of its position in a table. */
export interface WhiteboardFlowRow {
  /** Unique business identifier, without a colon. */
  readonly key: string;
  /** Visible step name. */
  readonly label: string;
  /** Keys of the steps reached by outgoing arrows. */
  readonly next?: readonly string[];
  /** Optional branch captions aligned with next, including empty captions. */
  readonly conditions?: readonly string[];
}

/** Managed part of a single page. The host retains the last confirmed rows. */
export interface WhiteboardFlowRequest {
  /** New source snapshot. */
  readonly rows: readonly WhiteboardFlowRow[];
  /** Last confirmed snapshot from the same source and page, omitted on creation. */
  readonly previous?: readonly WhiteboardFlowRow[];
  /** Placement of newly introduced steps only. */
  readonly direction?: "right" | "down";
}
/** Geometry-free graph used by document, review and CLI hosts. */
export type WhiteboardFlowItem = {
  readonly id: string;
  readonly label: string;
  readonly role: string;
  readonly frame: string | null;
  readonly groups: readonly string[];
};
export type WhiteboardFlowEdge = {
  readonly id: string;
  readonly from: string | null;
  readonly to: string | null;
  readonly label: string;
  readonly inferred: boolean;
};
/** One actionable finding. A cycle can be intentional and does not prevent editing. */
export type WhiteboardFlowIssue = {
  readonly code: "dangling" | "inferred" | "unreadable" | "unnamed" | "isolated" | "disconnected" | "condition" | "cycle";
  readonly id: string;
};
export type WhiteboardFlowReport = {
  readonly nodes: readonly WhiteboardFlowItem[];
  readonly edges: readonly WhiteboardFlowEdge[];
  readonly starts: readonly string[];
  readonly ends: readonly string[];
  readonly issues: readonly WhiteboardFlowIssue[];
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly changed: readonly string[];
};

/** Ordered, reviewable projection. Business keys and temporary display keys never replace object IDs. */
export type WhiteboardFlowProjection = {
  readonly steps: readonly { id: string; key: string; label: string }[];
  readonly transitions: readonly { id: string; from: string; to: string; label: string }[];
  readonly annotations: readonly WhiteboardFlowItem[];
  readonly extraNodes: readonly string[];
  readonly extraEdges: readonly string[];
  readonly issues: readonly WhiteboardFlowIssue[];
};
