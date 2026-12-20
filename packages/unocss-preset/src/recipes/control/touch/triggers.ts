/** Standalone swatches keep their five optical sizes. Embedded controls use the owner's geometry. */
const outsideDenseControls = ":not(.qk-toolbar *,.qk-table *,.qk-media-player *)";
const square = ":is(.qk-color-picker__trigger,.qk-clipboard__trigger[data-icon-only])" + outsideDenseControls;
const label = ":is(.qk-clipboard__trigger:not([data-icon-only]),.qk-file-upload__trigger,.qk-file-upload__clear)" + outsideDenseControls;
const page = ".qk-pagination :is(.qk-pagination__trigger,.qk-pagination__item)";
const commandIcon = ":is(.qk-chat-composer__submit,.qk-media-player__controls) > .qk-button.qk-icon-button";
const carousel = ".qk-carousel .qk-carousel__nav";
const disclosure = ".qk-toolbar--mobile.qk-toolbar--horizontal:not(.qk-edit-bar *) .qk-toolbar__disclosure:has(.qk-toolbar__label)";
const actions = ".qk-control-group.qk-control-group--horizontal > .qk-button:not([hidden])";

/** Reserve space in flow before enlarging the pointer target so neighboring commands never share it. */
export const touchTriggerCss = `
  ${square} {
    --qk-trigger-face: var(--qk-control-size-height);
    -webkit-tap-highlight-color: transparent;
  }
  ${label}, ${page}, ${commandIcon}, ${carousel}, ${disclosure} {
    --qk-trigger-face: var(--qk-control-regular);
    min-height: var(--qk-trigger-face);
  }
  ${label} {
    min-width: var(--qk-control-touch-target);
    height: auto;
    padding-inline: var(--qk-space-surface-compact);
    overflow-wrap: anywhere;
  }
  .qk-clipboard__control .qk-clipboard__trigger:not([data-icon-only]),
  .qk-clipboard__control .qk-clipboard__input {
    --qk-trigger-face: max(var(--qk-control-regular),var(--qk-control-size-height));
    min-height: var(--qk-trigger-face);
  }
  .qk-file-upload .qk-file-upload__dropzone {
    min-height: calc(3 * var(--qk-control-comfortable));
    padding: var(--qk-space-surface-compact) var(--qk-space-surface);
  }
  /* Each page button already reserves space around its face for the touch target. */
  .qk-pagination .qk-pagination__controls { gap: 0; }
  /* Balance full page lists so a lone arrow doesn't spill onto the next line. */
  .qk-pagination__controls:has(> .qk-pagination__controls) {
    display: block;
    text-wrap: balance;
  }
  /* Firefox needs an inline box around the numbers to balance the button rows. */
  .qk-pagination .qk-pagination__controls > .qk-pagination__controls { display: inline; }
  ${page}, .qk-pagination .qk-pagination__ellipsis, .qk-pagination .qk-pagination__compact-label {
    display: inline-grid;
    vertical-align: middle;
  }
  .qk-pagination .qk-pagination__ellipsis { inline-size: var(--qk-control-touch-target); }
  ${page}, ${commandIcon}, ${carousel}, ${disclosure} {
    min-width: var(--qk-trigger-face);
    height: var(--qk-trigger-face);
  }
  ${commandIcon}, ${carousel} { width: var(--qk-trigger-face); }
  .qk-control-group > .qk-button:not(.qk-icon-button,[hidden]) {
    min-inline-size: var(--qk-control-touch-target);
    padding-inline: calc(var(--qk-button-side, var(--qk-space-surface)) - var(--qk-border-width-default));
    font-size: var(--qk-button-type, var(--qk-type-body-font-size));
  }
  /* Match the adjacent field's face. Reserve the extra tap space only across the row. */
  ${actions} {
    --qk-trigger-face: var(--qk-button-face);
    min-height: var(--qk-trigger-face);
  }
  ${square}, ${label}, ${page}, ${commandIcon}, ${actions}, ${disclosure} {
    position: relative;
    --qk-trigger-gap: max(0px,calc((var(--qk-control-touch-target) - var(--qk-trigger-face)) / 2));
    margin-block: var(--qk-trigger-gap);
  }
  ${square}, ${page}, ${commandIcon} { margin-inline: var(--qk-trigger-gap); }
  :is(${square}, ${label}, ${page}, ${commandIcon}, ${carousel}, ${actions}, ${disclosure})::after {
    content: "";
    position: absolute;
    inset: 50% auto auto 50%;
    transform: translate(-50%, -50%);
    inline-size: max(100%,var(--qk-control-touch-target));
    block-size: var(--qk-control-touch-target);
  }
`;
