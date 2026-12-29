import type { Node } from "@quirekit/pm";

/** Single searchable insertion declaration consumed by both entry points. */
export interface BlockInsertItem {
  /** Stable product intent. */
  readonly id: string;
  /** Visible name. */
  readonly label: string;
  /** Purpose shown below the name. */
  readonly description: string;
  /** Shared registry icon. */
  readonly icon: string;
  /** Task group label. */
  readonly group: string;
  /** Search aliases. */
  readonly keywords: string;
  /** Required canonical schema node. */
  readonly node: string;
  /** Whether the slash path can capture a target for this entry. */
  readonly slash: boolean;
}
/** Bounded committed slash source; an immutable document guards acceptance. */
export interface BlockSlashTarget {
  /** Document at capture time. */
  readonly doc: Node;
  /** Position before the whole paragraph. */
  readonly from: number;
  /** End of the whole paragraph. */
  readonly to: number;
  /** Committed trigger plus query. */
  readonly text: string;
}

/** Projected slash query without moving the active document's DOM focus. */
export interface BlockSlashState {
  /** Source and query at the accepted edit. */
  target: BlockSlashTarget;
  /** Editor input receiving keyboard navigation events. */
  owner: HTMLElement;
  /** Last accepted caret in client pixels. */
  anchor: { x: number; y: number };
}

/** The open trigger owns exactly one resource snapshot, shared across subsequent query edits. */
export type BlockSuggestionState = BlockSlashState | {
  /** Committed attachment query. */
  target: import("../../attachments/types").BlockAttachmentQuery;
  /** Files present when this trigger opened. */
  files: readonly import("../../rich-content/types").BlockResource[];
  /** Editor input retaining keyboard focus. */
  owner: HTMLElement;
  /** Client-space caret position. */
  anchor: BlockSlashState["anchor"];
};
