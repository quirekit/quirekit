import type { ShallowRef } from "vue";
import type { WhiteboardEditor } from "../../board/types";

/** Minimal reactive dependencies of the recovery UI. */
export interface DraftWorkspaceOptions {
  /** Current isolated drawing runtime. */ readonly runtime: ShallowRef<WhiteboardEditor | undefined>;
  /** @returns Current host permission, independent of the recovery overlay. */ readonly readOnly: () => boolean;
  /** Signals restored source as an unsaved change, never a document commit. */ readonly changed: () => void;
}
