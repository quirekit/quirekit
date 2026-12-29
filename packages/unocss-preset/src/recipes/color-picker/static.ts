/** Keep the format readable and the channel order stable in a narrow inline editor or popover. */
export const colorPickerLayoutCss = `
.qk-color-picker__inputs .qk-input-number { --qk-field-inset: var(--qk-space-inline-tight); }
/* The drawer already supplies safe-area insets. Keep one row per preset family. */
.qk-layout-color-sheet :is(.qk-color-picker__palette,.qk-color-picker__editor) { padding: 0; }
/* Give space to the keyboard by shrinking the color plane before scrolling a focused field. */
.qk-layout-color-sheet .qk-drawer__body:has(.qk-color-picker__editor),
.qk-layout-color-sheet .qk-drawer__body > :has(> .qk-color-picker__editor),
.qk-layout-color-sheet .qk-color-picker__editor {
  display: flex;
  flex-direction: column;
  flex-shrink: 1;
  min-height: 0;
}
.qk-layout-color-sheet .qk-color-picker__area { min-height: var(--qk-control-touch-target); }
.qk-layout-color-sheet .qk-color-picker__palette :is(.qk-color-picker__reset,.qk-color-picker__more) {
  width: 100%;
  margin-inline: 0;
  padding-inline: 0;
  min-height: var(--qk-control-touch-target);
}
.qk-layout-color-sheet .qk-color-picker__palette :is(.qk-color-picker__palette-grid,.qk-color-picker__recent-grid) {
  grid-template-columns: repeat(var(--qk-color-picker-columns,10),minmax(0,1fr));
  max-width: calc(var(--qk-color-picker-columns,10) * var(--qk-control-touch-target));
  gap: 0;
}
.qk-layout-color-sheet .qk-color-picker__palette .qk-color-picker__swatch-trigger {
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  padding: 3px;
}
.qk-layout-color-sheet .qk-color-picker__palette .qk-color-picker__swatch-trigger[data-state=checked] { padding: 5px; }
/* Keep the rounded mark inside a rectangular hit target, including the selected border. */
.qk-layout-color-sheet .qk-color-picker__swatch-trigger::before {
  content: "";
  position: absolute;
  inset: 0;
}
.qk-layout-color-sheet .qk-color-picker__swatch-trigger[data-state=checked]::before {
  inset: calc(-1 * var(--qk-border-width-default));
}
.qk-task-panel__header--bottom .qk-color-picker__back {
  min-height: var(--qk-control-touch-target);
  margin-inline-start: calc(-1 * var(--qk-space-inline));
}
/* HEX needs one value field. Reserve a separate row only for three channels or a very narrow host. */
@container qk-color-editor (width < 20rem) {
  .qk-color-picker__editor .qk-color-picker__inputs:has(.qk-color-picker__channel-inputs) {
    grid-template-columns: minmax(0,1fr) 3.5rem;
  }
  .qk-color-picker__inputs:has(.qk-color-picker__channel-inputs) > :first-child { grid-column: 1 / -1; }
  .qk-color-picker__inputs--without-alpha:has(.qk-color-picker__channel-inputs) > :last-child { grid-column: 1 / -1; }
}
@container qk-color-editor (width < 15rem) {
  .qk-color-picker__editor .qk-color-picker__inputs:not(.qk-color-picker__inputs--without-alpha) {
    grid-template-columns: minmax(0,1fr) 3.5rem;
  }
  .qk-color-picker__inputs:not(.qk-color-picker__inputs--without-alpha) > :first-child { grid-column: 1 / -1; }
}
@container qk-color-editor (width < 12rem) {
  .qk-color-picker__inputs > * { grid-column: 1 / -1; }
}
@media (pointer: coarse), (max-width: 40rem) {
  .qk-color-picker__swatches .qk-color-picker__palette-grid { gap: 0; max-width: none; }
  .qk-color-picker__swatches .qk-color-picker__swatch-trigger { width: 32px; height: 32px; padding: 4px; }
  .qk-color-picker__swatches .qk-color-picker__swatch-trigger[data-state=checked] { padding: 6px; }
  /* Short custom rows also need room for the current color and the precision editor action. */
  .qk-color-picker__content, .qk-color-picker__content > .qk-color-picker__palette {
    min-width: min(10rem,calc(100vw - 16px));
  }
  .qk-color-picker__content > .qk-color-picker__palette {
    max-height: min(var(--available-height,100dvh),calc(100dvh - 16px));
    grid-auto-rows: max-content;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .qk-color-picker__editor .qk-color-picker__eye-dropper {
    width: var(--qk-control-touch-target);
    height: var(--qk-control-touch-target);
  }
  .qk-color-picker__editor .qk-color-picker__input {
    min-height: var(--qk-control-touch-target);
    font-size: max(1rem,var(--qk-type-body-font-size));
  }
  /* The format selector and the value input share a row and the same visible height. */
  .qk-layout-color-sheet .qk-color-picker__inputs .qk-select__trigger {
    --qk-field-face: var(--qk-control-touch-target);
  }
  .qk-color-picker__palette :is(.qk-color-picker__more,.qk-color-picker__reset),
  .qk-color-picker__editor .qk-color-picker__back { min-height: var(--qk-control-touch-target); }
  .qk-color-picker__palette :is(.qk-color-picker__palette-grid,.qk-color-picker__recent-grid) {
    grid-template-columns: repeat(auto-fill,minmax(min(100%,var(--qk-swatch-target,24px)),1fr));
    max-width: calc(var(--qk-color-picker-columns,10) * var(--qk-swatch-target,26px));
    gap: 0;
  }
  .qk-color-picker__palette .qk-color-picker__swatch-trigger {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
    padding: 3px;
  }
  .qk-color-picker__palette .qk-color-picker__swatch-trigger[data-state=checked] { padding: 5px; }
  /* Split the standard ten-color row into two groups of five when ten hits won't fit. */
  @container qk-palette (200px <= width < 240px) {
    .qk-color-picker__section { --qk-swatch-target: 40px; }
  }
}
`;

