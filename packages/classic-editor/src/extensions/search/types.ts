import type { SearchRange } from "@quirekit/extension-search";
import type { ClassicEditorRenderContext } from "@classic/types";
import type { EditorUISearchDraft, EditorUISearchMode } from "@quirekit/editor-ui/controls";

/** Find-only or find-and-replace panel mode. */
export type ClassicSearchMode = EditorUISearchMode;

/** Panel-visible state retained across panel remounts. */
export interface ClassicSearchSessionState extends EditorUISearchDraft {
  /** Whether the floating panel is shown. */
  open: boolean;
  /** Range captured at open and mapped through edits. */
  scopeRange: SearchRange | null;
}

/** Live product facts the floating panel host follows across shell updates. */
export interface ClassicSearchHostState {
  /** Latest mounted product context. */
  context: ClassicEditorRenderContext;
}
