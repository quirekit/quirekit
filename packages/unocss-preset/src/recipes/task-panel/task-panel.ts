/** Task panel: a header row whose title takes the free space, a scrolling body and a footer, with touch-sized bottom-sheet buttons. */
export const taskPanelStaticCss = `
.qk-task-panel__header { display: flex; align-items: center; gap: var(--qk-space-inline); padding: var(--qk-space-surface) var(--qk-space-surface) 0; }
.qk-task-panel__header > :nth-last-child(2) { flex: 1; min-width: 0; }
.qk-task-panel__body { overflow: auto; overscroll-behavior: contain; min-height: 0; padding: var(--qk-space-surface); }
.qk-task-panel__footer { padding: 0 var(--qk-space-surface) var(--qk-space-surface); }
.qk-task-panel__header--bottom { min-height: calc(var(--qk-control-touch-target) + var(--qk-space-inline)); padding-block: var(--qk-space-inline) 0; }
`;
