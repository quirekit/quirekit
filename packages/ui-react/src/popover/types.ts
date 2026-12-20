import type { PopoverRootProps } from "@ark-ui/react/popover";
import type { HoverCardRootProps } from "@ark-ui/react/hover-card";
import type { QuireKitPopoverBorder, QuireKitPopoverPlacement } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef } from "react";
import type { PortalOptions } from "../providers/types";

/** Requests shared by anchored surfaces. */
interface AnchoredProps {
  /** Preferred edge relative to the anchor. */
  placement?: QuireKitPopoverPlacement;
  /** Separation from the anchor in CSS pixels. */
  gutter?: number;
  /** Requested visibility. */
  onOpenChange?: (open: boolean) => void;
}

/** Interactive anchored surface with optional focus management. */
export interface QuirePopoverRootProps extends Omit<PopoverRootProps, "onOpenChange">, AnchoredProps {
  /** Allow the floating surface to switch aligned edges when space is limited. */
  flipAlignment?: boolean;
  /** Hide when the reference scrolls out of view. */
  hideWhenDetached?: boolean;
}

/** Floating content and independent width constraint. */
export interface QuirePopoverContentProps extends ComponentPropsWithRef<"div">, PortalOptions {
  /** Explicit length or anchor width. */
  width?: string | number;
  /** Height limit; defaults to the viewport budget. */
  maxHeight?: string | number;
  /** Edge emphasis. */
  border?: QuireKitPopoverBorder;
  /** Draw a pointer towards the anchor. */
  showArrow?: boolean;
  /** Inner gap and padding policy. */
  padding?: "none" | "default";
}

/** Informational content exposed on hover or focus. */
export interface QuireHoverCardRootProps extends Omit<HoverCardRootProps, "onOpenChange">, AnchoredProps {}

/** Hover preview with no action focus trap. */
export interface QuireHoverCardContentProps extends ComponentPropsWithRef<"div">, PortalOptions {
  /** CSS width. */
  width?: string;
  /** Draw the pointer. */
  showArrow?: boolean;
}
