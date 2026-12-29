import type { EditorRulerIndentation, EditorRulerMargins, EditorRulerParagraphSurfaceHandleKind } from "./types";

/** Margin drag in progress. */
export interface EditorRulerMarginDrag {
  /** Discriminator. */ readonly kind: "margin";
  /** Captured pointer. */ readonly pointerId: number;
  /** Dragged margin. */ readonly side: "left" | "right";
  /** Latest preview. */ preview: EditorRulerMargins;
}

/** Paragraph-indentation drag in progress. */
export interface EditorRulerParagraphDrag {
  /** Discriminator. */ readonly kind: "paragraph";
  /** Captured pointer. */ readonly pointerId: number;
  /** Dragged marker. */ readonly handle: EditorRulerParagraphSurfaceHandleKind;
  /** Paragraph direction fixed for the gesture. */ readonly direction: "ltr" | "rtl" | "auto";
  /** Character pitch fixed for the gesture. */ readonly characterPitch: number;
  /** Latest preview. */ preview: EditorRulerIndentation;
}

/** Active ruler gesture. */
export type EditorRulerDrag = EditorRulerMarginDrag | EditorRulerParagraphDrag;

/** Host services of ruler pointer interaction. */
export interface EditorRulerInteractionOptions {
  /** Positioning root of the drag guide. */ readonly root: HTMLElement;
  /** @returns Current page width and margins, or undefined when unavailable. */
  readonly readGeometry: () => (EditorRulerMargins & { readonly pageWidth: number }) | undefined;
  /** @returns Current paragraph direction and indentation, or undefined outside a paragraph. */
  readonly readParagraph: () => { readonly direction: "ltr" | "rtl" | "auto"; readonly indentation: EditorRulerIndentation } | undefined;
  /** @param handle - Dragged marker. @returns Character pitch to fix for its gesture. */ readonly readCharacterPitch: (handle: EditorRulerParagraphSurfaceHandleKind) => number;
  /** Minimum writable body width a margin drag keeps. */ readonly minimumBodyWidth: number;
  /** Smallest stored margin increment; one page unit when omitted. */ readonly resolution?: number;
  /** @param raw - Raw margin. @param precise - Alt held. @returns Snapped margin. */ readonly snapMargin: (raw: number, precise: boolean) => number;
  /** @param value - Raw logical position. @param characterPitch - Gesture pitch. @param precise - Alt held. @returns Snapped position. */
  readonly snapIndent: (value: number, characterPitch: number, precise: boolean) => number;
  /** Commits a released margin drag. @param drag - Completed gesture. */ readonly commitMargins: (drag: EditorRulerMarginDrag) => void;
  /** Commits a released paragraph drag. @param drag - Completed gesture. */ readonly commitIndentation: (drag: EditorRulerParagraphDrag) => void;
  /** Switches the displayed unit. */ readonly toggleDisplayUnit: () => void;
  /** Re-projects the ruler with the current preview. */ readonly render: () => void;
}

/** Ruler interaction lifecycle. */
export interface EditorRulerInteraction {
  /** Current gesture, if any. */ readonly preview: EditorRulerDrag | undefined;
  /** Discards the current gesture without a commit. @returns Whether a gesture was active. */ cancel(): boolean;
  /** Releases listeners. */ destroy(): void;
}
