import type { Editor, QuireEditorOptions, QuireAnyExtension } from "@quirekit/core";
import type { EditorSurfaceProps } from "@quirekit/editor-ui-react";
import type { ReactNode } from "react";

/** A source object represents a single edit session. */
export interface DocumentEditorProps extends Omit<EditorSurfaceProps<QuireEditorOptions["content"], Editor>, "document"> {
  /** Initial content. Keep its identity stable until intentionally replacing a document. */
  content?: QuireEditorOptions["content"];
  /** Additional semantic extension definitions. */
  extensions?: readonly QuireAnyExtension[];
  /** Set to false for a host-provided complete schema. */
  starterKit?: boolean;
  /** Optional per-instance converter. The host owns licensing and loading. */
  docx?: QuireEditorOptions["docx"];
  /** Invalidate the host on content changes without serializing the document. */
  onChange?: (editor: Editor) => void;
  /** Navigation outside the document scroller. */ renderStart?: (editor: Editor) => ReactNode;
  /** Inspector outside the document scroller. */ renderEnd?: (editor: Editor) => ReactNode;
  /** Optional command region, running inside the same provider tree. */
  renderActions?: (editor: Editor) => ReactNode;
}

/** Framework-independent view adapter installed at mount time. */
export interface DocumentViewProps extends DocumentEditorProps {
  /** Product-owned controls use the live instance without creating another editor. */
  renderHeader?: (editor: Editor) => ReactNode;
  /** Replace the default inner scrollport when the workspace owns scrolling and the document needs a layout grid. */
  contentClassName?: string;
  /** Centered controls aligned with the paper. */ renderViewportHeader?: (editor: Editor) => ReactNode;
  /** Optional persistent status area outside the scrolling document. */
  renderFooter?: (editor: Editor) => ReactNode;
  /** The mode must match the installed extension. */ mode: "html" | "canvas" | "svg";
  /** A new extension per mount. */ views: readonly ((container: HTMLElement) => QuireAnyExtension)[];
}
