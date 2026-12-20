import type { UserShortcuts } from "@unocss/core";
import { calendarDensityShortcuts } from "../calendar/density";

/** Popup composition keeps Calendar's own inset and the independent panel density. */
export const datePickerShortcuts = [
  ["qk-date-picker__trigger", "inline-flex shrink-0", { layer: "qk-recipes" }],
  ["qk-date-picker__panel", [{
    "--qk-popover-padding": "0px",
    "--qk-popover-shadow": "var(--qk-elevation-overlay)",
    width: "calc(var(--qk-calendar-cell-size) * 7 + var(--qk-space-overlay-compact) * 2)",
    "max-width": "calc(100vw - var(--qk-space-overlay-compact) * 2)"
  }], { layer: "qk-recipes" }],
  ["qk-picker__anchor", "min-w-0 max-w-full [&_button]:border-0 [&_button:focus-visible]:border-0 [&_button]:[outline:none] [&_button:focus-visible]:[outline:none] [&_button]:[box-shadow:none] [&_button:focus-visible]:[box-shadow:none]", { layer: "qk-recipes" }],
  // Without typing the whole control is one opening target, including its padding and mark.
  ["qk-picker__anchor--select", "[&_[data-picker-value]]:cursor-pointer [&_.qk-date-input\\_\\_control]:cursor-pointer [&_.qk-time-input\\_\\_control]:cursor-pointer", { layer: "qk-recipes" }],
  ["qk-picker__value", ["self-stretch rounded-qk-control bg-transparent p-0 m-0 text-start text-inherit select-none cursor-default outline-none [&[data-endpoint]:focus-visible]:bg-qk-action-soft [&[data-endpoint]:focus-visible]:text-qk-action-text", { appearance: "none", border: "0", font: "inherit", "letter-spacing": "inherit" }], { layer: "qk-recipes" }],
  ["qk-picker__icon", ["inline-flex shrink-0 items-center justify-center text-qk-text-secondary", { width: "20px" }], { layer: "qk-recipes" }],
  ["qk-picker__sheet", [{ "max-height": "calc(100dvh - max(16px, env(safe-area-inset-top, 0px)))", "grid-template-rows": "auto minmax(0, 1fr)" }], { layer: "qk-recipes" }],
  ["qk-picker__sheet-header", "flex min-h-[calc(var(--qk-control-touch-target)+var(--qk-space-inline))] items-center justify-between gap-qk-inline px-qk-overlay-panel pt-qk-inline", { layer: "qk-recipes" }],
  ["qk-picker__close", "qk-drawer__close-trigger qk-drawer__close-trigger--touch", { layer: "qk-recipes" }],
  ["qk-picker__sheet-body", ["min-h-0 overflow-y-auto overscroll-contain [&_.qk-calendar]:max-w-full [&_.qk-calendar]:p-0 [&_.qk-calendar\\_\\_day]:w-full [&_.qk-calendar\\_\\_periods]:w-full [&_.qk-calendar]:[--qk-calendar-cell-size:var(--qk-control-touch-target)] [&_.qk-calendar]:[--qk-calendar-mark-size:var(--qk-control-large)] [&_.qk-calendar\\_\\_month]:w-full [&_.qk-time-picker\\_\\_columns]:w-full [&_.qk-time-picker\\_\\_body]:max-h-none [&_.qk-time-picker\\_\\_footer_button]:min-h-[var(--qk-control-touch-target)]", {
    width: "100%", "max-width": "100%", "max-height": "none", padding: "var(--qk-space-inline) max(var(--qk-picker-gutter),env(safe-area-inset-right,0px)) max(var(--qk-space-overlay-section),env(safe-area-inset-bottom,0px)) max(var(--qk-picker-gutter),env(safe-area-inset-left,0px))",
    // A full-width sheet reserves seven touch columns before spending the remaining width on margins.
    "--qk-picker-gutter": "clamp(var(--qk-space-inline), 50vw - 3.5 * var(--qk-control-touch-target), var(--qk-space-overlay-panel))",
    "--qk-calendar-cell-size": "var(--qk-control-touch-target)"
  }], { layer: "qk-recipes" }],
  ["qk-picker__range-editors", "grid grid-cols-2 items-start gap-qk-group min-h-0 overflow-y-auto overscroll-contain [&>section]:min-w-0 [&>section]:grid [&>section]:gap-2", { layer: "qk-recipes" }],
  ["qk-picker__endpoint-title", "m-0 text-qk-control font-medium text-qk-text-secondary", { layer: "qk-recipes" }],
  ["qk-picker__range-panel", [{ width: "max-content" }], { layer: "qk-recipes" }],
  ...calendarDensityShortcuts("qk-date-picker__panel")
] satisfies UserShortcuts;
/** Public recipe discovery for static CSS and the token atlas. */
export const datePickerRecipeCatalog = Object.freeze(datePickerShortcuts.map(shortcut => shortcut[0]));
