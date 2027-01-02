import type { EditorToolbarPlugin } from "@quirekit/editor-ui/workspace";
import type { WhiteboardPreviewSession, WhiteboardPreviewUpload } from "../types";
import type { QuireKitTheme } from "@quirekit/ui";
import type { WhiteboardDocument, WhiteboardEditRequest } from "@quirekit/whiteboard";
import type { WhiteboardEditor } from "../board/types";
import type { WhiteboardDraftOptions } from "../draft/types";
/** Reusable workspace inputs. */
export interface WhiteboardEditorProps {
  /** Optional account-scoped local file manager. */ readonly library?: import("../books/types").WhiteboardFilesOptions | undefined;
  /** Restrict the workspace to an externally managed page. */ readonly bookPage?: import("../board/types").WhiteboardEditorOptions["bookPage"];
  /** Enable the page-scoped assistant and its model settings. */ readonly ai?:boolean | undefined;
  /** Mount-time tool and command set. */ readonly extensions?: readonly import("@quirekit/whiteboard-core").AnyExtension[] | undefined;
  /** Optional host file access. Omission keeps all file references inert. */ readonly fileSource?: import("../board/files/types").WhiteboardFileSource | null | undefined;
  /** Lines between file cards, stored by the host. Null or omission hides them. */ readonly fileRelations?: readonly import("../board/files/types").WhiteboardFileRelation[] | null | undefined;
  /** Optional exact HTTPS origins for interactive web cards. An empty list keeps every card static. */
  readonly embedOrigins?: readonly string[] | undefined;
  /** Optional host transport. Content is shared only after explicit connection. */
  readonly transport?: import("../board/collaboration/types").WhiteboardTransport | undefined;
  /** Host commands shared with the native React workspace, including read-only permission. */
  readonly toolbarPlugins?: readonly EditorToolbarPlugin<WhiteboardEditor>[] | undefined;
  /** New reference explicitly opens a new document. */ readonly document: WhiteboardDocument;
  /** Stable host document identity captured for this workspace; omission disables local recovery. */ readonly drafts?: WhiteboardDraftOptions | undefined;
  /** Whether to show title, files and action slots. */
  readonly header?: boolean | undefined;
  /** Whether the bar under the board shows drawing tips. Defaults to true; zoom and view commands stay either way. */ readonly hints?: boolean | undefined;
  /** Optional display title, leaving the source and export name intact. */
  readonly title?: string | undefined;
  /** Unified controls and scene chrome. */ readonly theme?: QuireKitTheme | undefined;
  /** Current permission. */ readonly readOnly?: boolean | undefined;
  /** Dialog owns the title when embedded. */ readonly embedded?: boolean | undefined;
}
/** Workspace public ref. */
export interface WhiteboardEditorHandle extends WhiteboardPreviewSession, Pick<WhiteboardEditor, "snapshotPage" | "snapshotSelection"> {
  /** Returns input to the canvas. */ focus(): void;
}
/** Component lifecycle notifications. */
export interface WhiteboardEditorEmits {
  /** Runtime ready after lazy loading. */ ready: [editor: WhiteboardEditor];
  /** Source invalidation, without whole-document serialization. */ change: [];
  /** A recovery decision temporarily blocks save and drawing. */ draftPending: [pending: boolean];
  /** Action or mount failure. */ error: [error: unknown];
}
/** Host content integrated into the shared workspace header. */
export interface WhiteboardEditorSlots {
  /** @returns Host-owned save status in the standalone header. */ status?(): unknown;
  /** @returns Host actions such as theme selection and saving. */ actions?(): unknown;
}
/** Shared modal props. */
export interface WhiteboardDialogProps {
  /** Mount-time tool and command set. */ readonly extensions?: readonly import("@quirekit/whiteboard-core").AnyExtension[] | undefined;
  /** Optional host file access. Omission keeps all file references inert. */ readonly fileSource?: import("../board/files/types").WhiteboardFileSource | null | undefined;
  /** Optional exact HTTPS origins for interactive web cards. An empty list keeps every card static. */
  readonly embedOrigins?: readonly string[] | undefined;
  /** Host owns atomic acceptance. */ readonly request: WhiteboardEditRequest;
  /** Captured stable document identity enabling local recovery. */ readonly drafts?: WhiteboardDraftOptions | undefined;
  /** Theme inherited from the editor opening the task. */ readonly theme?: QuireKitTheme | undefined;
  /** Stores the preview PNG and saves its address; omitted keeps it inline. */ readonly uploadPreview?: WhiteboardPreviewUpload | undefined;
}
