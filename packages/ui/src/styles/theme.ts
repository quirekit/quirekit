import { createToggleGroupTokens, createToggleGroupCssVariables } from "../components/toggle-group";
import { createCheckboxGroupTokens, createCheckboxGroupCssVariables } from "../components/checkbox-group";
import { createKbdTokens, createKbdCssVariables } from "../components/kbd";
import { createSkeletonTokens, createSkeletonCssVariables } from "../components/skeleton";
import { createTagTokens, createTagCssVariables } from "../components/tag";
import { createBadgeTokens, createBadgeCssVariables } from "../components/badge";
import { createTableTokens, createTableCssVariables } from "../components/table";
import { resolveThemeOverrides } from "../theme/overrides";
import { defaultTheme } from "../theme/defaults";
import { createThemeCssVariables } from "../theme/variables";
import type { QuireKitTheme, QuireKitThemeOverrides } from "../theme/types";
import { createButtonCssVariables, createButtonTokens } from "../components/button";
import { createMenuCssVariables, createMenuTokens } from "../components/menu";
import { createPopoverCssVariables, createPopoverTokens } from "../components/popover";
import { createSegmentedCssVariables, createSegmentedTokens } from "../components/segmented";
import { createToolbarCssVariables, createToolbarTokens } from "../components/toolbar";
import { createTooltipCssVariables, createTooltipTokens } from "../components/tooltip";

const themeVariables = new WeakMap<QuireKitTheme, Readonly<Record<string, string>>>();

/**
 * Projects one theme together with its approved component tokens.
 * @param theme - Complete immutable semantic theme owned by the consumer.
 * @returns Stable immutable variables shared by ordinary and teleported roots and static CSS generation.
 */
export function createUiThemeCssVariables(theme: QuireKitTheme): Readonly<Record<string, string>> {
  const retained = themeVariables.get(theme);
  if (retained !== undefined) return retained;

  // Theme replacement is the invalidation boundary. Stable projection identity
  // keeps unrelated UI updates from comparing and rewriting every CSS variable.
  const prose = theme.components?.Prose;
  const variables = Object.freeze({
    // A complete theme resets outer article choices. The CSS fallback keeps the selected prose density.
    "--qk-prose-default-block-space": prose?.blockSpace ?? "initial",
    "--qk-prose-default-heading-space": prose?.headingSpace ?? "initial",
    ...createThemeCssVariables(theme),
    ...createToggleGroupCssVariables(createToggleGroupTokens(theme)),
    ...createCheckboxGroupCssVariables(createCheckboxGroupTokens(theme)),
    ...createKbdCssVariables(createKbdTokens(theme)),
    ...createSkeletonCssVariables(createSkeletonTokens(theme)),
    ...createBadgeCssVariables(createBadgeTokens(theme)),
    ...createTagCssVariables(createTagTokens(theme)),
    ...createTableCssVariables(createTableTokens(theme)),
    ...createButtonCssVariables(createButtonTokens(theme)),
    ...createMenuCssVariables(createMenuTokens(theme)),
    ...createPopoverCssVariables(createPopoverTokens(theme)),
    ...createSegmentedCssVariables(createSegmentedTokens(theme)),
    ...createToolbarCssVariables(createToolbarTokens(theme)),
    ...createTooltipCssVariables(createTooltipTokens(theme)),
  });
  themeVariables.set(theme, variables);
  return variables;
}

/**
 * Project only roles that change under a local scope, including their dependent component tokens.
 * @param parent - Physical theme inherited by the native element.
 * @param theme - Effective logical scope.
 * @returns Minimal inline declarations for the existing host element.
 */
export function themeDifference(parent: QuireKitTheme, theme: QuireKitTheme): Readonly<Record<string, string>> {
  if (theme === parent) return Object.freeze({});
  const inherited = createUiThemeCssVariables(parent);
  const variables = createUiThemeCssVariables(theme);
  return Object.freeze(Object.fromEntries(Object.entries(variables).filter(([key, value]) => inherited[key] !== value)));
}

/**
 * Apply the same provider contract to a native render root that cannot accept a wrapper.
 * @param overrides - Local roles for the element.
 * @param parent - Current provider theme, falling back to the default.
 * @returns CSS declarations for a native style binding.
 */
export function createUiThemeOverrideStyle(
  overrides: QuireKitThemeOverrides, parent: QuireKitTheme = defaultTheme
): Readonly<Record<string, string>> {
  return themeDifference(parent, resolveThemeOverrides(parent, overrides));
}
