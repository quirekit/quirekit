import type { QuireKitSelectItem, QuireKitSelectLength, QuireKitSelectPlacement, SelectSurface } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, HTMLAttributes, ReactNode } from "react";
import type { PortalOptions } from "../providers/types";

/** A single-value select with native form submission. */
export interface QuireSelectProps extends SelectSurface, PortalOptions, Pick<ComponentPropsWithRef<"div">, "ref" | "className" | "style" | "title" | "id" | "dir"> {
  /** Accessible name for trigger and list. */
  label: string;
  /** Register the trigger with its enclosing horizontal toolbar. */
  toolbarItem?: boolean;
  /** Options in keyboard order. */
  items: readonly QuireKitSelectItem[];
  /** Controlled selection. Pass null to clear. */
  value?: string | null;
  /** Uncontrolled initial selection. */
  defaultValue?: string;
  /** Called for a user change. */
  onValueChange?: (value: string | undefined) => void;
  /** Controlled visibility. */
  open?: boolean;
  /** Uncontrolled initial visibility. */
  defaultOpen?: boolean;
  /** Called when the popup requests a change. */
  onOpenChange?: (open: boolean) => void;
  /** Text for an empty selection. */
  placeholder?: string;
  /** Trigger treatment. */
  variant?: "outline" | "text";
  /** Trigger width. */
  width?: QuireKitSelectLength;
  /** Explicit popup width. */
  contentWidth?: QuireKitSelectLength;
  /** Additional popup attributes. */
  contentProps?: HTMLAttributes<HTMLDivElement>;
  /** Preferred popup position. */
  placement?: QuireKitSelectPlacement;
  /** Optional trigger artwork. */
  leading?: ReactNode;
  /** Custom visible item body. */
  renderItem?: (item: QuireKitSelectItem) => ReactNode;
  /** Native field name. */
  name?: string;
  /** External form id. */
  form?: string;
  /** Block interaction and submission. */
  disabled?: boolean;
  /** Expose validation errors. */
  invalid?: boolean;
  /** Require a choice. */
  required?: boolean;
  /** Keep focus available without editing. */
  readOnly?: boolean;
}
