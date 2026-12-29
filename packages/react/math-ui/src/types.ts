import type { MathDocument, MathEditor } from "@quirekit/math";

/** A formula already accepted by the host. */
export interface MathPreviewProps {
  /** Last admitted syntax tree. */ document: MathDocument;
  /** Label for assistive technologies. */ label?: string;
  /** Language override. */ locale?: string;
}

/** A React projection borrowing a headless editor. */
export interface MathInteractiveViewProps {
  /** The caller retains ownership of this instance and its renderer. */ editor: MathEditor;
  /** Language override. */ locale?: string;
  /** Give native focus to the structural caret after mounting. */ autofocus?: boolean;
  /** Explicit popup ownership, e.g. a host dialog. */ popupTarget?: HTMLElement;
  /** Leave without applying. */ onCancel?: () => void;
  /** Host accepted the committed tree. */ onCommitted?: () => void;
  /** The host can guard against accidentally discarding edits. */ onDirtyChange?: (dirty: boolean) => void;
}

/** Either a read-only, already accepted formula or a borrowed live editor. */
export type MathEditorViewProps = MathPreviewProps | MathInteractiveViewProps;

/** Formula authoring with draft history independent of the document. */
export interface MathAuthoringPanelProps extends Omit<MathInteractiveViewProps, "editor"> {
  /** Initial source and subsequent host updates. */ latex: string;
  /** Called only for valid drafts. Return false to reject the transaction. */ onApply: (document: MathDocument) => unknown;
}
