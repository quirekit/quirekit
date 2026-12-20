import { panelCloseCss } from "./panel-close";

/** Frame geometry shared by both adapters. Only the last region owns the bottom inset. */
export const panelSurfaceCss = panelCloseCss + `
/* Lazy content mounts in the open state. Animate its paint without moving the
   positioner or changing the pointer path between a trigger and its submenu. */
@media (prefers-reduced-motion: no-preference) {
  @keyframes qk-popup-enter { from { opacity: 0; } to { opacity: 1; } }
  :is(.qk-menu,.qk-select__content,.qk-combobox__content,.qk-popover__content,
      .qk-hover-card__content,.qk-color-picker__content,.qk-hierarchy-picker__popup,
      .qk-tooltip__content)[data-state=open],
  .qk-color-picker__editor-panel, .qk-color-picker__editor.qk-layout-color-menu {
    animation: qk-popup-enter var(--qk-motion-overlay-duration) var(--qk-motion-enter-easing);
  }
  .qk-menu[data-qk-submenu-content][data-state=open], .qk-tooltip__content[data-state=open] {
    animation-duration: var(--qk-motion-feedback-duration);
  }
}
@media (prefers-reduced-motion: reduce) {
  :is(.qk-menu,.qk-select__content,.qk-combobox__content,.qk-popover__content,
      .qk-hover-card__content,.qk-color-picker__content,.qk-hierarchy-picker__popup)[data-state] {
    transition: none;
  }
}
/* Dark overlays and subtle fills share a tone on the page. Raise nested controls one level. */
@scope ([data-qk-scheme="dark"]) to ([data-qk-scheme="light"]) {
  :is(.qk-dialog__content,.qk-drawer__content) {
    --qk-color-surface-subtle: var(--qk-color-surface-pressed);
    --qk-button-neutral-soft-background: var(--qk-color-surface-pressed);
    --qk-button-neutral-soft-hover-background: color-mix(in srgb, var(--qk-color-surface-pressed) 70%, var(--qk-color-border-strong));
    --qk-button-neutral-soft-pressed-background: var(--qk-color-surface-hover);
  }
}
/* The scroll body owns the full gap between the last option and the fixed actions. */
.qk-drawer__content--bottom > :is(.qk-drawer__header:not(:has(.qk-drawer__grabber)),.qk-choice-picker__header,.qk-preset-picker__header) {
  padding-top: var(--qk-space-overlay-section);
}
.qk-drawer__content--bottom > .qk-drawer__body {
  padding-block: var(--qk-space-overlay-section) max(var(--qk-space-overlay-section),env(safe-area-inset-bottom,0px));
}
.qk-drawer__content--bottom > .qk-drawer__body:has(+ .qk-drawer__footer) {
  padding-bottom: var(--qk-space-overlay-section);
}
.qk-drawer__content--bottom > .qk-drawer__footer {
  padding-block: 0 max(var(--qk-space-overlay-section),env(safe-area-inset-bottom,0px));
}
/* Content keeps its reading axis on both mouse and touch surfaces. */
:is(.qk-file-upload__dropzone,.qk-listbox__empty):not([hidden]) {
  padding-block: var(--qk-space-surface);
}
.qk-listbox__empty:not([hidden]) { padding-inline: var(--qk-space-group); }
:is(.qk-html-sandbox__placeholder,.qk-html-sandbox__gate,.qk-prose-container__header,
    .qk-fieldset--outline):not([hidden]) {
  padding-block: var(--qk-space-surface-compact);
}
:is(.qk-color-picker__editor,.qk-color-picker__palette):not([hidden]) {
  padding-block: var(--qk-space-overlay-section);
}

.qk-card.qk-card--comfortable,
:is(.qk-alert,.qk-tabs__content[data-orientation=horizontal],
    .qk-chat-message-list__content,.qk-result--sm,.qk-empty-state--sm):not([hidden]) {
  padding-block: var(--qk-space-surface-compact);
}
.qk-card.qk-card--compact,
:is(.qk-inspector__header,.qk-inspector__footer,.qk-html-sandbox__toolbar,.qk-chat-composer__surface):not([hidden]) {
  padding-block: calc(var(--qk-space-surface) / 2);
}
.qk-card.qk-card--comfortable { row-gap: var(--qk-space-surface-compact); }
.qk-card.qk-card--compact { row-gap: calc(var(--qk-space-surface) / 2); }
:is(.qk-result--md,.qk-empty-state--md,.qk-table__empty):not([hidden]) {
  padding-block: var(--qk-space-surface);
  row-gap: var(--qk-space-surface-compact);
}
.qk-table :is(.qk-table__heading,.qk-table__cell) {
  padding-block: max(var(--qk-space-inline-tight),calc(var(--qk-table-cell-padding,var(--qk-table-padding)) - var(--qk-space-inline-tight)));
}
@media (pointer: coarse), (max-width: 40rem) {
  :is(.qk-dialog__content,.qk-drawer__content:not(.qk-drawer__content--bottom)) > :is(.qk-dialog__header,.qk-drawer__header) {
    padding-top: var(--qk-space-overlay-section);
  }
  :is(.qk-dialog__content,.qk-drawer__content:not(.qk-drawer__content--bottom)) > :is(.qk-dialog__body,.qk-drawer__body) {
    padding-block: var(--qk-space-overlay-section);
  }
  :is(.qk-dialog__content,.qk-drawer__content:not(.qk-drawer__content--bottom)) > :is(.qk-dialog__footer,.qk-drawer__footer) {
    padding-block: 0 var(--qk-space-overlay-section);
  }
  /* Adjacent fields and buttons already reserve transparent space for their touch targets. */
  :is(.qk-dialog__content,.qk-drawer__content) > :is(.qk-dialog__body,.qk-drawer__body):has(+ :is(.qk-dialog__footer,.qk-drawer__footer) > .qk-button:not(.qk-button--block)) {
    padding-bottom: var(--qk-space-overlay-compact);
  }
}
/* Keep field groups visually subordinate to the title on every task surface. */
:is(.qk-dialog__body,.qk-drawer__body,.qk-floating-panel,.qk-task-panel__body) .qk-fieldset__legend-label {
  font-size: var(--qk-type-compact-font-size);
  line-height: var(--qk-type-compact-line-height);
}
:is(.qk-dialog__body,.qk-drawer__body,.qk-floating-panel,.qk-task-panel__body) .qk-fieldset--outline {
  padding: var(--qk-space-group);
  border-radius: var(--qk-radius-control);
}
/* Editor workspaces keep the title and commit row on screen. The inner editor owns scrolling. */
@media (max-width: 720px), (max-height: 500px) and (pointer: coarse) {
  .qk-dialog__positioner:has(> .qk-dialog__content--max) {
    padding: 0;
    top: var(--qk-visible-top, 0px);
    bottom: auto;
    height: var(--qk-visible-height, 100dvh);
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  }
  .qk-dialog__positioner > .qk-dialog__content--max {
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    padding: env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);
    border-radius: 0;
  }
  .qk-dialog__content.qk-dialog__content--max > .qk-dialog__header,
  .qk-dialog__content.qk-dialog__content--max > .qk-dialog__footer {
    align-items: center;
    padding: var(--qk-space-inline) var(--qk-space-surface-compact);
  }
  .qk-dialog__content--max > .qk-dialog__header {
    box-sizing: border-box;
    min-height: var(--qk-control-touch-target);
    border-bottom: 1px solid var(--qk-color-border-subtle);
  }
  .qk-dialog__content--max > .qk-dialog__footer { border-top: 1px solid var(--qk-color-border-subtle); }
  .qk-dialog__positioner > .qk-dialog__content.qk-dialog__content--max > .qk-dialog__body {
    min-width: 0;
    padding: 0;
  }
}
.qk-drawer__content--bottom > :is(.qk-choice-picker__header,.qk-preset-picker__header,.qk-task-panel__header,.qk-picker__sheet-header) {
  padding-left: max(var(--qk-space-overlay-panel),env(safe-area-inset-left,0px));
  padding-right: max(var(--qk-space-overlay-panel),env(safe-area-inset-right,0px));
}
:is(.qk-drawer__header,.qk-dialog__header,.qk-choice-picker__header,.qk-preset-picker__header) {
  --qk-title-line: calc(var(--qk-type-heading-font-size) * var(--qk-type-heading-line-height));
}
.qk-drawer__header:has(.qk-action-sheet__cancel) {
  align-items: flex-start;
  gap: var(--qk-space-inline);
}
/* A long action-sheet title can run beneath the central drag target. */
.qk-drawer__header:has(.qk-action-sheet__cancel):has(.qk-drawer__grabber) {
  padding-block-start: var(--qk-control-touch-target);
}
.qk-drawer__header:has(.qk-action-sheet__cancel) .qk-drawer__grabber {
  padding-top: 0;
  align-content: center;
}
.qk-drawer__header .qk-action-sheet__cancel,
.qk-task__header > .qk-panel-back {
  margin-block: calc((var(--qk-title-line) - var(--qk-control-touch-target)) / 2);
}
.qk-drawer__header .qk-action-sheet__cancel {
  padding-inline: var(--qk-space-surface-compact);
  font-size: var(--qk-type-body-font-size);
}
/* Leading navigation shares the title line. The description stays on the body axis. */
.qk-dialog__title-row { display: flex; align-items: center; gap: var(--qk-space-inline); min-width: 0; }
.qk-dialog__title-row > button {
  flex: none;
  width: var(--qk-control-touch-target);
  height: var(--qk-control-touch-target);
  margin-block: calc((var(--qk-title-line) - var(--qk-control-touch-target)) / 2);
  margin-inline-start: calc((var(--qk-control-icon) - var(--qk-control-touch-target)) / 2 - 2px);
}
/* Mirror the close icon's optical inset without shrinking the back target. */
.qk-task-panel__header > .qk-panel-back {
  margin-inline-start: calc((var(--qk-control-icon) - var(--qk-control-default)) / 2 - 2px);
}
:is(.qk-task-panel__header--bottom,.qk-task__header) > .qk-panel-back {
  min-width: var(--qk-control-touch-target);
  min-height: var(--qk-control-touch-target);
  margin-inline-start: calc((var(--qk-control-icon) - var(--qk-control-touch-target)) / 2 - 2px);
}
/* Align the first glyph with the heading. Only the hover area extends into the gutter. */
.qk-drawer__body--bottom:has(.qk-action-sheet,.qk-action-directory),
.qk-task-panel__header--bottom + .qk-drawer__body {
  padding-top: var(--qk-space-inline);
}
.qk-drawer__body--bottom .qk-action-sheet { gap: var(--qk-space-surface-compact); }
.qk-action-sheet__group:has(.qk-action-directory__actions--grid) > .qk-action-sheet__group-label { padding-inline: 0; }
.qk-action-sheet .qk-action-sheet__group:not(:has(.qk-action-directory__actions--grid)) {
  margin-inline: calc(var(--qk-space-surface) / -2);
}
.qk-action-sheet__action:has(.qk-action-sheet__description) > .qk-action-sheet__icon {
  align-self: flex-start;
  margin-block-start: max(0px,calc((var(--qk-type-body-font-size) * var(--qk-type-body-line-height) - var(--qk-action-icon-size)) / 2));
}
/* The menu indicator belongs to the first line, even with multi-line help. */
.qk-action-menu__item:has(.qk-action-menu__description) > .qk-menu__indicator {
  align-self: flex-start;
  margin-block-start: calc((1lh - var(--qk-menu-icon-size)) / 2);
}
@media (pointer: fine) {
  .qk-choice-picker__surface--desktop { --qk-choice-row-height: var(--qk-control-comfortable); }
}
.qk-drawer__content--bottom > .qk-drawer__body:has(.qk-choice-picker__options,.qk-preset-picker__options) {
  padding-left: max(var(--qk-space-overlay-compact),env(safe-area-inset-left,0px));
  padding-right: max(var(--qk-space-overlay-compact),env(safe-area-inset-right,0px));
}
/* Align the preview and its caption with the heading, accounting for the gallery selection border. */
.qk-preset-picker__options .qk-preset-gallery__item:not(.qk-preset-gallery__item--icon) {
  padding-inline: calc(var(--qk-space-overlay-compact) - var(--qk-border-width-default));
}
.qk-choice-picker__actions > .qk-button:last-child,
.qk-preset-picker__actions > .qk-button:last-child {
  flex-shrink: 1;
  height: auto;
  min-height: var(--qk-control-default);
  white-space: normal;
  overflow-wrap: anywhere;
}
:is(.qk-choice-picker__status,.qk-preset-picker__status) { overflow-wrap: anywhere; }
/* A translated two-action form can wrap inside either button without orphaning Cancel. */
:is(.qk-dialog__footer,.qk-drawer__footer):has(> .qk-button:first-child + .qk-button:last-child) {
  flex-wrap: nowrap;
}
:is(.qk-dialog__footer,.qk-drawer__footer):has(> .qk-button:first-child + .qk-button:last-child) > .qk-button:first-child {
  max-width: 40%;
}
:is(.qk-dialog__footer,.qk-drawer__footer) > .qk-button:first-child + .qk-button:last-child {
  min-width: var(--qk-footer-action-min,0px);
  flex-shrink: 1;
}
`;
