/** Action directory: a search field with a visually hidden label above a list or a two-column grid of actions. */
export const actionDirectoryStaticCss = `
.qk-action-directory { display: grid; gap: var(--qk-space-surface-compact); }
.qk-action-directory__search { display: grid; }
.qk-action-directory__search-label { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.qk-action-directory__actions--grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--qk-space-inline); }
.qk-action-directory__actions--grid > button { min-width: 0; min-height: 48px; border-radius: var(--qk-radius-control); background: var(--qk-color-surface-subtle); }
/* Only linear groups containing an icon need a shared leading column. */
:is(.qk-action-sheet__group, .qk-action-directory__actions:not(.qk-action-directory__actions--grid)):has(> .qk-action-sheet__action > .qk-action-sheet__icon)
  > .qk-action-sheet__action:not(:has(> .qk-action-sheet__icon))::before {
  content: ""; flex: 0 0 var(--qk-action-icon-size);
}
`;
