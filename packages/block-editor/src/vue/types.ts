import type { QuireKitTheme } from "@quirekit/ui";
import type { BlockEditorLocale } from "../localization/types";
import type { BlockEditorInstance } from "../runtime";
import type { Editor } from "@quirekit/core";
import type { BlockFormattingState } from "../ui/state/types";

/** Properties of the reusable Block Editor product surface. */
export interface BlockEditorProps {
  /** Stable document session; the creator retains final destruction ownership. */
  readonly instance: BlockEditorInstance;
  /** Host-owned title, independent of the rich-text document. */
  readonly title: string;
}

/** Toolbar inputs share one precomputed selection projection. */
export interface BlockToolbarProps {
  /** Canonical command target. */
  readonly editor: Editor;
  /** Shared format summary. */
  readonly format: BlockFormattingState;
  /** Current editing policy. */
  readonly editable: boolean;
  /** Undo availability. */
  readonly undo: boolean;
  /** Redo availability. */
  readonly redo: boolean;
}

/** Host assistant receiving the current editor and workspace preferences. */
export interface BlockAssistantContext {
  /** Canonical target of the assistant. */ readonly editor: Editor;
  /** Current light or dark workspace theme. */ readonly theme: QuireKitTheme;
  /** Current interface language. */ readonly locale: BlockEditorLocale;
  /** Close the assistant without destroying the conversation. */ readonly close: () => void;
}

/** Extension-owned contextual controls mounted within the document workspace. */
export interface BlockEditorSlots {
  /** @param context Mounted document and panel controls. @returns Optional document assistant. */
  readonly assistant?: (context: BlockAssistantContext) => unknown;
  /** @returns Host-owned document actions within the shared themed header. */
  readonly "header-actions"?: () => unknown;
  /** @param context - Current canonical editor and edit policy. @returns Host-owned toolbar content. */
  readonly tools?: (context: BlockEditorToolsContext) => unknown;
}

/** Context supplied to extension-owned tool surfaces. */
export interface BlockEditorToolsContext {
  /** Canonical command and selection owner. */
  readonly editor: Editor;
  /** Current product edit policy. */
  readonly editable: boolean;
  /** Scroll and clipping owner for document-anchored controls. */
  readonly viewport: HTMLElement;
}
