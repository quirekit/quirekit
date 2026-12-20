import { controlFocusWithin, invalidControlFocusWithin } from "./control/focus";
import { controlSizeShortcuts } from "./control/sizes";
import type { UserShortcuts } from "@unocss/core";

/** UnoCSS preset 发布的 Input anatomy 类。 */
export const inputRecipeCatalog = Object.freeze([
  "qk-input",
  "qk-input--xs",
  "qk-input--sm",
  "qk-input--md",
  "qk-input--lg",
  "qk-input--xl",
  "qk-input--invalid",
  "qk-input--disabled",
  "qk-input__field",
  "qk-input__adornment",
  "qk-field-action",
  "qk-field-action__slot"
]);

const resetInteractive = { outline: "0", "box-shadow": "none" } as const;

/** Input 的公开 UnoCSS shortcuts。 */
export const inputShortcuts = [
  [
    "qk-input",
    [
      "inline-flex min-w-0 max-w-full cursor-text items-center gap-qk-inline border border-solid border-qk-border-control bg-qk-surface-page px-[var(--qk-field-inset)] text-qk-text-primary focus-within:border-qk-border-strong",
      controlFocusWithin,
      { ...resetInteractive, "border-radius": "var(--qk-radius-control)" }
    ],
    { layer: "qk-recipes" }
  ],
  ...controlSizeShortcuts("qk-input"),
  ["qk-input--invalid", ["!border-qk-danger-border", invalidControlFocusWithin], { layer: "qk-recipes" }],
  ["qk-input--disabled", "cursor-not-allowed border-qk-border-disabled bg-qk-surface-disabled text-qk-text-disabled", { layer: "qk-recipes" }],
  [
    "qk-input__field",
    [
      "h-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-inherit placeholder:text-qk-text-placeholder placeholder:opacity-100 disabled:placeholder:text-qk-text-disabled disabled:cursor-not-allowed",
      // Native search cancellation would duplicate the public clearable action.
      "[&[type=search]::-webkit-search-cancel-button]:hidden",
      resetInteractive
    ],
    { layer: "qk-recipes" }
  ],
  ["qk-input__adornment", "inline-flex shrink-0 items-center justify-center text-qk-text-secondary [&>.qk-icon]:shrink-0", { layer: "qk-recipes" }],
  // Clear, reveal and open marks inside any field: ink only, so hover never draws a box inside the box.
  [
    "qk-field-action",
    [
      "inline-flex size-[var(--qk-field-action-size,20px)] shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-qk-icon-secondary enabled:hover:text-qk-icon-primary disabled:cursor-not-allowed disabled:text-qk-icon-disabled [&[hidden]]:hidden",
      "focus-visible:text-qk-action-text focus-visible:[outline:1px_solid_var(--qk-color-border-focus)] focus-visible:[outline-offset:-1px]",
      "transition-[opacity,color] duration-[var(--qk-motion-feedback-duration)] ease-[var(--qk-motion-standard-easing)] motion-reduce:transition-none",
      { ...resetInteractive, "border-radius": "var(--qk-radius-control)" }
    ],
    { layer: "qk-recipes" }
  ],
  // The slot stays while an action comes and goes, so the text before it neither moves nor runs underneath.
  ["qk-field-action__slot", "inline-flex size-[20px] shrink-0", { layer: "qk-recipes" }]
] satisfies UserShortcuts;

/** Keep international numbers in reading order even when WebKit inherits an RTL form direction. */
export const inputStaticCss = [
  ".qk-input__field::-ms-reveal{display:none}",
  ".qk-input__field:not(:focus){text-overflow:ellipsis}",
  ".qk-input__field[type=tel]:not([dir]){direction:ltr}"
].join("");
