import type { EditorUIOverlayRect } from "../overlay/types";

/** Where a context card is placed, in viewport CSS pixels. */
export interface EditorUIContextCardPlacement {
  /** Left edge of the card. */
  readonly left: number;
  /** Top edge of the card. */
  readonly top: number;
}

/** Inputs of context-card placement, all in viewport CSS pixels. */
export interface EditorUIContextCardPlacementInput {
  /** Target fragments in reading order, such as the lines of a link. */
  readonly rects: readonly EditorUIOverlayRect[];
  /** Visible area the target must intersect and the card stays within. */
  readonly boundary: EditorUIOverlayRect;
  /** Measured card size. */
  readonly surface: Pick<EditorUIOverlayRect, "width" | "height">;
  /** Space between the target and the card. */
  readonly gap?: number;
}

/** Props of the context card. */
export interface EditorUIContextCardProps {
  /** Requested visibility, written back through `update:show` when the card dismisses itself. */
  readonly show: boolean;
  /** Reads current client fragments or null when the target is gone. Document overlays retain them across scrolling. */
  readonly resolveAnchor: () => readonly EditorUIOverlayRect[] | null;
  /** Themed element the card is placed in, so it inherits the product's design tokens. */
  readonly root: HTMLElement;
  /** Accessible name of the card. */
  readonly label: string;
  /** Visible area of the product, such as its scrolling workspace; the browser viewport when omitted. */
  readonly boundary?: () => HTMLElement | null;
  /** Element whose pointer presses leave the card open, such as the editor that owns the target. */
  readonly keepOpenWithin?: () => HTMLElement | null;
  /** Changes whenever the target geometry may have moved without a scroll or resize, such as after typing. */
  readonly revision?: unknown;
  /** Extra attributes on the card element, such as markers a host editor uses to keep its input open. */
  readonly surfaceAttributes?: Readonly<Record<string, string>> | undefined;
}

/** Props of one context-card action. */
export interface EditorUIContextCardActionProps {
  /** `@quirekit/ui` icon name. */
  readonly icon: string;
  /** Accessible name, also the tooltip when no other is given. */
  readonly label: string;
  /** Tooltip text, such as a confirmation after the action ran. */
  readonly tooltip?: string | undefined;
  /** Forces the tooltip open or closed; follows hover when omitted. */
  readonly tooltipVisible?: boolean | undefined;
  /** Whether the action is unavailable. */
  readonly disabled?: boolean;
}

/** Host-owned lifetime and layer for a context card. */
export interface EditorUIContextCardBinding {
  /** Target owner and the current anchor resolver. */ props: Pick<EditorUIContextCardProps, "root" | "resolveAnchor"> & {
    /** Keep the card open during interaction with the owning editor. */ keepOpenWithin?: EditorUIContextCardProps["keepOpenWithin"];
  };
  /** Document overlay origin, absent for viewport positioning. */ layer: HTMLElement | undefined;
  /** Optional editor scrollport. */ viewport: HTMLElement | undefined;
  /** Publish only changes in visibility or document-space position. */ change: (value: EditorUIContextCardPlacement | undefined) => void;
  /** Close on Escape or an outside press. */ dismiss: () => void;
}
