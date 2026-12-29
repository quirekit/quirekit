import type { MindMapDocument } from "@quirekit/mind-map";
import type { MindMapEditor, MindMapEditorState, MindMapTopicKindOption } from "@quirekit/mind-map-simple";
import type { EditorGraphProps, EditorGraphWorkspaceScope } from "@quirekit/editor-ui-react";
import type { MindEditorDetailRequest, MindEditorImportReport, MindEditorTopicAction, MindEditorTranslate } from "@quirekit/mind-editor/controls";

/** Mind map with optional domain tags and topic actions. */
export interface MindEditorProps extends EditorGraphProps<MindMapDocument, MindEditorHandle> {
  /** Recovery is disabled until the host supplies a stable identity. */
  recovery?: import("@quirekit/mind-editor/controls").MindEditorRecoveryOptions | undefined;
  /** Only emits while local storage admission changes. */
  onRecoveryPending?: (pending: boolean) => void;
  /** Host-defined topic kinds available while editing. */ topicKinds?: readonly MindMapTopicKindOption[];
  /** Allow entering kinds outside the host and existing map kinds. */ allowCustomKinds?: boolean;
  /** Optional labels presented as single-click choices. */ labelSuggestions?: readonly string[];
  /** Additional context actions for a single topic. */ topicActions?: readonly MindEditorTopicAction[];
  /** Extra actions placed alongside the document identity. */ actions?: React.ReactNode;
}
/** Session boundary shared by the imperative ref and the embedded graph task. */
export interface MindEditorHandle extends MindMapEditor {
  /** @returns Completion of the explicit cancel/save cleanup. */
  finishRecovery(): Promise<boolean>;
  /** Pending topic fields bound to this workspace. */
  readonly drafts: import("@quirekit/mind-editor/controls").MindEditorDrafts;
}

/** Live controls used only after the native surface is mounted. */
export interface MindControls extends EditorGraphWorkspaceScope<MindMapEditorState, MindEditorHandle> {
  /** Connected editor. */ engine: MindEditorHandle;
  /** Latest command availability. */ state: MindMapEditorState;
  /** Instance-local language. */ t: MindEditorTranslate;
  /** Report a failed action and retain its focus target when available. */ report: (reason: unknown, target?: HTMLElement | null) => void;
  /** Close the current panel and restore keyboard input. */ close: () => void;
}

/** The sidebar uses one content owner at a time. */
export interface MindPanelProps extends MindControls {
  /** Optional domain choices and extension behavior. */ options: MindEditorProps;
  /** Active toolbar intent. */ panel: string;
  /** Fresh focus target allowing repeated requests without resetting other fields. */ request: MindEditorDetailRequest | undefined;
  /** Release the file task before reporting a completed conversion. */ finishFile: (report?: MindEditorImportReport) => void;
  /** Selected source awaiting import, absent for the template gallery. */ file: File | undefined;
}

/** Document chrome and secondary panel navigation. */
export interface MindWorkspaceProps extends EditorGraphWorkspaceScope<MindMapEditorState, MindEditorHandle> {
  /** Retain only the completed report after releasing its file. */ conversion: MindEditorImportReport | null;
  /** Dismiss conversion differences. */ dismissConversion: () => void;
  /** Host presentation and contributions. */ options: MindEditorProps;
  /** File picker bound to the synchronous import intent. */ input: React.RefObject<HTMLInputElement | null>;
  /** Selection overlay only. Pan changes do not rebuild the full workspace. */ selectionFrame: React.RefObject<((state:MindMapEditorState) => void) | null>;
  /** Grid whose offset follows viewport events. */ canvas: React.RefObject<HTMLDivElement | null>;
  /** Current sidebar intent. */ panel: string;
  /** One-shot focus target for the active topic. */ request: MindEditorDetailRequest | undefined;
  /** Optional imported workbook. */ file: File | undefined;
  /** Outline visibility. */ outline: boolean;
  /** Latest request to open the find bar. */ find: { readonly ticket: number; readonly mode: "find" | "replace" };
  /** @param target - Topic panel to show, such as a note holding a match. */ showPanel: (target: import("@quirekit/mind-editor/controls").MindPanelTarget) => void;
  /** Overview visibility. */ overview: boolean;
  /** Non-blocking file feedback. */ notice: string;
  /** Show or hide the outline. */ toggleOutline: (open: boolean) => void;
  /** Release the file task before reporting a completed conversion. */ finishFile: (report?: MindEditorImportReport) => void;
  /** Open the selected file in an independent session. */ openFile: (file: File) => void;
  /** Close the active sidebar. */ close: () => void;
}

/** A host-owned mind map draft and optional preview storage. */
export interface MindMapDialogProps {
  /** Owning editor with an opt-in persistent document identity. */
  owner?: object;
  /** Explicit storage scope for hosts without a parent document. */
  recovery?: import("@quirekit/mind-editor/controls").MindEditorRecoveryOptions;
  /** Exact source revision and conditional commit authority. */
  request: import("@quirekit/editor-ui-react").EditorGraphRequest<import("@quirekit/mind-map").MindMapEmbed>;
  /** Move preview bytes to host storage when supplied. */
  uploadPreview?: import("@quirekit/mind-editor/controls").MindMapPreviewUpload;
  /** Dismissal follows release or acceptance. */
  onClose: () => void;
}
