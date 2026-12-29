import type { WordNodeRevisionKind, WordRevisionIdentity } from "./identity";

/** Shared insertion/deletion identity stored on one complete node owner. */
export interface WordNodeRevisionAttrs extends WordRevisionIdentity {
  /** Exact whole-node operation pending review. */
  readonly kind: WordNodeRevisionKind;
  /** Exact schema node type expected at the carrier position. */
  readonly nodeType: string;
  /** Another reviewer's pending insertion of the node a deletion removes, as Word keeps both on one carrier. */
  readonly insertion?: WordNodeRevisionAttrs | null | undefined;
}
