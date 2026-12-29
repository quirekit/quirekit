import type { Editor, DocumentEditorProps } from "@quirekit/core-react";
import type { BlockFormattingState, BlockFontTarget, BlockLinkTarget } from "@quirekit/block-editor/controls";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui-react";

/** One host bound to the common command catalog. */
export interface BlockToolbarProps {
  /** Session owned by the host. */
  editor: Editor;
  /** Public plugin and read-only options. */
  options: DocumentEditorProps;
  /** The product already owns its padding and compact measurement. */
  workspace?: boolean;
  /** Use the shared compact rows for a completed text selection. */
  selection?: boolean;
  /** Space measured by the product host. */
  compact?: boolean;
  /** The product frame owns the search panel and its shortcuts. */
  onSearch?: () => void;
  /** Shared font choice and tasks for primary and selection toolbars. */
  tools?: BlockToolbarTools;
  /** Non-persistent command feedback. */
  feedback?: (message: string) => void;
}

/** One custom renderer bound to the active selection. */
export interface BlockControlProps {
  /** Live command target. */
  editor: Editor;
  /** Display-only selection projection. */
  state: BlockFormattingState;
  /** Shared toolbar popup lifecycle. */
  scope: QuireKitToolbarRendererScope;
}

/** A panel owns a snapshot until it closes. */
export interface BlockDialogProps {
  /** Command target. */
  editor: Editor;
  /** Dismissal does not imply applying. */
  close: () => void;
}

/** Primary and quick controls share one selection task at a time. */
export type BlockToolTask = { type: "fonts"; state: BlockFormattingState }
  | { type: "link"; target: BlockLinkTarget; editing: boolean };

/** A task owner lives outside the toolbar so that a disappearing toolbar cannot close a form. */
export interface BlockToolbarTools {
  /** Script family currently edited by both strips. */
  target: BlockFontTarget;
  /** Switches the current script family. */
  setTarget: (target: BlockFontTarget) => void;
  /** Open link or font task. */
  task: BlockToolTask | null;
  /** Publish the selected task. */
  setTask: (task: BlockToolTask | null) => void;
  /** Open the selected occurrence or a new link. */
  openLink: (editing: boolean) => void;
  /** Dismiss and optionally restore focus. */
  close: (focus?: boolean) => void;
}

/** Document-local surfaces for retained toolbars and form tasks. */
export interface BlockToolFrame {
  /** Live editing subtree, excluding toolbars. */
  root: HTMLElement;
  /** Scroll and clipping owner. */
  viewport: HTMLElement;
  /** Positioned owner inside the document. */
  documentHost: HTMLElement;
}

/** Inputs shared between the toolbar, the empty block trigger and adjacent menus. */
export interface BlockInsertListProps {
  /** Current command owner. */
  editor: Editor;
  /** Captured position. Omitted for selection-based insertion. */
  destination?: ReturnType<typeof import("@quirekit/block-editor/controls").blockInsertionSlot>;
  /** Search text, if supplied by the hosting menu. */
  query?: string;
  /** Close the originating menu before returning focus. */
  onClose: () => void;
}
