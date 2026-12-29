import type { TextDiagramEditRequest, TextDiagramLanguage } from "@quirekit/text-diagram";

/** Host contract for one revision of a text diagram. */
export interface DiagramWorkspaceOptions {
  /** Source, target revision and commit authority. */ request: TextDiagramEditRequest;
  /** Render and file owner. */ ownerDocument: Document;
  /** UI language and templates. */ locale?: string | undefined;
  /** Optional allowlist for the current document format. */ languages?: readonly TextDiagramLanguage[] | undefined;
  /** The host can persist a separate title. */ titleEditable?: boolean | undefined;
}

/** Editable state and the status of the preview for this revision. */
export interface DiagramDraft {
  /** Active source grammar. */ language: TextDiagramLanguage;
  /** Exact user input, without newline normalization. */ source: string;
  /** Host-visible object name. */ title: string;
  /** Selected example, applied only on explicit request. */ template: string;
  /** Local preview URL, released on the next revision. */ previewUrl: string;
  /** A preview has been scheduled or is rendering. */ pending: boolean;
  /** Saving or exporting a stable preview. */ busy: boolean;
  /** IME owns the next change. */ composing: boolean;
  /** Last source edit was rejected. */ sourceLimit: boolean;
  /** Localized primary feedback. */ error: string;
  /** Bounded message from the rendering engine. */ detail: string;
}
