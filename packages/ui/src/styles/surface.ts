import { createUiThemeCssVariables, themeDifference } from "./theme";
import { defaultTheme } from "../theme/defaults";
import { resolveThemeOverrides } from "../theme/overrides";
import type { QuireKitTheme, QuireKitThemeOverrides } from "../theme/types";
import type { QuireKitThemeScope } from "./types";

/**
 * Retain the outer host across multiple local scopes. Portals into that host
 * leave the inner DOM tree and must restore all intervening overrides.
 * @param parent - Logical enclosing scope.
 * @param theme - Optional complete replacement.
 * @param overrides - Local role and component choices.
 * @returns Effective theme and inheritance boundaries.
 */
export function resolveThemeScope(
  parent?: QuireKitThemeScope, theme?: QuireKitTheme, overrides?: QuireKitThemeOverrides
): QuireKitThemeScope {
  const base = theme ?? parent?.theme ?? defaultTheme;
  return {
    theme: resolveThemeOverrides(base, overrides),
    parent: theme ? undefined : parent?.theme,
    host: parent ? parent.host ?? parent.theme : overrides ? base : undefined,
  };
}

const relativeStyles = {
  contents: new WeakMap<QuireKitTheme, WeakMap<QuireKitTheme, Readonly<Record<string, string>>>>(),
  bridge: new WeakMap<QuireKitTheme, WeakMap<QuireKitTheme, Readonly<Record<string, string>>>>(),
};
const contentsStyles = new WeakMap<QuireKitTheme, Readonly<Record<string, string>>>();
const bridgeStyles = new WeakMap<QuireKitTheme, Readonly<Record<string, string>>>();

/**
 * Retains the native scope's complete style independently of dynamic content attrs.
 * @param theme - Immutable semantic authority shared by ordinary and portal scopes.
 * @param layout - Whether this is a layout-neutral provider or a floating portal bridge.
 * @param parent - Inherited surface, when only changed roles need writing.
 * @returns Stable styles that create inheritance with the requested box policy.
 */
export function resolveThemeSurfaceStyle(
  theme: QuireKitTheme,
  layout: "contents" | "bridge" = "contents",
  parent?: QuireKitTheme
): Readonly<Record<string, string>> {
  let cache = layout === "contents" ? contentsStyles : bridgeStyles;
  if (parent) {
    const byParent = relativeStyles[layout];
    cache = byParent.get(parent) ?? new WeakMap();
    if (!byParent.has(parent)) byParent.set(parent, cache);
  }
  const retained = cache.get(theme);
  if (retained) return retained;

  // One immutable style identity is the invalidation boundary. Never merge
  // content attrs here: Adapter normalization would turn every update into a
  // complete theme patch even when every variable still has the same value.
  const variables = parent ? themeDifference(parent, theme) : createUiThemeCssVariables(theme);
  const value = Object.freeze({
    ...variables,
    display: layout === "contents" ? "contents" : "block",
    // Floating scopes must never become flex/grid items while parked beside their trigger.
    ...(layout === "bridge" ? { position: "absolute" as const } : {}),
    colorScheme: theme.scheme,
  });
  cache.set(theme, value);
  return value;
}
