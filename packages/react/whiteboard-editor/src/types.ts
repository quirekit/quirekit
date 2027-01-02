import type { WhiteboardDocument, WhiteboardEditRequest } from "@quirekit/whiteboard";
import type { WhiteboardEditor as Engine } from "@quirekit/whiteboard-editor/controls";
import type { EditorSurfaceProps } from "@quirekit/editor-ui-react";

import type { WhiteboardDraftOptions, WhiteboardPreviewUpload } from "@quirekit/whiteboard-editor/controls";

/** Native engine with an explicit, host-owned draft boundary. */
export interface WhiteboardEditorHandle extends Engine {
  /** @param accepted - New baseline when continuing to edit after saving. @returns Whether the observed draft was cleared after host acceptance or explicit discard. */
  clearDraft(accepted?: WhiteboardDocument): Promise<boolean>;
}
/** Native whiteboard session. */
export interface WhiteboardEditorProps extends EditorSurfaceProps<WhiteboardDocument, WhiteboardEditorHandle> {
  /** Optional account-scoped local file manager. */ readonly library?: import("@quirekit/whiteboard-editor/controls").WhiteboardFilesOptions | undefined;
  /** Restrict the workspace to an externally managed page. */ readonly bookPage?: import("@quirekit/whiteboard-editor/controls").WhiteboardEditorOptions["bookPage"];
  /** Enable the page-scoped assistant and its model settings. */ readonly ai?:boolean | undefined;
  /** Mount-time tool and command set. */ readonly extensions?: import("@quirekit/whiteboard-editor/controls").WhiteboardEditorOptions["extensions"];
  /** Optional host file access. Omission keeps all file references inert. */ readonly fileSource?: import("@quirekit/whiteboard-editor/controls").WhiteboardFileSource | null | undefined;
  /** Lines between file cards, stored by the host. Null or omission hides them. */ readonly fileRelations?: readonly import("@quirekit/whiteboard-editor/controls").WhiteboardFileRelation[] | null | undefined;
  /** Optional exact HTTPS origins for interactive web cards. An empty list keeps every card static. */
  readonly embedOrigins?: readonly string[] | undefined;
  /** Optional host transport. Content is shared only after explicit connection. */
  readonly transport?: import("@quirekit/whiteboard-editor/controls").WhiteboardTransport | undefined;
  /** Host controls next to the board identity, also available in embedded mode. */
  actions?: import("react").ReactNode;
  /** Optional host-owned save status beside the file commands. */
  status?: import("react").ReactNode;
  /** Recovery stays disabled until the host provides a stable identity. */ drafts?: WhiteboardDraftOptions | undefined;
  /** @param pending - A pending decision temporarily blocks host save. */ onDraftPending?: (pending:boolean) => void;
  /** Compact file menu for document embeds. */ embedded?: boolean;
  /** Whether the bar under the board shows drawing tips. Defaults to true; zoom and view commands stay either way. */ hints?: boolean | undefined;
  /** Invalidates a saved snapshot without serializing each stroke. */ onChange?: () => void;
}
/** One embedding transaction. */
export interface WhiteboardDialogProps extends Pick<WhiteboardEditorProps, "theme" | "locale" | "drafts" | "embedOrigins" | "fileSource" | "extensions"> {
  /** Embedded host with an opt-in persistent document identity. */ owner?: object;
  /** Optional preview storage, falling back to the inline PNG. */ uploadPreview?: WhiteboardPreviewUpload | undefined;
  /** Host owns the document target until close. */ request: WhiteboardEditRequest;
  /** Remove the dialog after save or cancel. */ onClose: () => void;
}
/** Title-only task. The embedding host owns target release after onClose or unmount. */
export type WhiteboardRenameProps = Pick<WhiteboardDialogProps,"request" | "onClose" | "locale" | "theme">;
