import type { StaticShortcut } from "@unocss/core";
import { timeRangePickerShortcuts } from "../time-range-picker/time-range-picker";
/** Date/time tabs reuse bounded panel geometry, preserving separate calendar density. */
export const dateTimePickerShortcuts: StaticShortcut[] = [
  ...timeRangePickerShortcuts.filter(([name]) => name.endsWith("__tabs"))
    .map<StaticShortcut>(([name, value, meta]) => [name.replace("qk-time-range-picker", "qk-date-time-picker"), value, meta ?? { layer: "qk-recipes" }]),
  ["qk-date-time-picker__panel", [{ width: "max-content" }], { layer: "qk-recipes" }],
  ["qk-date-time-picker__desktop", "flex min-h-0 items-stretch gap-qk-overlay-panel overflow-y-auto overscroll-contain", { layer: "qk-recipes" }],
  ["qk-date-time-picker__year", [{ "min-width": "4ch" }], { layer: "qk-recipes" }],
  ["qk-date-time-picker__space", [{ "white-space": "pre" }], { layer: "qk-recipes" }],
  ["qk-date-time-picker__calendar", "min-h-0 overflow-y-auto flex justify-center [&>[data-scope=date-picker]]:p-0", { layer: "qk-recipes" }]
];
/** CSS emission and token discovery consume the same recipe inventory. */
export const dateTimePickerRecipeCatalog = Object.freeze(dateTimePickerShortcuts.map(shortcut => shortcut[0]));

/** Field wrapping and shared panel geometry for combined calendar and clock pickers. */
export const dateTimeFieldCss = `
.qk-popover__content.qk-time-picker__panel { padding-top: var(--qk-space-overlay-compact); }
/* A sequential desktop editor has no tab row. Only the sheet needs a second track. */
.qk-date-time-range-picker__editor:has(> .qk-date-time-picker__desktop:only-child) {
  grid-template-rows: minmax(0, 1fr);
}
/* Align the clock headings with month navigation and its seven options with the weekday and weeks. */
.qk-date-time-picker__desktop { --qk-picker-row: var(--qk-control-regular); }
.qk-date-time-picker__desktop:has(.qk-calendar--compact) { --qk-picker-row: var(--qk-control-default); }
.qk-date-time-picker__desktop .qk-calendar__view { row-gap: 0; }
.qk-time-picker__columns--calendar .qk-time-picker__column {
  grid-template-rows: var(--qk-picker-row) minmax(0, 1fr);
  row-gap: 0;
}
.qk-time-picker__columns--calendar .qk-time-picker__option[data-part=item] { min-height: var(--qk-picker-row); }
.qk-picker__sheet-body .qk-time-picker__list[data-part=content] {
  --qk-control-size-height: var(--qk-control-touch-target);
  height: calc(var(--qk-control-touch-target) * 5);
  max-height: none;
}
@media (max-height: 560px) {
  .qk-picker__sheet-body .qk-time-picker__list[data-part=content] { height: calc(var(--qk-control-touch-target) * 4); }
}
.qk-date-input__control:has(> .qk-date-input__segments .qk-date-time-picker__year) {
  flex-wrap: wrap;
  row-gap: 0;
  min-height: var(--qk-control-size-height);
  height: auto;
}
.qk-date-input__control > .qk-date-input__segments:has(.qk-date-time-picker__year) {
  min-width: max-content;
  min-height: calc(var(--qk-control-size-height) - 2 * var(--qk-border-width-default));
}
.qk-date-input__control:has(.qk-date-time-picker__year) > .qk-date-input__actions,
.qk-date-time-range-picker__endpoint-row > .qk-date-time-range-picker__actions {
  margin-inline-start: auto;
}
`;
