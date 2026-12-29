/** Embedded controls own their available space. Inline commands keep their own text metrics. */
const standalone = ".qk-button:is(.qk-button--xs,.qk-button--sm,.qk-button--md,.qk-button--lg,.qk-button--xl,.qk-icon-button)"
  + ":not(.qk-button--link,.qk-button--text,.qk-button--block,.qk-icon-button--inline,.qk-attachment *,.qk-chat-message-list__latest *)"
  + `:not(.qk-toolbar *,.qk-table *,.qk-media-player *,.qk-tag *,.qk-control-group *,.qk-input *,
    .qk-picker__anchor *,.qk-hierarchy-picker__control *,.qk-carousel__nav,.qk-image-preview__close,
    .qk-horizontal-strip__previous,.qk-horizontal-strip__next,.qk-image-preview__previous,.qk-image-preview__next,
    .qk-action-sheet__cancel,.qk-file-upload__trigger,.qk-file-upload__clear,.qk-editable__action,
    .qk-alert__close,.qk-dialog__header *,.qk-drawer__header *,.qk-choice-picker__heading *,.qk-preset-picker__header *,
    .qk-task-panel__header *,.qk-toolbar__sheet-footer *,.qk-chat-composer *,.qk-date-input *,.qk-time-input *,.qk-combobox__control *)`;

/** Reserve the full tap row in layout. Only the central face paints the fill, border and focus ring. */
export const touchButtonCss = `
  .qk-badge > ${standalone} ~ .qk-badge__indicator--attached {
    --qk-anchor-inset: max(0px,calc((var(--qk-control-touch-target) - var(--qk-button-face)) / 2));
    top: var(--qk-anchor-inset);
  }
  .qk-badge > .qk-icon-button ~ .qk-badge__indicator--attached {
    inset-inline-end: calc(var(--qk-anchor-inset, 0px) - var(--qk-badge-height) / 2);
  }
  ${standalone} {
    --qk-button-hit-gap: max(0px,calc((var(--qk-control-touch-target) - var(--qk-button-face)) / 2));
    min-height: var(--qk-button-face);
    margin-block: var(--qk-button-hit-gap);
    padding-inline: calc(var(--qk-button-side, var(--qk-space-surface)) - var(--qk-border-width-default));
    border-radius: var(--qk-button-corner, var(--qk-radius-group));
    font-size: var(--qk-button-type, var(--qk-type-body-font-size));
    font-weight: var(--qk-type-control-font-weight);
  }
  :where(${standalone}) { position: relative; }
  /* Keep both icons in place when a translated action is wider than its entire row. */
  :is(${standalone},.qk-chat-composer__tools .qk-button,.qk-button--block):not(.qk-icon-button,.qk-button--link) {
    max-width: 100%;
    height: auto;
    white-space: normal;
    overflow-wrap: anywhere;
    padding-block: max(0px, calc((var(--qk-button-face) - 1lh) / 2 - var(--qk-border-width-default)));
  }
  ${standalone}.qk-icon-button {
    min-width: var(--qk-button-face);
    padding: 0;
    margin-inline: var(--qk-button-hit-gap);
  }
  ${standalone}.qk-icon-button--circle { border-radius: var(--qk-radius-pill); }
  .qk-icon-button--xs, .qk-button--xs {
    --qk-button-type: var(--qk-type-helper-font-size);
    --qk-button-side: var(--qk-space-surface-compact);
    --qk-button-corner: var(--qk-radius-control);
  }
  .qk-button--sm { --qk-button-side: calc((var(--qk-space-surface-compact) + var(--qk-space-surface)) / 2); }
  .qk-button--lg { --qk-button-side: calc(var(--qk-space-surface) + var(--qk-space-inline-tight)); }
  .qk-button--xl { --qk-button-side: var(--qk-space-group); }
  :is(.qk-button--lg,.qk-button--xl,.qk-icon-button--lg,.qk-icon-button--xl) {
    --qk-button-type: var(--qk-type-heading-font-size);
    --qk-button-corner: var(--qk-radius-overlay);
  }
  ${standalone}::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    inline-size: max(100%,var(--qk-control-touch-target));
    block-size: var(--qk-control-touch-target);
  }
  .qk-button.qk-button--block:not(.qk-icon-button,.qk-button--link,.qk-button--text) {
    font-size: var(--qk-type-heading-font-size);
    border-radius: var(--qk-radius-overlay);
  }
`;
