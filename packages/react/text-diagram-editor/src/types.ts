import type { QuireKitTheme } from "@quirekit/ui-react";
import type { DiagramWorkspaceOptions } from "@quirekit/text-diagram-editor/controls";

/** Embedded diagram source with conditional host commit. */
export interface TextDiagramEditorProps extends Omit<DiagramWorkspaceOptions, "ownerDocument"> {
  /** Measurement and resource owner. */ ownerDocument?: Document;
  /** Host accepted source and preview. */ onSaved?: () => void;
  /** Source, grammar or title changed. Preview refreshes do not count as edits. */ onChange?: () => void;
  /** The host handles cancellation and releases its target. Without a host listener, the editor calls request.release(). */ onCancel?: () => void;
}

/** Text diagram task opened from a document. */
export interface TextDiagramDialogProps extends Omit<TextDiagramEditorProps,"onSaved" | "onCancel"> {
  /** Host theme for the portalled controls, inherited when omitted. */ theme?: QuireKitTheme;
  /** Dismissal follows release or acceptance. */
  onClose: () => void;
}
