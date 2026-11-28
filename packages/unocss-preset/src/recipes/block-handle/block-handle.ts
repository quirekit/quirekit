/**
 * Block drag handle: a quiet chip with a hairline edge and no fill until hover. The type mark carries the color,
 * the grip stays muted, and both icons sit on the chip's centre line instead of the text baseline.
 */
export const blockHandleStaticCss = `
.qk-button.qk-block-handle { cursor: grab; touch-action: none; padding-inline: 1px 2px;
  border-color: var(--qk-color-border-subtle); background: var(--qk-color-surface-page); box-shadow: none; }
.qk-button.qk-block-handle:hover, .qk-button.qk-block-handle[aria-expanded="true"] { background: var(--qk-color-surface-hover); }
.qk-block-handle__content { display: flex; align-items: center; justify-content: center; gap: 1px; }
.qk-block-handle__type { display: inline-flex; align-items: center; justify-content: center; min-width: 22px; font-weight: var(--qk-type-heading-font-weight); }
.qk-block-handle__grip { color: var(--qk-color-text-placeholder); }
`;
