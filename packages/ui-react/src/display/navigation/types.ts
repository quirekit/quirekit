import type {
  QuireKitBreadcrumbItem, QuireKitBreadcrumbProps, QuireKitBreadcrumbSlotProps, QuireKitControlGroupProps
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, MouseEvent, ReactNode } from "react";

/** Browser-native links with optional path collapse. */
export interface QuireBreadcrumbProps extends QuireKitBreadcrumbProps, Omit<ComponentPropsWithRef<"nav">, "children"> {
  /** Full content of a link or static path segment. */
  renderItem?: (context: QuireKitBreadcrumbSlotProps) => ReactNode;
  /** Decoration before a default label. */
  renderLeading?: (context: QuireKitBreadcrumbSlotProps) => ReactNode;
  /** Decoration after a default label. */
  renderTrailing?: (context: QuireKitBreadcrumbSlotProps) => ReactNode;
  /** Decorative delimiter between segments. */
  separator?: ReactNode;
  /** Host navigation hook. Prevent default to let a router handle the link. */
  onNavigate?: (item: QuireKitBreadcrumbItem, event: MouseEvent<HTMLAnchorElement>) => void;
}

/** A labelled group of adjacent native or QuireKit controls. */
export interface QuireControlGroupProps extends QuireKitControlGroupProps, ComponentPropsWithRef<"div"> {}
