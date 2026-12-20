import { controlEdge } from "./control/contrast";
import { choiceSizeShortcuts } from "./control/sizes";
import type { StaticShortcut, UserShortcuts } from "@unocss/core";

const markRatios = { xs: 0.75, sm: 0.875, md: 1, lg: 1.125, xl: 1.25 };
// A tree owns its row geometry, so a square must also resolve its size outside a Checkbox root.
const markSizes = Object.entries(markRatios).map(([size, ratio]): StaticShortcut => [
  `qk-checkbox__control--${size}`,
  [{ "--qk-choice-size": `calc(var(--qk-control-icon) * ${ratio})` }],
  { layer: "qk-recipes" }
]);

/** UnoCSS preset 发布的 Checkbox anatomy 类。 */
export const checkboxRecipeCatalog = Object.freeze([
  "qk-checkbox",
  "qk-checkbox--xs",
  "qk-checkbox--sm",
  "qk-checkbox--md",
  "qk-checkbox--lg",
  "qk-checkbox--xl",
  "qk-checkbox--invalid",
  "qk-checkbox--disabled",
  "qk-checkbox__control",
  ...markSizes.map(([name]) => name),
  "qk-checkbox__indicator",
  "qk-checkbox__mixed-mark",
  "qk-checkbox__content",
  "qk-checkbox__label",
  "qk-checkbox__required",
  "qk-checkbox__description"
]);

// Both marks stay in the same grid cell so a rapid reversal starts at the current visual state.
const motion = "duration-[var(--qk-motion-control-duration)] ease-[var(--qk-motion-standard-easing)] motion-reduce:transition-none";
const glyph = `pointer-events-none col-start-1 row-start-1 scale-75 opacity-0 transition-[opacity,transform] [[data-disabled]>&]:transition-none ${motion}`;

/** Checkbox 已批准 anatomy、尺寸与交互状态的 UnoCSS shortcuts。 */
export const checkboxShortcuts = [
  ...choiceSizeShortcuts("qk-checkbox", markRatios),
  ...markSizes,
  // Contain the absolute hidden input so focus and fragment restoration cannot scroll the outer page.
  [
    "qk-checkbox",
    [
      "relative inline-flex min-w-0 cursor-pointer select-none items-start gap-2 text-qk-text-primary data-[disabled]:cursor-not-allowed data-[disabled]:text-qk-text-disabled",
      { "--qk-checkbox-offset": "max(0px, calc((var(--qk-control-size-line-height) - var(--qk-choice-size)) / 2))" }
    ],
    { layer: "qk-recipes" }
  ],
  // Keep selection and focus independent of validation. A group owns its shared error.
  ["qk-checkbox--invalid", [
    "[&:not([data-disabled]):not(.qk-checkbox-group\\_\\_items_*)_.qk-checkbox\\_\\_description]:text-qk-danger-foreground",
    "[&:not([data-disabled]):not(.qk-checkbox-group\\_\\_items_*)_.qk-checkbox\\_\\_label:only-child]:text-qk-danger-foreground"
  ], { layer: "qk-recipes" }],
  ["qk-checkbox--disabled", "[&_.qk-checkbox\\_\\_description]:text-qk-text-disabled", { layer: "qk-recipes" }],
  [
    "qk-checkbox__control",
    [
      "box-border size-[var(--qk-choice-size)] grid shrink-0 place-items-center border border-solid bg-qk-surface-page text-qk-icon-on-accent",
      `transition-[background-color,border-color] data-[disabled]:transition-none ${motion}`,
      "data-[hover]:[&:not([data-disabled])]:border-qk-border-strong data-[focus-visible]:[&:not([data-disabled])]:[filter:brightness(0.85)]",
      "data-[state=checked]:[&:not([data-disabled])]:border-qk-action-primary data-[state=checked]:[&:not([data-disabled])]:bg-qk-action-primary",
      "data-[state=indeterminate]:[&:not([data-disabled])]:border-qk-action-primary data-[state=indeterminate]:[&:not([data-disabled])]:bg-qk-action-primary",
      "data-[disabled]:border-qk-border-disabled data-[disabled]:bg-qk-surface-disabled data-[disabled]:text-qk-text-disabled",
      {
        "border-color": controlEdge,
        "border-radius": "var(--qk-radius-control)",
        outline: "0",
        "margin-top": "var(--qk-checkbox-offset, 0px)"
      }
    ],
    { layer: "qk-recipes" }
  ],
  ["qk-checkbox__indicator", [
    glyph, "grid size-full min-h-0 min-w-0 place-items-center [&>.qk-icon]:size-full",
    "[[data-state=checked]>&]:scale-100 [[data-state=checked]>&]:opacity-100"
  ], { layer: "qk-recipes" }],
  ["qk-checkbox__mixed-mark", [
    glyph, "h-0.5 w-[calc(var(--qk-choice-size)-6px)] rounded-full bg-current",
    "[[data-state=indeterminate]>&]:scale-100 [[data-state=indeterminate]>&]:opacity-100"
  ], { layer: "qk-recipes" }],
  ["qk-checkbox__content", "grid min-w-0 gap-0.5", { layer: "qk-recipes" }],
  ["qk-checkbox__label", "min-w-0 cursor-inherit font-medium text-current", { layer: "qk-recipes" }],
  ["qk-checkbox__required", "ms-0.5 text-qk-danger-foreground", { layer: "qk-recipes" }],
  ["qk-checkbox__description", "min-w-0 text-qk-helper leading-qk-helper text-qk-text-tertiary", { layer: "qk-recipes" }]
] satisfies UserShortcuts;
