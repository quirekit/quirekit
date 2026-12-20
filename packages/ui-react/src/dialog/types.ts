import type { DialogRootProps } from "@ark-ui/react/dialog";
import type { DialogDimensions } from "@quirekit/ui/shared";
import type { HTMLAttributes, ReactNode } from "react";
import type { PortalOptions } from "../providers/types";

/** Dialog lifecycle and focus policy. */
export interface QuireDialogRootProps extends Omit<DialogRootProps, "onOpenChange"> {
  /** Stable id for an externally referenced surface. */
  contentId?: string;
  /** Optional accessible name. */
  ariaLabel?: string;
  /** Requested visibility, including Escape and outside interactions. */
  onOpenChange?: (open: boolean) => void;
}

/** Single accessible task surface. */
export interface QuireDialogContentProps extends HTMLAttributes<HTMLElement>, PortalOptions, DialogDimensions {
  /** Preserve native form submission when set to form. */
  as?: "div" | "form";
  /** Visible accessible title. */
  title: string;
  /** Task context under the title. */
  description?: string;
  /** Display a backdrop. */
  showBackdrop?: boolean;
  /** Display the built-in close button. */
  showClose?: boolean;
  /** Indicate an ongoing task. */
  busy?: boolean;
  /** Visible alert above the footer. */
  errorText?: string;
  /** Alternate status region. */
  status?: ReactNode;
  /** Navigation button before the title. */
  headerLeading?: ReactNode;
  /** Additional title bar actions. */
  headerActions?: ReactNode;
  /** Task actions outside the scrollable body. */
  footer?: ReactNode;
}
