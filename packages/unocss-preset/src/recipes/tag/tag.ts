import type { StaticShortcut, UserShortcuts } from "@unocss/core";
const families = ["neutral", "primary", "info", "success", "warning", "danger"] as const;
/** Static labels keep readable semantic pairs without inheriting button interactions. */
export const tagShortcuts = [
  ["qk-tag", ["inline-flex min-w-0 max-w-full items-center font-qk-product", {
    gap: "var(--qk-tag-gap)", "padding-inline": "var(--qk-tag-inset, var(--qk-tag-padding-inline))",
    "line-height": "calc(var(--qk-tag-size) - 2 * var(--qk-tag-border-width))",
    "border-radius": "var(--qk-tag-radius)", border: "var(--qk-tag-border-width) solid transparent",
    "overflow-wrap": "anywhere", "vertical-align": "middle"
  }], { layer: "qk-recipes" }],
  ...families.map(family => [ `qk-tag--${family}`, [{
    "--qk-tag-text": `var(--qk-tag-${family}-text)`, "--qk-tag-surface": `var(--qk-tag-${family}-surface)`,
    "--qk-tag-border": `var(--qk-tag-${family}-border)`, "--qk-tag-solid": `var(--qk-tag-${family}-solid)`, "--qk-tag-on-solid": `var(--qk-tag-${family}-on-solid)`
  }], { layer: "qk-recipes" }] satisfies StaticShortcut),
  ["qk-tag--soft", [{ color: "var(--qk-tag-text)", "background-color": "var(--qk-tag-surface)" }], { layer: "qk-recipes" }],
  ["qk-tag--subtle", [{ color: "var(--qk-tag-text)", "background-color": "var(--qk-tag-surface)", "border-color": "var(--qk-tag-border)" }], { layer: "qk-recipes" }],
  ["qk-tag__content", "min-w-0", { layer: "qk-recipes" }],
  ["qk-tag__decoration", "inline-flex shrink-0 items-center", { layer: "qk-recipes" }],
  ["qk-tag__close", ["shrink-0", {
    "margin-block": "calc(-1 * (var(--qk-tag-hit-gap) + var(--qk-tag-border-width)))"
  }], { layer: "qk-recipes" }],
  ["qk-tag__close--solid", "enabled:text-inherit", { layer: "qk-recipes" }],
  ["qk-tag__content--truncate", "truncate", { layer: "qk-recipes" }],
  // Reserve the removal target outside the label, so the label still aligns with adjacent text.
  ["qk-tag--closable", [{
    "--qk-tag-hit-gap": "max(0px, calc((var(--qk-control-compact) - var(--qk-tag-size)) / 2))",
    "margin-block": "var(--qk-tag-hit-gap)",
    "padding-inline-end": "0"
  }], { layer: "qk-recipes" }],
  ["qk-tag--outline", [{ color: "var(--qk-tag-text)", "border-color": "var(--qk-tag-border)" }], { layer: "qk-recipes" }],
  ["qk-tag--solid", [{ color: "var(--qk-tag-on-solid)", "background-color": "var(--qk-tag-solid)" }], { layer: "qk-recipes" }],
  ["qk-tag--xs", [{
    "--qk-tag-size": "calc(var(--qk-type-helper-font-size) + var(--qk-tag-padding-block))",
    "--qk-tag-inset": "var(--qk-space-inline-tight)",
    "font-size": "calc(var(--qk-type-helper-font-size) * 11 / 12)"
  }], { layer: "qk-recipes" }],
  ["qk-tag--sm", [{
    "font-size": "var(--qk-type-helper-font-size)",
    "--qk-tag-size": "calc(var(--qk-type-helper-font-size) + 2 * var(--qk-tag-padding-block))"
  }], { layer: "qk-recipes" }],
  ["qk-tag--md", [{
    "font-size": "var(--qk-type-compact-font-size)",
    "--qk-tag-size": "calc(var(--qk-type-helper-font-size) + 3 * var(--qk-tag-padding-block))",
    "--qk-tag-inset": "calc(2 * var(--qk-space-inline-tight))"
  }], { layer: "qk-recipes" }]
] satisfies UserShortcuts;
/** Public static label classes. */
export const tagRecipeCatalog = Object.freeze(tagShortcuts.map(shortcut => shortcut[0]));
