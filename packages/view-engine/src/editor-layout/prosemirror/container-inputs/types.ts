import type { Node as ProseMirrorNode } from "@quirekit/pm";
import type { QuireBlockLayoutInput } from "../../../layout/engine/block-types";
import type { QuireProseMirrorBlockInputOptions } from "../types";

/** One nested container collection. */
export interface QuireContainerCollection {
  /** Container node whose children are collected. */
  readonly node: ProseMirrorNode;
  /** Absolute document position of the container content start. */
  readonly contentStart: number;
  /** Structural path of the container; empty for the document. */
  readonly path: readonly number[];
  /** Options shared by every child of the collection. */
  readonly options: QuireProseMirrorBlockInputOptions;
}

/** Children of a container that are unchanged since the previous collection. */
export interface QuireContainerInputReuse {
  /** Number of leading children that are the same nodes at the same index. */
  readonly prefix: number;
  /** Number of trailing children that are the same nodes counted from the end. */
  readonly suffix: number;
  /** Current minus previous document position of the leading children. */
  readonly prefixDelta: number;
  /** Current minus previous document position of the trailing children. */
  readonly suffixDelta: number;
}

/**
 * Collects one block child through the ordinary per-child path.
 *
 * @param child - Child node.
 * @param offset - Offset of the child inside the container content.
 * @param index - Child index.
 * @returns Its input, or undefined when the child does not take part in block layout.
 */
export type QuireContainerChildCollector = (
  child: ProseMirrorNode,
  offset: number,
  index: number
) => QuireBlockLayoutInput | undefined;
