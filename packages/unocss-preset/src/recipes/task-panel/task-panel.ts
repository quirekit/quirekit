/** Task panel: a header row whose title takes the free space, a scrolling body and a footer, with touch-sized bottom-sheet buttons. */
export const taskPanelStaticCss = `
.qk-task-panel__header { display: flex; align-items: center; gap: var(--qk-space-inline); padding: var(--qk-space-surface-compact); }
.qk-task-panel__header > :nth-last-child(2) { flex: 1; min-width: 0; }
.qk-task-panel__body { overflow: auto; min-height: 0; padding: var(--qk-space-surface-compact); }
.qk-task-panel__footer { padding: var(--qk-space-surface-compact); }
.qk-task-panel__header--bottom > button { min-width: 44px; min-height: 44px; }
.qk-task-panel__header--bottom { padding-block: var(--qk-space-inline); }
`;
