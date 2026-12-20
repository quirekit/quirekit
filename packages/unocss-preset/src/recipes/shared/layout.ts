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
`;
