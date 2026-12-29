import type { MindMapEditor, MindMapEditorState } from "@quirekit/mind-map-simple";

import type { MindEditorMarkerValues } from "../../ui/formatting/types";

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
