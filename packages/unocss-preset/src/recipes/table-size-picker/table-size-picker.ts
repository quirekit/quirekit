import type { UserShortcuts } from "@unocss/core";

/** Public anatomy of the shared table dimension picker. */
export const tableSizePickerRecipeCatalog = Object.freeze(["qk-table-size-picker", "qk-table-size-picker__size", "qk-table-size-picker__grid", "qk-table-size-picker__row", "qk-table-size-picker__cell", "qk-table-size-picker__form", "qk-table-size-picker__actions", "qk-table-size-picker__error"]);

/** Semantic grid, field and state styles shared by every editor. */
export const tableSizePickerShortcuts = [
  ["qk-table-size-picker", "grid [--qk-table-grid-cell:var(--qk-control-icon-large)] w-[calc(10*var(--qk-table-grid-cell))] max-w-full gap-qk-inline text-qk-text-primary text-qk-compact leading-qk-compact", { layer: "qk-recipes" }],
  ["qk-table-size-picker__size", "m-0 min-h-5 text-center font-medium", { layer: "qk-recipes" }],
  ["qk-table-size-picker__grid", "grid", { layer: "qk-recipes" }],
  ["qk-table-size-picker__row", "grid grid-cols-10", { layer: "qk-recipes" }],
  // Inset the visible edge without leaving gaps in the pointer hit grid.
  ["qk-table-size-picker__cell", [
    "relative box-border w-full min-w-0 aspect-square p-0 appearance-none border-0 bg-transparent cursor-pointer [outline:none]",
    "after:content-[''] after:absolute after:inset-[2px] after:rounded-[2px] after:border after:border-solid after:border-qk-border-default",
    "data-[highlighted]:after:border-qk-action-primary",
    "data-[focus-visible]:outline-solid data-[focus-visible]:outline-2 data-[focus-visible]:outline-qk-border-focus data-[focus-visible]:outline-offset-[-2px]",
    "disabled:opacity-50 disabled:cursor-not-allowed"
  ].join(" "), { layer: "qk-recipes" }],
  ["qk-table-size-picker__form", "grid grid-cols-2 gap-qk-inline", { layer: "qk-recipes" }],
  ["qk-table-size-picker__actions", "col-span-full flex flex-wrap justify-end gap-qk-inline", { layer: "qk-recipes" }],
  ["qk-table-size-picker__error", "m-0 text-qk-danger-foreground text-qk-helper", { layer: "qk-recipes" }],
] satisfies UserShortcuts;
