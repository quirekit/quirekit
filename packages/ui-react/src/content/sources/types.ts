import type { QuireKitInlineCitationProps, QuireKitSourceNavigateDetails, QuireKitSourcesProps } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef } from "react";

/** A host-controlled source action. */
interface Navigation {
  /** Invoked for available records only. The host decides how to open them. */
  onNavigate?: (details: QuireKitSourceNavigateDetails) => void;
}

/** Collapsible bibliography with explicit navigation intents. */
export interface QuireSourcesProps extends QuireKitSourcesProps, Navigation, Omit<ComponentPropsWithRef<"section">, "children" | "title"> {
  /** Requested expansion state. */
  onOpenChange?: (open: boolean) => void;
}

/** Inline reference with a portalled preview. */
export interface QuireInlineCitationProps extends QuireKitInlineCitationProps, Navigation, Omit<ComponentPropsWithRef<"sup">, "children"> {}
