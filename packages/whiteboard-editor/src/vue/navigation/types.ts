import type { QuireKitMenuEntry } from "@quirekit/ui";
import type { WhiteboardDraftState } from "../../draft/types";

/** File, board and draft menu inputs. */
export interface BoardMenuProps {
  /** File and host actions available at this width. */ readonly files: readonly QuireKitMenuEntry[];
  /** Utilities moved out of the canvas. */ readonly utilities: QuireKitMenuEntry[];
  /** Storage state for this one captured document. */ readonly state?: WhiteboardDraftState | undefined;
  /** Host permission or active storage/import operation. */ readonly disabled: boolean;
  /** Current explicit action error. */ readonly error: unknown;
}
