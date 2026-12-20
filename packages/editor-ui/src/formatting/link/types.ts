/** Link target kinds offered by the shared form. */
export type EditorLinkTargetMode = "external" | "bookmark" | "document";

/** Editable fields of the shared link form. */
export interface EditorLinkDraft {
  /** Visible text; empty displays the address. */ readonly text: string;
  /** External or relative address. */ readonly href: string;
  /** Selected target kind. */ readonly mode: EditorLinkTargetMode;
  /** Selected bookmark name, or null. */ readonly bookmark: string | null;
  /** Selected document target: `top` for the document top, or a heading's value. */ readonly document?: string | null;
}
