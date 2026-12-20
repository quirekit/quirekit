import type { QuireKitTheme, QuireKitThemeOverrides } from "../../theme/types";

/** Properties for an editor-independent, inheritable UI theme scope. */
export interface QuireKitThemeProviderProps {
  /** Complete replacement. Omit to inherit the nearest theme or the default. */
  readonly theme?: QuireKitTheme | undefined;
  /** Partial semantic roles and component defaults for this subtree. */
  readonly overrides?: QuireKitThemeOverrides | undefined;
  /** Whether this provider also creates a CSS-variable surface around its slot. */
  readonly surface?: boolean | undefined;
}
