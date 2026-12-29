import type { QuireJSONContent } from "@quirekit/core";
import { defineDocxCodecServiceKey, type LitAstNode } from "@quirekit/lit-docx-contract";

/** Host-owned revision of a whole data view, written as Word writes a control inserted or deleted whole. */
export interface DataViewDocxRevisionService {
  /**
   * Reads the pending insertion or deletion of an imported data view.
   *
   * @param source - Source tagged block.
   * @param content - Converts the block's Word content, read only when the block records a change.
   * @param path - Stable structural source path.
   * @returns Attributes for the data view, or null when only part of its content carries the change.
   */
  readonly importAttrs: (
    source: LitAstNode,
    content: () => readonly QuireJSONContent[],
    path: string
  ) => Readonly<Record<string, unknown>> | null;
  /**
   * Writes the pending insertion or deletion of an exported data view.
   *
   * @param node - Canonical data view.
   * @param block - Projected tagged block.
   * @returns The block with the change on it and on its content.
   */
  readonly exportBlock: (node: QuireJSONContent, block: LitAstNode) => LitAstNode;
}

/** Typed host-service key for the data view's Word revision. */
export const dataViewDocxRevisionServiceKey = defineDocxCodecServiceKey<DataViewDocxRevisionService>(
  "quirekit.classic.data-view.revision"
);
