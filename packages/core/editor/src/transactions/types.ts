import type { QuireRange } from "../types";

/** Feature-owned declaration about the render impact of one complete transaction. */
export interface QuireTransactionRenderImpact {
  /**
   * Only transient presentation changes; document and all layout sources remain
   * unchanged. Consumers must still verify transaction and layout dependencies.
   */
  readonly kind: "presentation-only";
}

/** Transient intent of keyboard-like selection navigation with a fixed anchor. */
export interface QuireSelectionNavigation {
  /** Logical PM head movement: decreasing (-1) or increasing (1), not screen direction. */
  readonly direction: -1 | 1;
}

/**
 * Maps a position read from a transaction's document at one moment through
 * only the steps added since then.
 *
 * @param position - Position in the document as it was at that moment.
 * @param assoc - Side the position sticks to when content is inserted at it.
 * @returns The position in the transaction's current document.
 */
export type QuireTransactionPositionMap = (position: number, assoc?: -1 | 1) => number;

/**
 * Content a program brings from another document in one transaction, such as an excerpt that follows its source. Unlike a
 * paste it is not what a person typed or copied: rules for typed or pasted text do not run on it, while features still
 * give it identities of its own and the resources it needs.
 */
export interface QuireDocumentTransfer {
  /**
   * Ranges of the document before the transaction holding content an earlier transfer brought, which this one replaces
   * or unwraps. What that content brought with it, such as the locks of its controls, does not keep it in place.
   */
  readonly replaced: readonly QuireRange[];
}
