import type { DocumentEditorProps } from "@quirekit/core-react";
import type { BlockEditorInstance } from "@quirekit/block-editor/controls";

/** A mounted Block product borrows its document. The application owns the session's lifetime. */
export interface BlockEditorWorkspaceProps extends Pick<DocumentEditorProps,
  "title" | "onChange" | "onError" | "toolbarPlugins" | "theme" | "height" | "renderEnd" | "renderActions"> {
  /** Create once with createBlockEditor, and destroy after the last consumer detaches. */
  instance: BlockEditorInstance;
  /** Host-owned dialogs and extension portals that inherit the product theme and locale. */
  children?: import("react").ReactNode;
  /** Enable the document assistant, optionally providing a shared model host or connection. */
  assistant?: boolean | Pick<import("@quirekit/ai-chat-react").AiDocumentAssistantProps, "host" | "storage" | "settings" | "connection" | "documentKey" | "defaultHostUrl">;
  /** Optional formula authoring UI, loaded by the host without bundling a second document runtime. */
  renderMath?: ((props: {locale: string; latex: string; onApply: (doc: {latex: string}) => void; onCancel: () => void}) => import("react").ReactNode) | undefined;
  /** The host page shows the title and chooses the appearance and language. An object also adjusts the header. */
  embedded?: import("@quirekit/editor-ui-react").EditorEmbeddingOption | undefined;
  /** An edit in the header or a named backup changed the document name. */
  onTitleChange?: (title: string) => void;
}

/** File and header actions share one title, permission and notification target. */
export interface BlockHeaderProps {
  /** Parts left to the host page. */
  embedding: import("@quirekit/editor-ui-react").ResolvedEditorEmbedding;
  /** Canonical session. */
  instance: BlockEditorInstance;
  /** Current authored name. */
  title: string;
  /** Commit the editable title. */
  rename: (title: string) => void;
  /** Non-persistent task feedback. */
  feedback: (text: string) => void;
  /** Current permission. */
  editable: boolean;
}
