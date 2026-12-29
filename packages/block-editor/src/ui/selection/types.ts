import type { EditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/controls";
import type { NoteTarget } from "../../notes/types";
import type { BlockRuleTarget } from "../../rule/types";

/** Exactly one contextual source can own the toolbar. */
export type BlockSelectionTarget = NoteTarget | BlockRuleTarget;
/** Mounted editor overlay point in CSS client pixels. */
export type BlockSelectionAnchor = EditorUIAnchoredOverlayAnchor;
/** Projection retained for the active document. */
export interface BlockSelectionTools {
  /** Re-read the active block after reflow. @returns Its current client geometry. */
  measure(): BlockSelectionAnchor | null;
  /** Retain the immutable target before focus moves to a menu. */
  opened(): void;
  /** @param value - A shared toolbar command. */
  execute(value: string): void;
  /** Release mounted editor and geometry observers. */
  destroy(): void;
}
