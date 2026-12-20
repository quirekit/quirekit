import type { TooltipRootProps } from "@ark-ui/react/tooltip";
import type { QuireKitTooltipContentOptions, QuireKitTooltipPlacement } from "@quirekit/ui/shared";
import type { HTMLAttributes } from "react";
import type { PortalOptions } from "../providers/types";

/** Tooltip visibility and positioning. */
export interface QuireTooltipRootProps extends Omit<TooltipRootProps, "onOpenChange"> {
  /** Controlled trigger identity for child composition. */
  triggerId?: string;
  /** Placement around the trigger. */
  placement?: QuireKitTooltipPlacement;
  /** Distance to the trigger in CSS pixels. */
  gutter?: number;
  /** Accessible description. */
  ariaLabel?: string;
  /** Requested visibility. */
  onOpenChange?: (open: boolean) => void;
}

/** Localized explanation and optional shortcut. */
export interface QuireTooltipContentProps extends Omit<HTMLAttributes<HTMLDivElement>, "content">, QuireKitTooltipContentOptions, PortalOptions {
  /** Shortcut keys in display order. */
  shortcut?: readonly string[];
  /** Draw the arrow. */
  showArrow?: boolean;
}
