import type { QuireKitButtonSize, QuireKitButtonColor, QuireKitButtonVariant, QuireKitIconButtonShape } from "../components/button";
import type { QuireKitDialogSize, QuireKitDialogLength } from "../components/dialog";
import type { QuireKitListDensity } from "../components/control";
import type { QuireKitSelectBorder, QuireKitSelectSize } from "../components/select";

/** Shared button state, independent of the native event and slot API. */
export interface ButtonPresentation {
  /** Direct child layout for composed actions such as thumbnails or multi-line rows. */
  readonly layout?: "label" | "content" | undefined;
  /** Coordinated type, box and icon scale. */
  readonly size?: QuireKitButtonSize | undefined;
  /** Semantic tone. */
  readonly color?: QuireKitButtonColor | undefined;
  /** Surface treatment. */
  readonly variant?: QuireKitButtonVariant | undefined;
  /** Stretch a labelled button. */
  readonly block?: boolean | undefined;
  /** Prevent activation. */
  readonly disabled?: boolean | undefined;
  /** Replace the leading artwork and prevent activation. */
  readonly busy?: boolean | undefined;
  /** Present only for icon buttons. */
  readonly shape?: QuireKitIconButtonShape | undefined;
  /** Fit the icon itself when embedded in a line of text. */
  readonly inline?: boolean | undefined;
}

/** Dialog geometry shared by all adapters. */
export interface DialogDimensions {
  /** Task size preset. */
  readonly size?: QuireKitDialogSize | undefined;
  /** Explicit width overrides the preset. */
  readonly width?: QuireKitDialogLength | undefined;
  /** Auto height remains capped by the viewport. */
  readonly height?: QuireKitDialogLength | "auto" | undefined;
}

/** Select list appearance and stacking. */
export interface SelectSurface {
  /** Default list density follows the trigger size. */
  readonly size?: QuireKitSelectSize | undefined;
  /** Explicit density wins over the size. */
  readonly contentDensity?: QuireKitListDensity | undefined;
  /** Boundary treatment. */
  readonly border?: QuireKitSelectBorder | undefined;
  /** Extra layers above the owning page or modal layer; nesting inside another overlay is handled automatically. */
  readonly layerOffset?: number | undefined;
}
