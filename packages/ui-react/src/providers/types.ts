import type { QuireKitIconData, QuireKitIconRegistry, QuireKitIconSize, QuireKitLocalePack, QuireKitTheme, QuireKitThemeOverrides } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, PropsWithChildren } from "react";

/** Applies an immutable theme to a subtree and its floating content. */
export interface QuireThemeProviderProps extends PropsWithChildren {
  /** Semantic color, typography and geometry tokens. */
  theme?: QuireKitTheme | undefined;
  /** Scoped semantic roles and component defaults on top of the inherited or explicit theme. */
  overrides?: QuireKitThemeOverrides | undefined;
  /** Set false when the host already supplies the physical scope. */
  surface?: boolean;
  /** Trust a host-provided theme scope for body portals. */
  inheritPortals?: boolean;
}

/** Component message configuration. */
export interface QuireLocaleProviderProps extends PropsWithChildren {
  /** Requested BCP 47 language. */
  locale?: string;
  /** Optional application-specific messages. */
  packs?: readonly QuireKitLocalePack[];
}

/** Overlay destination for a product surface. */
export interface QuireOverlayProviderProps extends PropsWithChildren {
  /** Portal target within the host, defaulting to the document body. */
  target?: string | HTMLElement;
  /** Floating position coordinate system. */
  strategy?: "absolute" | "fixed";
}

/** Physical location of one floating subtree. */
export interface PortalOptions {
  /** Render through the host portal unless explicitly disabled. */
  portalled?: boolean;
  /** Override the host destination. */
  portalTarget?: string | HTMLElement;
}

/** Scoped icon registry. */
export interface QuireIconProviderProps extends PropsWithChildren {
  /** Product artwork including the icons used by controls. */
  registry: QuireKitIconRegistry;
}

/** Accessible or decorative SVG. */
export interface QuireIconProps extends Omit<ComponentPropsWithRef<"span">, "children" | "dangerouslySetInnerHTML"> {
  /** Registry key. */
  name?: string;
  /** Normalized, trusted artwork overriding the registry. */
  data?: QuireKitIconData;
  /** Optical box in CSS pixels. */
  size?: QuireKitIconSize;
  /** Accessible name for a meaningful icon. */
  label?: string;
  /** Runtime accent. */
  accentColor?: string;
  /** Use the empty-state accent. */
  empty?: boolean;
}
