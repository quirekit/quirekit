import type { ReactNode } from "react";
import type { FlowchartDocument, FlowchartPlaybackState, FlowchartPlaybackTrace } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import type { FlowLibraryStore } from "@quirekit/flow-editor/controls";
import type { EditorGraphProps } from "@quirekit/editor-ui-react";

/** Native workspace and optional host integrations. */
export interface FlowEditorProps extends EditorGraphProps<FlowchartDocument, FlowchartEditor> {
  /** Explicit preset. Opening does not auto-advance. */
  readonly playback?: FlowchartPlaybackTrace;
  /** Presentation owns a transient read-only graph. */
  readonly mode?: "edit" | "presentation";
  /** Override the same-origin library adapter. */
  readonly libraryStore?: FlowLibraryStore;
  /** @param state - Semantic player transitions only. */
  readonly onPlayback?: (state: FlowchartPlaybackState) => void;
  /** @param compact - Current layout mode. @returns Host header actions. */
  readonly renderActions?: (compact: boolean) => ReactNode;
}

export type FlowEditorHandle = FlowchartEditor;

/** A host-owned flowchart task and optional storage. */
export interface FlowchartDialogProps {
  /** Mapped host target and conditional commit. */
  request: import("@quirekit/editor-ui-react").EditorGraphRequest<import("@quirekit/flowchart").FlowchartEmbed>;
  /** Store the preview separately when supplied. */
  uploadPreview?: import("@quirekit/flow-editor/controls").FlowchartPreviewUpload;
  /** Use the same palette library as the standalone editor. */
  libraryStore?: FlowLibraryStore;
  /** Dismissal follows release or acceptance. */
  onClose: () => void;
}
