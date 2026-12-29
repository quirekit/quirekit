import type { MdOutlinePosition } from "../types";
import type { QuireKitTreeNode } from "@quirekit/ui";

/** One confirmed Markdown heading, in document order. */
export interface MdOutlineEntry {
  /** Outline node id, derived from the heading's source start. */
  readonly id: string;
  /** Markdown heading depth, from one through six. */
  readonly level: number;
  /** Visible heading text without Markdown syntax. */
  readonly text: string;
  /** Source position where the heading starts. */
  readonly from: number;
}

/** Nested TreeView projection of flat outline entries. */
export interface MdOutlineTree {
  /** Root TreeView nodes in document order. */
  readonly nodes: readonly QuireKitTreeNode[];
  /** Ids of every node that has children. */
  readonly branches: readonly string[];
}

/** Rails beside the document column in the document layout. */
export interface MdRailInput {
  /** Whether block handles need room before the document. */
  readonly blockControls: boolean;
  /** Outline presentation. */
  readonly outline: "none" | "side" | "toggle";
  /** Side of the document the outline sits on. */
  readonly outlinePosition: MdOutlinePosition;
  /** Whether the comment rail is shown. */
  readonly comments: boolean;
  /** Sticky toolbar height, the top of the rails. */
  readonly toolbarHeight: number;
}
