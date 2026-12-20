import { buttonVariableReferences } from "@quirekit/ui";
import type { UserShortcuts } from "@unocss/core";

/** Footer actions retain the selected button height until a translated label needs a second line. */
export const modalActionCss = Object.entries(buttonVariableReferences.size).map(([size, tokens]) => `
:is(.qk-dialog__footer,.qk-drawer__footer) > .qk-button--${size}:not(.qk-icon-button) {
  box-sizing: border-box; max-width: 100%; height: auto; min-height: ${tokens.height};
  white-space: normal; overflow-wrap: anywhere;
  padding-block: max(0px, calc((${tokens.height} - 1lh) / 2 - ${buttonVariableReferences.borderWidth}));
}
`).join("");

/** Public Button and IconButton recipe classes emitted by the preset. */
export const buttonRecipeCatalog = Object.freeze([
  "qk-button",
  "qk-button-content",
  "qk-button--neutral-solid",
  "qk-button--neutral-outline",
  "qk-button--neutral-soft",
  "qk-button--neutral-ghost",
  "qk-button--neutral-text",
  "qk-button--neutral-link",
  "qk-button--primary-solid",
  "qk-button--primary-outline",
  "qk-button--primary-soft",
  "qk-button--primary-ghost",
  "qk-button--primary-text",
  "qk-button--primary-link",
  "qk-button--info-solid",
  "qk-button--info-outline",
  "qk-button--info-soft",
  "qk-button--info-ghost",
  "qk-button--info-text",
  "qk-button--info-link",
  "qk-button--success-solid",
  "qk-button--success-outline",
  "qk-button--success-soft",
  "qk-button--success-ghost",
  "qk-button--success-text",
  "qk-button--success-link",
  "qk-button--warning-solid",
  "qk-button--warning-outline",
  "qk-button--warning-soft",
  "qk-button--warning-ghost",
  "qk-button--warning-text",
  "qk-button--warning-link",
  "qk-button--danger-solid",
  "qk-button--danger-outline",
  "qk-button--danger-soft",
  "qk-button--danger-ghost",
  "qk-button--danger-text",
  "qk-button--danger-link",
  "qk-button--text",
  "qk-button--link",
  "qk-button--block",
  "qk-button--xs",
  "qk-button--sm",
  "qk-button--md",
  "qk-button--lg",
  "qk-button--xl",
  "qk-icon-button",
  "qk-icon-button--inline",
  "qk-icon-button--circle",
  "qk-icon-button--xs",
  "qk-icon-button--sm",
  "qk-icon-button--md",
  "qk-icon-button--lg",
  "qk-icon-button--xl",
  "qk-button__label",
  "qk-button__trailing",
  "qk-button__trailing--xs",
  "qk-button__trailing--sm",
  "qk-button__trailing--md",
  "qk-button__trailing--lg",
  "qk-button__trailing--xl",
  "qk-button__icon",
  "qk-button__icon--xs",
  "qk-button__icon--sm",
  "qk-button__icon--md",
  "qk-button__icon--lg",
  "qk-button__icon--xl",
  "qk-button__spinner"
]);

/**
 * Text commands and inline links keep their own decoration. Mix towards
 * the theme's reading color so pointer feedback also works on dark surfaces.
 * @param family - Semantic foreground shared with the other button variants.
 * @returns Color feedback without resizing the command on press.
 */
function quietCommand(family: string): string {
  const ink = `var(--qk-button-${family}-foreground)`;
  return [
    `border-0 bg-transparent text-qk-button-${family}-foreground`,
    `enabled:hover:[&:not(:active)]:[color:color-mix(in_srgb,${ink}_72%,var(--qk-color-text-primary))]`,
    `enabled:active:[color:color-mix(in_srgb,${ink}_42%,var(--qk-color-text-primary))]`
  ].join(" ");
}

