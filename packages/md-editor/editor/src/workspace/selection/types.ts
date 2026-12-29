/** Toolbar presentation; narrow screens use the mobile dock whenever it is not false. */
export type MdEditorToolbar = boolean | "fixed" | "floating";

/** The selected Markdown source handed to a host selection action. */
export interface MdSelectionContext {
  /** Selected Markdown source. */ readonly text: string;
  /** Source offset where the selection starts. */ readonly from: number;
  /** Source offset where the selection ends. */ readonly to: number;
  /** One-based source line of the selection start. */ readonly startLine: number;
  /** One-based source line of the selection end. */ readonly endLine: number;
}

/** Host command on the selection toolbar, such as sending the text to an assistant. */
export interface MdSelectionAction {
  /** Stable identity within this editor. */ readonly id: string;
  /** Visible and accessible name. */ readonly label: string;
  /** Icon name resolved by the current QuireIconProvider. */ readonly icon?: string;
  /** @param selection - Selection when the action was chosen. */ readonly run: (selection: MdSelectionContext) => void;
}

/** Selection geometry local to the document layer, in CSS pixels. */
export interface MdFloatingAnchor {
  /** Horizontal point the toolbar centers on. */ readonly center: number;
  /** Top edge of the selection's first measured line. */ readonly top: number;
  /** Bottom edge of the selection's last measured line. */ readonly bottom: number;
  /** Layer width; the toolbar stays inside it. */ readonly layerWidth: number;
  /** Lowest layer coordinate covered by sticky chrome or the scrollport's top edge. */ readonly clearTop: number;
}

/** Measured toolbar box, in CSS pixels. */
export interface MdFloatingSize {
  /** Toolbar width. */ readonly width: number;
  /** Toolbar height. */ readonly height: number;
}

/** Where the toolbar's top-left corner goes inside the document layer. */
export interface MdFloatingPlacement {
  /** Left edge from the layer origin. */ readonly left: number;
  /** Top edge from the layer origin. */ readonly top: number;
  /** Side of the selection the toolbar sits on. */ readonly side: "top" | "bottom";
}

/** Mount-specific accessors used when measuring a settled desktop selection. */
export interface MdSelectionLayer {
  /** @returns The layer whose origin scrolls with the source. */
  layer(): HTMLElement | null | undefined;
  /** @returns The actual toolbar, including any keyboard-focused field. */
  surface(): HTMLElement | null;
  /** @returns Whether the selection may accept a tool, with no blocking task open. */
  enabled(): boolean;
  /** @returns Whether a comment or a host action is available in readonly mode. */
  commentable(): boolean;
  /** @returns Whether a toolbar popup temporarily owns focus. */
  expanded(): boolean;
  /** @returns Sticky content above the layer in CSS pixels. */
  stickyTop(): number;
  /** @param anchor - Accepted selection endpoint geometry or null to dismiss. */
  publish(anchor: MdFloatingAnchor | null): void;
}
