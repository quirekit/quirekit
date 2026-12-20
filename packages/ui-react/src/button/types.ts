import type { ButtonPresentation, QuireKitIconButtonShape } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ReactNode } from "react";

/** A labelled native button. */
export interface QuireButtonProps extends Omit<ComponentPropsWithRef<"button">, "color" | "disabled">, Omit<ButtonPresentation, "shape" | "inline"> {
  /** Artwork before the label, replaced by a spinner while busy. */
  leading?: ReactNode;
  /** Trailing hint or disclosure. */
  trailing?: ReactNode;
}

/** An icon-only native button. */
export interface QuireIconButtonProps extends Omit<QuireButtonProps, "leading" | "trailing" | "block" | "layout"> {
  /** Accessible action name. */
  label: string;
  /** Rounded square or circular target. */
  shape?: QuireKitIconButtonShape;
  /** Use only the icon's dimensions and text styling within a line of copy. */
  inline?: boolean;
}
