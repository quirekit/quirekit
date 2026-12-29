/** Common editor compositions. Ship these even when the host does not scan package templates. */
export const layoutStaticCss = `
.qk-layout-row { display: flex; align-items: center; gap: var(--qk-space-inline); }
.qk-layout-row-tight { display: flex; align-items: center; gap: var(--qk-space-inline-tight); }
.qk-layout-options { display: flex; flex-wrap: wrap; gap: var(--qk-space-inline); }
.qk-layout-column { display: flex; flex-direction: column; min-height: 0; }
.qk-layout-grow { flex: 1 1 0; min-width: 0; }
.qk-layout-fixed { flex: 0 0 auto; }
.qk-layout-section { display: grid; gap: var(--qk-space-group); }
.qk-layout-panel { display: grid; gap: var(--qk-space-surface); }
.qk-layout-form { display: grid; gap: var(--qk-space-surface-compact); }
.qk-layout-stack { display: grid; gap: 8px; }
.qk-layout-field { display: grid; gap: var(--qk-space-inline); }
.qk-layout-field-tight { display: grid; gap: var(--qk-space-inline-tight); }
.qk-layout-caption { color: var(--qk-color-text-secondary); font-size: var(--qk-type-helper-font-size); }
.qk-layout-note { margin: 0; color: var(--qk-color-text-secondary); font-size: var(--qk-type-helper-font-size); line-height: 1.6; }
.qk-layout-truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qk-layout-break { overflow-wrap: anywhere; }
/* A submenu containing a panel needs a content gutter instead of a menu row inset. */
.qk-menu.qk-layout-picker-menu {
  padding: var(--qk-space-overlay-section) var(--qk-space-overlay-panel);
}
/* Inline-size containers need an intrinsic grid width when an auto-sized menu measures them. */
.qk-layout-color-menu {
  contain-intrinsic-inline-size: calc(var(--qk-color-picker-columns, 10) * 26px - 6px);
  padding: var(--qk-space-inline);
}
/* A list above fixed controls: only the list gives way and scrolls, so the controls stay reachable in a short window. */
.qk-popover__content:has(.qk-layout-list-panel) { --qk-anchored-surface-limit: max(60dvh, 28rem); }
.qk-layout-list-panel {
  display: flex;
  flex-direction: column;
  gap: var(--qk-space-surface-compact);
  min-height: 0;
  max-height: calc(min(var(--qk-anchored-surface-limit, 60dvh), var(--available-height, calc(100dvh - 16px))) - 2 * var(--qk-popover-padding, 16px));
}
.qk-layout-list-panel > * { flex: none; }
.qk-layout-list-panel > .qk-preset-gallery { display: flex; flex: 0 1 auto; min-height: 7rem; --qk-listbox-max-height: 18rem; }
.qk-layout-list-panel > .qk-preset-gallery > .qk-listbox { flex: 1; grid-template-rows: auto minmax(0, 1fr); }
/* Each sheet keeps its own proportions inside the same 56px square. */
.qk-layout-paper-preview {
  display: block;
  box-sizing: border-box;
  border: 1px solid var(--qk-color-border-strong);
  background: var(--qk-color-surface-raised);
}
.qk-layout-fieldset { padding-block-start: var(--qk-space-surface-compact); }
.qk-layout-preview { width: 100%; height: 100%; }
.qk-layout-picker { width: min(320px, calc(100vw - 64px)); }
.qk-layout-picker-footer {
  display: flex;
  flex-wrap: wrap;
  gap: var(--qk-space-group);
  padding-top: var(--qk-space-surface);
  border-top: 1px solid var(--qk-color-border-subtle);
}
.qk-layout-info { color: var(--qk-color-info-text); }
.qk-layout-success { color: var(--qk-color-success-text); }
.qk-layout-action { color: var(--qk-color-action-text); }
.qk-layout-warning { color: var(--qk-color-warning-text); }
/* A changing number reserves the room of its widest text, named by data-widest, so nothing beside it moves. */
.qk-steady-value { display: inline-block; font-variant-numeric: tabular-nums; white-space: nowrap; }
.qk-steady-value::after { content: attr(data-widest); display: block; height: 0; overflow: hidden; visibility: hidden; }
.qk-layout-muted { color: var(--qk-color-text-tertiary); }
.qk-layout-relative { position: relative; }
.qk-layout-contents { display: contents; }
.qk-layout-fill { width: 100%; height: 100%; min-width: 0; }
.qk-scroll-area__content[data-horizontal] { min-width: fit-content; }
.qk-tabs__content[data-padding="none"] { padding: 0; }
.qk-toggle-group[data-columns] { display: grid; }
.qk-image[data-sized-width] { min-width: 0; }
.qk-image[data-sized-height] { min-height: 0; }
/* Intrinsic grids use the recovery controls instead of the broken image's alt text for sizing. */
.qk-image[data-state=error]:not([data-sized-width]):not([data-sized-height]) { min-width: 0; }
.qk-image[data-state=error]:not([data-sized-width]):not([data-sized-height]) > .qk-image__media { position: absolute; }
.qk-image:not([data-sized-width]):not([data-sized-height]) > .qk-image__error {
  position: static;
  min-width: 0;
  box-sizing: border-box;
  padding: var(--qk-space-inline);
  text-align: center;
  overflow-wrap: anywhere;
}
.qk-image:not([data-sized-width]):not([data-sized-height]) > .qk-image__error > .qk-button--md {
  max-width: 100%;
  height: auto;
  min-height: var(--qk-button-md-height);
  white-space: normal;
  overflow-wrap: anywhere;
}
.qk-preset-gallery[data-reserve-columns] { --qk-preset-gallery-repeat: auto-fill; }
.qk-preset-gallery__grid--actions[data-bounded] { overflow-y: auto; }
.qk-command-palette__results[data-empty] { display: none; }
.qk-layout-clip { overflow: hidden; }
.qk-layout-wide { width: 100%; }
.qk-layout-bounded { max-width: 100%; }
.qk-layout-scroll { min-height: 0; overflow: auto; }
.qk-layout-wrap { flex-wrap: wrap; }
.qk-layout-center { align-items: center; }
.qk-layout-spread { display: flex; align-items: center; justify-content: space-between; gap: var(--qk-space-group); }
.qk-layout-start { align-content: start; grid-template-columns: minmax(0, 1fr); }
.qk-layout-gutter { gap: 8px; }
.qk-layout-inset { padding: var(--qk-space-surface-compact); }
.qk-layout-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.qk-layout-full-row { grid-column: 1 / -1; min-width: 0; }
.qk-layout-fields, .qk-layout-cards, .qk-layout-split, .qk-layout-quarters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--qk-layout-column-min, 190px)), 1fr));
  gap: var(--qk-space-surface-compact);
}
.qk-layout-cards { --qk-layout-column-min: 14rem; }
.qk-layout-split { --qk-layout-column-min: 320px; }
.qk-layout-quarters { --qk-layout-column-min: 96px; }
.qk-layout-tight { gap: var(--qk-space-inline-tight); }
.qk-layout-reset { margin: 0; padding: 0; border: 0; list-style: none; min-width: 0; }
.qk-layout-touch { min-height: 44px; }
.qk-layout-centered-preview { min-width: 0; align-content: center; }
.qk-layout-figure { width: 100%; height: auto; max-height: min(360px, 40dvh); object-fit: contain; }
.qk-layout-media { width: 100%; max-height: 62vh; }
.qk-layout-embedded { height: min(64dvh, 720px); min-width: 0; overflow: auto; }
.qk-layout-results { max-height: 48dvh; overflow-y: auto; }
.qk-layout-tree-item { justify-content: start; }
.qk-layout-wrapping-label { white-space: normal; overflow-wrap: anywhere; text-align: start; }
.qk-layout-prewrap { white-space: pre-wrap; overflow-wrap: anywhere; }
.qk-layout-lanes { display: flex; gap: var(--qk-space-group); overflow: auto; }
.qk-layout-lane { flex: 1 0 auto; }
.qk-layout-lane[data-fixed] { flex-basis: 220px; }
.qk-layout-aside { width: min(360px, 100%); min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); }
.qk-layout-centered-form {
  display: grid; gap: var(--qk-space-surface); width: min(100%, 480px);
  margin-inline: auto; padding: var(--qk-space-surface); box-sizing: border-box;
}
`;
