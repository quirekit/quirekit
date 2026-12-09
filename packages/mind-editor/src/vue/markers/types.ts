import type { MindMapEditor, MindMapEditorState } from "@quirekit/mind-map-simple";

/** Current marker of each group, keyed by its topic content field. */
export interface MindEditorMarkerValues {
  /** Colour tag. */ readonly tag?: string;
  /** Priority. */ readonly marker?: string;
  /** Task progress. */ readonly task?: string;
  /** Flag. */ readonly flag?: string;
  /** Star. */ readonly star?: string;
  /** Person. */ readonly person?: string;
  /** Symbol. */ readonly symbol?: string;
}

/** Grouped XMind marker choices for the selected topics. */
export interface MindEditorMarkerPickerProps {
  /** Current marker of each group. */ readonly values: MindEditorMarkerValues;
  /** Whether choices are unavailable. */ readonly disabled: boolean;
  /** Whether choices are shown without changing them. */ readonly readOnly: boolean;
}

/** Side panel choosing markers for the selected topics. */
export interface MindEditorMarkersPanelProps {
  /** Owned editor lifetime. */ readonly editor: MindMapEditor;
  /** Accepted source version. */ readonly version: number;
  /** Small selection and permission state. */ readonly state: MindMapEditorState;
}