/** UnoCSS shortcuts for the approved Button and IconButton anatomy. */
export const buttonShortcuts = [
  // The owner arranges rich content. Keyboard and disabled feedback remain shared.
  ["qk-button-content", [
    "min-w-0 border-0 p-0 bg-transparent text-inherit text-start cursor-pointer disabled:cursor-not-allowed disabled:text-qk-text-disabled",
    { font: "inherit", "-webkit-tap-highlight-color": "transparent" },
    "focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-qk-border-focus focus-visible:outline-offset-[-2px]"
  ], { layer: "qk-recipes" }],
  [
    "qk-button",
    [
      "inline-flex shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap border-solid font-qk-button-family tracking-qk-button transition-colors duration-qk-button-feedback ease-qk-button-feedback opacity-100 [&:disabled:not([aria-busy])]:cursor-not-allowed [&:disabled:not([aria-busy])]:text-qk-button-disabled-foreground aria-busy:cursor-progress disabled:opacity-100",
      {
        "font-weight": buttonVariableReferences.typography.fontWeight,
        "-webkit-tap-highlight-color": "transparent",
        outline: "0"
      }
    ],
    { layer: "qk-recipes" }
  ],
  ["qk-button--neutral-solid", "enabled:focus-visible:[background-color:var(--qk-button-neutral-solid-hover-background)] border-qk-button-width border-transparent bg-qk-button-neutral-solid-background text-qk-button-neutral-solid-foreground enabled:hover:opacity-100 enabled:active:opacity-100 enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-neutral-solid-hover-background)] enabled:active:[background-color:var(--qk-button-neutral-solid-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--neutral-outline", "enabled:focus-visible:[background-color:var(--qk-button-neutral-soft-background)] border-qk-button-width border-qk-button-neutral-border bg-transparent text-qk-button-neutral-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-neutral-soft-background)] enabled:active:[background-color:var(--qk-button-neutral-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--neutral-soft", "enabled:focus-visible:[background-color:var(--qk-button-neutral-soft-hover-background)] border-qk-button-width border-transparent bg-qk-button-neutral-soft-background text-qk-button-neutral-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-neutral-soft-hover-background)] enabled:active:[background-color:var(--qk-button-neutral-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--neutral-ghost", "enabled:focus-visible:[background-color:var(--qk-button-neutral-soft-background)] border-qk-button-width border-transparent bg-transparent text-qk-button-neutral-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-neutral-soft-background)] enabled:active:[background-color:var(--qk-button-neutral-soft-pressed-background)]", { layer: "qk-recipes" }],
  ["qk-button--neutral-text", quietCommand("neutral"), { layer: "qk-recipes" }],
  ["qk-button--neutral-link", quietCommand("neutral"), { layer: "qk-recipes" }],
  ["qk-button--primary-solid", "enabled:focus-visible:[background-color:var(--qk-button-primary-solid-hover-background)] border-qk-button-width border-transparent bg-qk-button-primary-solid-background text-qk-button-primary-solid-foreground enabled:hover:opacity-100 enabled:active:opacity-100 enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-primary-solid-hover-background)] enabled:active:[background-color:var(--qk-button-primary-solid-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--primary-outline", "enabled:focus-visible:[background-color:var(--qk-button-primary-soft-background)] border-qk-button-width border-qk-button-primary-border bg-transparent text-qk-button-primary-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-primary-soft-background)] enabled:active:[background-color:var(--qk-button-primary-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--primary-soft", "enabled:focus-visible:[background-color:var(--qk-button-primary-soft-hover-background)] border-qk-button-width border-transparent bg-qk-button-primary-soft-background text-qk-button-primary-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-primary-soft-hover-background)] enabled:active:[background-color:var(--qk-button-primary-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--primary-ghost", "enabled:focus-visible:[background-color:var(--qk-button-primary-soft-background)] border-qk-button-width border-transparent bg-transparent text-qk-button-primary-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-primary-soft-background)] enabled:active:[background-color:var(--qk-button-primary-soft-pressed-background)]", { layer: "qk-recipes" }],
  ["qk-button--primary-text", quietCommand("primary"), { layer: "qk-recipes" }],
  ["qk-button--primary-link", quietCommand("primary"), { layer: "qk-recipes" }],
  ["qk-button--info-solid", "enabled:focus-visible:[background-color:var(--qk-button-info-solid-hover-background)] border-qk-button-width border-transparent bg-qk-button-info-solid-background text-qk-button-info-solid-foreground enabled:hover:opacity-100 enabled:active:opacity-100 enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-info-solid-hover-background)] enabled:active:[background-color:var(--qk-button-info-solid-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--info-outline", "enabled:focus-visible:[background-color:var(--qk-button-info-soft-background)] border-qk-button-width border-qk-button-info-border bg-transparent text-qk-button-info-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-info-soft-background)] enabled:active:[background-color:var(--qk-button-info-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--info-soft", "enabled:focus-visible:[background-color:var(--qk-button-info-soft-hover-background)] border-qk-button-width border-transparent bg-qk-button-info-soft-background text-qk-button-info-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-info-soft-hover-background)] enabled:active:[background-color:var(--qk-button-info-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--info-ghost", "enabled:focus-visible:[background-color:var(--qk-button-info-soft-background)] border-qk-button-width border-transparent bg-transparent text-qk-button-info-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-info-soft-background)] enabled:active:[background-color:var(--qk-button-info-soft-pressed-background)]", { layer: "qk-recipes" }],
  ["qk-button--info-text", quietCommand("info"), { layer: "qk-recipes" }],
  ["qk-button--info-link", quietCommand("info"), { layer: "qk-recipes" }],
  ["qk-button--success-solid", "enabled:focus-visible:[background-color:var(--qk-button-success-solid-hover-background)] border-qk-button-width border-transparent bg-qk-button-success-solid-background text-qk-button-success-solid-foreground enabled:hover:opacity-100 enabled:active:opacity-100 enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-success-solid-hover-background)] enabled:active:[background-color:var(--qk-button-success-solid-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--success-outline", "enabled:focus-visible:[background-color:var(--qk-button-success-soft-background)] border-qk-button-width border-qk-button-success-border bg-transparent text-qk-button-success-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-success-soft-background)] enabled:active:[background-color:var(--qk-button-success-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--success-soft", "enabled:focus-visible:[background-color:var(--qk-button-success-soft-hover-background)] border-qk-button-width border-transparent bg-qk-button-success-soft-background text-qk-button-success-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-success-soft-hover-background)] enabled:active:[background-color:var(--qk-button-success-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--success-ghost", "enabled:focus-visible:[background-color:var(--qk-button-success-soft-background)] border-qk-button-width border-transparent bg-transparent text-qk-button-success-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-success-soft-background)] enabled:active:[background-color:var(--qk-button-success-soft-pressed-background)]", { layer: "qk-recipes" }],
  ["qk-button--success-text", quietCommand("success"), { layer: "qk-recipes" }],
  ["qk-button--success-link", quietCommand("success"), { layer: "qk-recipes" }],
  ["qk-button--warning-solid", "enabled:focus-visible:[background-color:var(--qk-button-warning-solid-hover-background)] border-qk-button-width border-transparent bg-qk-button-warning-solid-background text-qk-button-warning-solid-foreground enabled:hover:opacity-100 enabled:active:opacity-100 enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-warning-solid-hover-background)] enabled:active:[background-color:var(--qk-button-warning-solid-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--warning-outline", "enabled:focus-visible:[background-color:var(--qk-button-warning-soft-background)] border-qk-button-width border-qk-button-warning-border bg-transparent text-qk-button-warning-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-warning-soft-background)] enabled:active:[background-color:var(--qk-button-warning-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--warning-soft", "enabled:focus-visible:[background-color:var(--qk-button-warning-soft-hover-background)] border-qk-button-width border-transparent bg-qk-button-warning-soft-background text-qk-button-warning-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-warning-soft-hover-background)] enabled:active:[background-color:var(--qk-button-warning-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--warning-ghost", "enabled:focus-visible:[background-color:var(--qk-button-warning-soft-background)] border-qk-button-width border-transparent bg-transparent text-qk-button-warning-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-warning-soft-background)] enabled:active:[background-color:var(--qk-button-warning-soft-pressed-background)]", { layer: "qk-recipes" }],
  ["qk-button--warning-text", quietCommand("warning"), { layer: "qk-recipes" }],
  ["qk-button--warning-link", quietCommand("warning"), { layer: "qk-recipes" }],
  ["qk-button--danger-solid", "enabled:focus-visible:[background-color:var(--qk-button-danger-solid-hover-background)] border-qk-button-width border-transparent bg-qk-button-danger-solid-background text-qk-button-danger-solid-foreground enabled:hover:opacity-100 enabled:active:opacity-100 enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-danger-solid-hover-background)] enabled:active:[background-color:var(--qk-button-danger-solid-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--danger-outline", "enabled:focus-visible:[background-color:var(--qk-button-danger-soft-background)] border-qk-button-width border-qk-button-danger-border bg-transparent text-qk-button-danger-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-danger-soft-background)] enabled:active:[background-color:var(--qk-button-danger-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--danger-soft", "enabled:focus-visible:[background-color:var(--qk-button-danger-soft-hover-background)] border-qk-button-width border-transparent bg-qk-button-danger-soft-background text-qk-button-danger-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-danger-soft-hover-background)] enabled:active:[background-color:var(--qk-button-danger-soft-pressed-background)] [&:disabled:not([aria-busy])]:border-qk-button-disabled-border [&:disabled:not([aria-busy])]:bg-qk-button-disabled-background", { layer: "qk-recipes" }],
  ["qk-button--danger-ghost", "enabled:focus-visible:[background-color:var(--qk-button-danger-soft-background)] border-qk-button-width border-transparent bg-transparent text-qk-button-danger-foreground enabled:hover:[&:not(:active)]:[background-color:var(--qk-button-danger-soft-background)] enabled:active:[background-color:var(--qk-button-danger-soft-pressed-background)]", { layer: "qk-recipes" }],
  ["qk-button--danger-text", quietCommand("danger"), { layer: "qk-recipes" }],
  ["qk-button--danger-link", quietCommand("danger"), { layer: "qk-recipes" }],
  ["qk-button--text", "[&&]:px-0 no-underline", { layer: "qk-recipes" }],
  ["qk-button--link", "!h-[1lh] !px-0 rounded-none shadow-none underline decoration-1 underline-offset-3", { layer: "qk-recipes" }],
  ["qk-button--block", "w-full", { layer: "qk-recipes" }],
  ["qk-button--xs", "h-qk-button-xs gap-qk-button-xs-gap rounded-qk-button-xs px-qk-button-xs-inline text-qk-button-xs leading-qk-button-xs", { layer: "qk-recipes" }],
  ["qk-button--sm", "h-qk-button-sm gap-qk-button-sm-gap rounded-qk-button-sm px-qk-button-sm-inline text-qk-button-sm leading-qk-button-sm", { layer: "qk-recipes" }],
  ["qk-button--md", "h-qk-button-md gap-qk-button-md-gap rounded-qk-button-md px-qk-button-md-inline text-qk-button-md leading-qk-button-md", { layer: "qk-recipes" }],
  ["qk-button--lg", "h-qk-button-lg gap-qk-button-lg-gap rounded-qk-button-lg px-qk-button-lg-inline text-qk-button-lg leading-qk-button-lg", { layer: "qk-recipes" }],
  ["qk-button--xl", "h-qk-button-xl gap-qk-button-xl-gap rounded-qk-button-xl px-qk-button-xl-inline text-qk-button-xl leading-qk-button-xl", { layer: "qk-recipes" }],
  ["qk-icon-button", "p-0", { layer: "qk-recipes" }],
  // Only the transparent target extends beyond the icon. Keep nearby text selectable.
  ["qk-icon-button--inline", [
    "relative m-0 align-middle leading-none rounded-qk-control",
    "after:content-[''] after:absolute after:left-1/2 after:top-1/2 after:-translate-x-1/2 after:-translate-y-1/2",
    "after:size-[var(--qk-control-compact)]",
    "focus-visible:outline-solid focus-visible:outline-width-qk-focus focus-visible:outline-qk-border-focus focus-visible:outline-offset-2"
  ].join(" "), { layer: "qk-recipes" }],
  ["qk-icon-button--circle", "[&.qk-icon-button]:rounded-qk-pill", { layer: "qk-recipes" }],
  ["qk-icon-button--xs", "size-qk-button-xs rounded-qk-button-xs", { layer: "qk-recipes" }],
  ["qk-icon-button--sm", "size-qk-button-sm rounded-qk-button-sm", { layer: "qk-recipes" }],
  ["qk-icon-button--md", "size-qk-button-md rounded-qk-button-md", { layer: "qk-recipes" }],
  ["qk-icon-button--lg", "size-qk-button-lg rounded-qk-button-lg", { layer: "qk-recipes" }],
  ["qk-icon-button--xl", "size-qk-button-xl rounded-qk-button-xl", { layer: "qk-recipes" }],
  ["qk-button__label", "min-w-0", { layer: "qk-recipes" }],
  ["qk-button__trailing", "inline-flex shrink-0 items-center justify-center", { layer: "qk-recipes" }],
  ["qk-button__trailing--xs", "[&>svg]:size-qk-button-xs-icon", { layer: "qk-recipes" }],
  ["qk-button__trailing--sm", "[&>svg]:size-qk-button-sm-icon", { layer: "qk-recipes" }],
  ["qk-button__trailing--md", "[&>svg]:size-qk-button-md-icon", { layer: "qk-recipes" }],
  ["qk-button__trailing--lg", "[&>svg]:size-qk-button-lg-icon", { layer: "qk-recipes" }],
  ["qk-button__trailing--xl", "[&>svg]:size-qk-button-xl-icon", { layer: "qk-recipes" }],
  ["qk-button__icon", "inline-flex shrink-0 items-center justify-center [&>svg]:size-full", { layer: "qk-recipes" }],
  ["qk-button__icon--xs", "size-qk-button-xs-icon", { layer: "qk-recipes" }],
  ["qk-button__icon--sm", "size-qk-button-sm-icon", { layer: "qk-recipes" }],
  ["qk-button__icon--md", "size-qk-button-md-icon", { layer: "qk-recipes" }],
  ["qk-button__icon--lg", "size-qk-button-lg-icon", { layer: "qk-recipes" }],
  ["qk-button__icon--xl", "size-qk-button-xl-icon", { layer: "qk-recipes" }],
  ["qk-button__spinner", "size-full animate-spin", { layer: "qk-recipes" }]
] satisfies UserShortcuts;
