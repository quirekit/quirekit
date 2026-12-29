import type { ExportTemplateReference } from "@quirekit/export-template";
import type { MdEditorPanel, MdEditorPanelContext, MdFileHost, MdFileMode, MdGraphicAdapters } from "@quirekit/md-editor/controls";
import type { MdCommentsOptions } from "@quirekit/md-editor-comments/controls";
import type { EditorActivityProps, EditorVersionsProps } from "@quirekit/editor-ui-react";
import type { ActivityEvent, VersionRecord } from "@quirekit/edit-history";
import type { ReactEditorOptions } from "@quirekit/msfe-react";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { QuireMarkdownProps } from "@quirekit/incremark-react";

import type { MdEditorView, MdEditorExtensionOptions } from "@quirekit/md-editor";
import type { ReactNode, Ref } from "react";

export type { MdEditorView } from "@quirekit/md-editor";
/** Product preset for content. A supplied parser state retains its own grammar. */
export type MdProseProps = QuireMarkdownProps & {
  /** Product extension settings. An explicit Incremark preset selects its parser defaults instead. */
  readonly options?: MdEditorExtensionOptions & QuireMarkdownProps["options"];
};
/** Imperative commands available to a parent rendering its own document header or comments toggle. */
export interface MdEditorHandle {
  /** Mounted source editor. Undefined until its extensions are ready. */
  readonly editor: MsfeEditor | undefined;
  /** @param mode - Import or export task. @param id - Specific registered format when exporting. */
  openFile(mode: MdFileMode, id?: string): void;
  /** Open the full discussion list in the appropriate panel or drawer. */
  showComments(): void;
  /** @param visible - Whether to show anchored cards beside the document. */
  setCommentRailVisible(visible: boolean): void;
}

/** Markdown source is opened once per document identity. */
export interface MdEditorProps extends Omit<ReactEditorOptions, "parent" | "mode" | "theme" | "extensions">,
  Omit<MdEditorExtensionOptions, "view">, MdFileHost {
  /** Optional ref to this document's mounted editor and workspace commands. */
  ref?: Ref<MdEditorHandle>;
  /** Host-supplied export gallery, corresponding to the Vue export-templates slot. */
  renderExportTemplates?:(props:MdExportTemplatesProps)=>ReactNode;
  /** The gallery supplies its own dialog, focus management and dismissal. */ exportTemplateDialog?: boolean;
  /** File appearance, independent of Markdown edits. */ exportStyle?: ExportTemplateReference;
  /** Report an explicit template choice to the document host. */ onExportStyleChange?: (selection: ExportTemplateReference) => void;
  /** Empty-document hint. Use an empty string to suppress writing hints. */
  placeholder?:string;
  /** Abortable Markdown contact source shared with Vue, including comments and block insertions. */
  mentionSource?:import("@quirekit/md-editor").MdMentionSource;
  /** Host document lookup when the author enters two opening brackets. */
  documentLinks?:import("@quirekit/md-editor").MdDocumentLinks;
  /** Existing comment-style contact source when the host uses a string query. */ mentions?: import("@quirekit/ui-react").QuireCommentThreadProps["mentions"];
  /** Comment authorship, permissions and persistence outside Markdown. */ comments?: MdCommentsOptions | false;
  /** Native panels retained after the first opening. */ panels?: readonly MdReactPanel[];
  /** Handles an existing image before the source-backed editor opens. */ imageEdit?: import("@quirekit/md-editor/controls").MdImageEdit;
  /** Host controls shown with projection settings on desktop and mobile. */ settings?: ReactNode;
  /** Document work area by default, embedded when the parent supplies page chrome. */
  layout?: "document" | "embedded";
  /** Enable source block drag handles and their action menu. */
  blockControls?: boolean;
  /** Open insertion suggestions from a standalone slash on a wide, editable document. */
  slashMenu?: boolean;
  /** Show the outline alongside a full-page document. */
  outline?: boolean;
  /** Logical outline side, shared by pinned and collapsible document outlines. Defaults to start. */
  outlinePosition?: import("@quirekit/md-editor/controls").MdOutlinePosition;
  /** Use fixed controls by default, only a floating selection toolbar, or host-supplied controls. */
  toolbar?: import("@quirekit/md-editor/controls").MdEditorToolbar;
  /** Show floating actions beside a fixed desktop toolbar. Enabled by default. */
  selectionToolbar?: boolean;
  /** Commands receive the current selected Markdown and its source line range. */
  selectionActions?: readonly import("@quirekit/md-editor/controls").MdSelectionAction[];
  /** Set false when the host supplies its own view controls. */
  viewControls?: boolean;
  /** Install an optional source-backed YAML properties switch. */
  properties?: boolean;
  /** Host content above the prose, inside the document column. */
  header?: ReactNode;
  /** Host content below the prose, inside the document column. */
  footer?: ReactNode;
  /** Access-control switch remains controlled when readOnly is supplied. */
  onReadOnlyChange?: (readOnly: boolean) => void;
  /** Extra insertion commands mounted in both desktop and touch menus. */
  insertions?: readonly import("@quirekit/md-editor/controls").MdHostInsertion[];
  /** Host tools added to the Markdown command bar. */
  toolbarPlugins?: readonly import("@quirekit/editor-ui-react").EditorToolbarPlugin<MsfeEditor>[];
  /** Active projection. */ view?: MdEditorView;
  /** Preferred language. */ locale?: string;
  /** Request a presentation change without reopening the file. */ onViewChange?: (view: MdEditorView) => void;
  /** Original command, history and document API. */ onReady?: (editor: MsfeEditor) => void;
}