/** Color Picker 跨 anatomy 约束与窄屏面板切换所需的静态 CSS。 */
export const colorPickerStaticCss = [
  // The fixed secondary positioner never contributes to the first layer's measurement.
  ".qk-color-picker__content>.qk-color-picker__palette{--qk-color-picker-palette-width:calc(var(--qk-color-picker-columns,10) * 26px - 6px + var(--qk-space-surface) + var(--qk-space-surface));max-width:100%;background:var(--qk-color-surface-overlay);border-radius:var(--qk-radius-overlay);box-shadow:var(--qk-elevation-overlay)}",
  ".qk-color-picker__swatch-trigger:focus-visible{transform:scale(0.85)}",
  ".qk-color-picker__reset:focus-visible,.qk-color-picker__more:focus-visible{background-color:var(--qk-color-surface-hover)}",
  // Inline editors replace the palette. Only the side panel already has a visible palette.
  ".qk-color-picker__editor-panel .qk-color-picker__editor-header{display:none!important}",
  "@media (max-width: 640px){",
  // Capture the space around the trigger before the nested positioner replaces --available-height.
  ".qk-color-picker__content--editor{width:min(304px,calc(100vw - 16px))!important;--qk-color-picker-editor-height:min(var(--available-height,100dvh),calc(100dvh - 16px))}",
  ".qk-color-picker__content--editor .qk-color-picker__palette{display:none!important}",
  ".qk-color-picker__content--editor .qk-color-picker__editor-positioner{position:static!important;transform:none!important;min-width:0!important}",
  ".qk-color-picker__content--editor .qk-color-picker__editor-panel{position:static!important;width:100%!important;max-height:var(--qk-color-picker-editor-height);overflow-y:auto;overscroll-behavior:contain}",
  ".qk-color-picker__content--editor .qk-color-picker__editor{width:100%!important}",
  ".qk-color-picker__content--editor .qk-color-picker__editor-header{display:flex!important}",
  "}"
].join("");
