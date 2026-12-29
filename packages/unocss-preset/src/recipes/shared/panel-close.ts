// Drawer also exposes CloseTrigger for footer commands. Only the header owns the icon treatment.
const close = `:is(.qk-panel-close, .qk-dialog__close-trigger, .qk-drawer__header-actions > .qk-drawer__close-trigger,
  .qk-picker__close, .qk-popover__close-trigger, .qk-image-preview__close)`;

/** Align the visible cross with the content edge independently of the hit area. */
export const panelCloseCss = `
${close} {
  /* Account for the transparent ends of the icon strokes. */
  margin-inline-end: -2px;
  z-index: 1;
}
${close}:not(.qk-popover__close-trigger) {
  position: relative;
  padding: 0;
  width: auto;
  height: auto;
}
:is(.qk-choice-picker__heading,.qk-preset-picker__header) > .qk-panel-close,
:is(.qk-dialog__header-actions,.qk-drawer__header-actions) > :is(.qk-dialog__close-trigger,.qk-drawer__close-trigger):only-child {
  align-self: flex-start;
  margin-block-start: calc((var(--qk-title-line) - var(--qk-control-icon)) / 2);
}
.qk-panel-close.qk-popover__close-trigger {
  margin-block-start: calc((var(--qk-popover-title-font-size) * var(--qk-popover-title-line-height) - var(--qk-control-icon)) / 2);
}
.qk-drawer__content--bottom ${close}, .qk-picker__close, .qk-image-preview__close {
  --qk-close-target: var(--qk-control-touch-target);
}
@media (pointer: coarse), (max-width: 40rem) {
  ${close} { --qk-close-target: var(--qk-control-touch-target); }
  .qk-floating-panel__header { min-height: var(--qk-control-touch-target); }
}
/* Reserve room for the inward half of the target only when another action precedes it. */
:is(.qk-dialog__header-actions,.qk-drawer__header-actions) > :is(.qk-dialog__close-trigger,.qk-drawer__close-trigger):not(:only-child) {
  margin-inline-start: calc((var(--qk-close-target, var(--qk-control-default)) - var(--qk-control-icon)) / 2);
}
${close}::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: var(--qk-close-target, var(--qk-control-default));
  height: var(--qk-close-target, var(--qk-control-default));
}
/* Compact headers have a 12px gutter. Expand inward so they never scroll horizontally. */
.qk-dialog__content--max .qk-dialog__close-trigger::after,
.qk-toast__close-trigger.qk-panel-close::after,
.qk-floating-panel__header > .qk-panel-close::after,
.qk-image-preview__header > .qk-image-preview__close::after {
  inset-inline-start: auto;
  inset-inline-end: max(calc((100% - var(--qk-close-target, var(--qk-control-default))) / 2), calc(2px - var(--qk-space-surface-compact)));
  transform: translateY(-50%);
}
`;