/** Selection in the current Markdown source. */
export type MdActivityRange = { from: number; to: number };
/** Markdown navigation resolves every anchor against the live source. */
export interface MdActivityTimelineProps extends Omit<EditorActivityProps, "renderActions" | "hint" | "labels" | "notice" | "onLocate"> {
  /** Source projection supplied by the editor. */ locate?: (event: ActivityEvent) =>
    { status: "exact" | "approximate"; range: MdActivityRange } | { status: "deleted" | "unavailable" };
  /** Select and scroll to the source range. */ reveal?: (range: MdActivityRange) => void;
}

/** Version history configured by the host. */
export interface MdVersionListProps extends Omit<EditorVersionsProps, "save" | "restore"> {
  /** Source at the time a version is opened. Omit only in a standalone viewer without a comparison target. */ source?: () => string;
  /** Read-only browsing if no controller is installed. */ controller: () => {
    save: (name?: string) => Promise<VersionRecord>;
    restore: (id: string) => Promise<{ok: boolean}>;
  } | null;
}

export type { MdPropertyDraft } from "@quirekit/md-editor/controls";

/** Exactly one draft retains a mapped source range at any time. */
export type MdTask = { kind: "shortcuts" }
  | { kind: "edit"; draft: import("@quirekit/md-editor/controls").MdDialogIntent };

/** React adapter for the shared panel contract. */
export interface MdReactPanel extends Omit<MdEditorPanel, "mount"> {
  /** Native content owned by the host. */ render: (context: MdEditorPanelContext) => ReactNode;
}

/** Each dialog receives the source-bound request of its own underlying graph editor. */
export type MdGraphicTask = { [K in Exclude<keyof MdGraphicAdapters, "render">]:
  { kind: K; request: Parameters<MdGraphicAdapters[K]>[0] } }[Exclude<keyof MdGraphicAdapters, "render">];

/** Toolbar and keyboard commands served by the mounted comment controller. */
export interface MdCommentCommands {
  /** Create a mapped selection draft. */ comment: () => boolean;
  /** Show every discussion. */ comments: () => void;
  /** Write a discussion on the document. */ documentComment: () => void;
  /** Navigate unresolved discussions. */ commentStep: (direction: -1 | 1) => void;
}

/** Controls on the mounted comments extension, including the host's visibility preference. */
export type MdCommentsHandle = MdCommentCommands & Pick<MdEditorHandle, "setCommentRailVisible">;

/** A host gallery operates on a captured template revision, independently of the Markdown source. */
export interface MdExportTemplatesProps {
  /** Storage authorized by the host. */ provider:NonNullable<MdFileHost["templates"]>;
  /** Revision to mark in the gallery. */ selected:ExportTemplateReference;
  /** Current interface language. */ locale:import("@quirekit/md-editor/controls").MdEditorLocale;
  /** @param item - Apply this revision to the open conversion and later exports. */
  choose(item:ExportTemplateReference):void;
  /** Dismiss without changing the selected revision. */ close():void;
}
