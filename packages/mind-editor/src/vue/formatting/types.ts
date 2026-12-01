import type { MindMapAppearance, MindMapEditor, MindMapEditorState } from "@quirekit/mind-map-simple";

/** On-demand selected-topic formatting consumer. */
export interface MindEditorFormattingProps {
  /** Active editor lifetime. */ readonly editor: MindMapEditor;
  /** Accepted document invalidation counter. */ readonly version: number;
  /** Small selection and permission state. */ readonly state: MindMapEditorState;
}

/** Host services for the quick style picker rendered inside the selection toolbar. */
export interface MindEditorQuickStyleContext {
  /** Active editor lifetime. */ readonly editor: MindMapEditor;
  /** Selection state; another selection closes the picker. */ readonly state: MindMapEditorState;
  /** Accepted document invalidation counter; refreshes the pressed states. */ readonly version: number;
  /** Current theme colors the presets derive from. */ readonly appearance: MindMapAppearance;
  /** @param reason - Command failure shown by the host. */ report(reason: unknown): void;
}
