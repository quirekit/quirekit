import type { describeEditorUIBlockRefusal } from "./refusal";
import type { QuireBlockTone } from "@quirekit/ui/shared";

/** Visible identity of the hovered block. */
export interface EditorUIBlockPresentation {
  /** Short text mark such as H1. */ readonly badge?: string | undefined;
  /** Registered icon used when no badge is given. */ readonly icon?: string | undefined;
  /** Color family of the mark. */ readonly tone?: QuireBlockTone | undefined;
  /** Whether the block is an empty paragraph, which also shows the insert button. */ readonly empty: boolean;
}

/** Inputs of the block rail beside a hovered block. */
export interface EditorUIBlockRailProps {
  /** Hovered block identity. */
  readonly presentation: EditorUIBlockPresentation;
  /** Host-positioned rail placement, anchored by its right edge. */
  readonly placement: Readonly<Record<string, string>>;
  /** Which host menu is open; tooltips stay closed while one is. */
  readonly menu: "block" | "insert" | null;
  /** Whether labels are English. */
  readonly english?: boolean;
  /** Problem with the hovered block, shown as a warning mark whose tooltip explains it. */
  readonly warning?: string | undefined;
  /** Whether an empty paragraph also shows the insert button beside the handle; defaults to true. */
  readonly insertButton?: boolean;
}

/** Floating summary and drop line of a block drag. */
export interface EditorUIBlockDragPreviewState {
  /** Pointer-following summary x in client pixels. */ readonly x: number;
  /** Pointer-following summary y in client pixels. */ readonly y: number;
  /** First-line text of the dragged blocks. */ readonly text: string;
  /** Number of dragged blocks. */ readonly count: number;
  /** Drop indicator, when a target is resolved. */ readonly line?: { readonly x: number; readonly y: number; readonly width: number } | null | undefined;
  /** Why the blocks cannot go where the pointer is. */ readonly refusal?: Parameters<typeof describeEditorUIBlockRefusal>[0] | null | undefined;
}

/** Availability of the block menu's move and clipboard actions. */
export interface EditorUIBlockActionsProps {
  /** Whether moving up is admitted. */ readonly canMoveUp: boolean;
  /** Whether moving down is admitted. */ readonly canMoveDown: boolean;
  /** Whether copying is admitted. */ readonly canCopy?: boolean;
  /** Whether cutting is admitted. */ readonly canCut: boolean;
  /** Whether deleting is admitted. */ readonly canDelete: boolean;
  /** Whether labels are English. */ readonly english?: boolean;
}

/** One quick insertion or block-type entry. */
export interface EditorUIBlockEntry {
  /** Stable value. */ readonly value: string;
  /** Visible label and tooltip. */ readonly label: string;
  /** Registered icon. */ readonly icon?: string | undefined;
  /** Whether unavailable. */ readonly disabled?: boolean | undefined;
}
