/** Only the badge accepts pointer input. The host supplies any watermark and stacking context. */
export const overlayStaticCss = `
.qk-notice-overlay {
  position: absolute;
  inset: 0;
  z-index: var(--qk-notice-layer, 1);
  overflow: hidden;
  pointer-events: none;
}
.qk-notice-overlay__badge {
  position: absolute;
  inset-inline-end: var(--qk-notice-inline-end, 28px);
  inset-block-end: var(--qk-notice-block-end, 20px);
  padding: var(--qk-space-inline) 14px;
  border-radius: 999px;
  background: var(--qk-color-warning-solid);
  color: var(--qk-color-warning-on-solid);
  box-shadow: var(--qk-elevation-overlay);
  font-size: var(--qk-type-compact-font-size);
  font-weight: 600;
  line-height: 20px;
  text-decoration: none;
  pointer-events: auto;
}
`;
