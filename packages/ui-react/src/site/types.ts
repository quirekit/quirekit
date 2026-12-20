import type { QuireKitNavigationMenuLink, QuireKitNavigationMenuProps, QuireKitNavigationMenuSlotProps } from "@quirekit/ui/shared";
import type { HTMLAttributes, MouseEvent, ReactNode } from "react";

/** Horizontal site navigation, nested sidebar or compact icon rail. */
export interface QuireNavigationMenuProps extends QuireKitNavigationMenuProps, Omit<HTMLAttributes<HTMLElement>, "defaultValue" | "children"> {
  /** Controlled expanded keys. */
  value?: string[];
  /** Enabled expansion keys in display order. */
  onValueChange?: (keys: string[]) => void;
  /** Handle client-side navigation by preventing the default click. */
  onNavigate?: (item: QuireKitNavigationMenuLink, event: MouseEvent<HTMLAnchorElement>) => void;
  /** Leading artwork. */
  renderLeading?: (state: QuireKitNavigationMenuSlotProps) => ReactNode;
  /** Custom trailing information. */
  renderTrailing?: (state: QuireKitNavigationMenuSlotProps) => ReactNode;
}
