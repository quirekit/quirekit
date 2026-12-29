import type { MindEditorImportReport, MindEditorTranslate, MindPreviewSource } from "@quirekit/mind-editor/controls";
import type { ReactNode } from "react";
import type { MindPanelProps } from "../types";

/** Template gallery sharing the panel's document renderer and focus targets. */
export interface MindGalleryProps extends Pick<MindPanelProps,"t"|"locale"|"theme"> {
  /** Serial renderer shared by the visible cards and preview. */
  renderer: MindPreviewSource["renderer"];
  /** Replacement is temporarily unavailable. */
  disabled: boolean;
  /** Selected template identity, separate from the filter. */
  selected: string | null;
  /** Choose a template without replacing the document. */
  select: (id: string | null) => void;
  /** Replace the map in a single undoable operation. */
  apply: (document: MindPreviewSource["document"]) => void;
  /** Prevent leaving a running operation. */
  applying: boolean;
}

/** Message or conversion warning owned by the workspace. */
export interface MindFeedbackProps {
  /** Instance translator. */ t: MindEditorTranslate;
  /** A localized explanation. */ message: string;
  /** Accessible task title. */ title: string;
  /** Optional conversion details. */ children?: ReactNode;
  /** Optional alternative for a completed conversion. */ dismissLabel?: string;
  /** Return focus only to the still-mounted editor or file surface. */ finalFocusEl: () => HTMLElement | null;
  /** End this message without changing the document. */ close: () => void;
}

/** One conversion result, independent from the file panel's lifetime. */
export interface MindReportProps extends Pick<MindFeedbackProps,"t"|"close"|"finalFocusEl"> {
  /** Original file is released after replacing its canvas. */
  report: MindEditorImportReport | null;
}
