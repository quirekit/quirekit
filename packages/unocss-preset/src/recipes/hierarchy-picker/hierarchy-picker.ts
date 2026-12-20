import type { StaticShortcut } from '@unocss/core';

/** Hierarchical fields use existing controls; this recipe owns only composition and scroll geometry. */
export const hierarchyPickerShortcuts: StaticShortcut[] = [
  ['qk-hierarchy-picker', 'relative inline-block max-w-full min-w-0 align-middle', { layer: 'qk-recipes' }],
  ['qk-hierarchy-picker__control', 'relative min-w-0', { layer: 'qk-recipes' }],
  ['qk-hierarchy-picker__trigger', 'w-full min-w-0', { layer: 'qk-recipes' }],
  ['qk-hierarchy-picker__value', 'min-w-0 flex-1 truncate text-start', { layer: 'qk-recipes' }],
  ['qk-hierarchy-picker__clear', 'absolute top-1/2 -translate-y-1/2', { layer: 'qk-recipes' }],
  ['qk-hierarchy-picker__search', 'p-qk-overlay-hierarchy border-b border-qk-border-subtle', { layer: 'qk-recipes' }],
  ['qk-hierarchy-picker__viewport', 'min-h-0 overflow-auto overscroll-contain', { layer: 'qk-recipes' }],
  ['qk-hierarchy-picker__empty', 'm-0 p-qk-surface text-qk-compact text-qk-text-secondary', { layer: 'qk-recipes' }],
  ['qk-cascader__columns', ['flex min-h-0 min-w-0 overflow-x-auto overflow-y-hidden overscroll-contain', { flex: '0 1 var(--qk-cascader-height,16.25rem)' }], { layer: 'qk-recipes' }],
  ['qk-cascader__level', ['min-h-0 min-w-0', { flex: '1 1 100%' }], { layer: 'qk-recipes' }],
  ['qk-cascader__results', ['min-h-0 min-w-0', { flex: '0 1 var(--qk-cascader-height,16.25rem)' }], { layer: 'qk-recipes' }],
  ['qk-cascader__back', 'flex shrink-0 cursor-pointer items-center gap-qk-inline border-0 border-b border-solid border-qk-border-subtle bg-transparent px-qk-overlay-compact text-start text-qk-control font-medium text-qk-text-primary outline-none hover:bg-qk-surface-hover focus-visible:underline focus-visible:underline-offset-4', { layer: 'qk-recipes' }],
  ['qk-cascader__back-icon', 'shrink-0 text-qk-icon-secondary rtl:rotate-180', { layer: 'qk-recipes' }],
  ['qk-cascader__label', 'min-w-0 flex-1 truncate text-start', { layer: 'qk-recipes' }],
  ['qk-cascader__check', 'shrink-0 text-qk-icon-secondary', { layer: 'qk-recipes' }],
  ['qk-hierarchy-picker__next', 'shrink-0 text-qk-icon-secondary rtl:rotate-180', { layer: 'qk-recipes' }],
  ['qk-tree-view__checkbox', 'flex min-w-0 flex-1 cursor-pointer items-center gap-qk-inline self-stretch outline-none data-[disabled]:cursor-not-allowed', { layer: 'qk-recipes' }]
];
/** Selectors included in both preset and standalone output. */
export const hierarchyPickerRecipeCatalog = Object.freeze(hierarchyPickerShortcuts.map(shortcut => shortcut[0]));
/** Popup bounds share the existing positioning engine's available space. */
export const hierarchyPickerStaticCss = `
.qk-hierarchy-picker__viewport :is(.qk-tree-view__tree,.qk-listbox__content),
:is(.qk-cascader__level,.qk-cascader__results) .qk-listbox__content {
  padding: var(--qk-space-overlay-hierarchy);
}
.qk-hierarchy-picker__clear { inset-inline-end: 1.75rem; }
.qk-hierarchy-picker__control[data-clearable] .qk-hierarchy-picker__value { padding-inline-end: 1.25rem; }
.qk-hierarchy-picker[data-invalid=true] .qk-hierarchy-picker__trigger { border-color: var(--qk-color-danger-border); }
.qk-popover__content.qk-hierarchy-picker__popup { padding: 0; gap: 0; width: max(18rem, var(--reference-width, 18rem)); max-width: min(calc(100vw - 2rem), var(--available-width, 100vw)); overflow: hidden; }
.qk-hierarchy-picker__popup:not(.qk-hierarchy-picker__popup--columns) { --qk-cascader-height: 20rem; }
/* One level has room to wrap names that touch devices could not reveal by hovering. */
.qk-hierarchy-picker__popup:not(.qk-hierarchy-picker__popup--columns) .qk-cascader__label { white-space: normal; overflow-wrap: anywhere; }
/* Columns keep one width and one height; only the panel width follows the opened levels. */
.qk-popover__content.qk-hierarchy-picker__popup:has(> .qk-cascader__columns,> .qk-cascader__results) { display: flex; flex-direction: column; }
.qk-popover__content.qk-hierarchy-picker__popup--columns { width: max-content; max-width: min(calc(100vw - 16px), var(--available-width, 100vw)); }
.qk-hierarchy-picker__popup--columns > .qk-hierarchy-picker__search { width: 0; min-width: 100%; box-sizing: border-box; }
.qk-hierarchy-picker__popup--columns .qk-cascader__level { flex: 0 0 var(--qk-cascader-column,12rem); box-sizing: border-box; }
.qk-hierarchy-picker__popup--columns .qk-cascader__level + .qk-cascader__level { border-inline-start: 1px solid var(--qk-color-border-subtle); }
.qk-hierarchy-picker__popup--columns > .qk-cascader__results { width: max(20rem, calc(var(--qk-cascader-levels, 1) * var(--qk-cascader-column,12rem))); max-width: 100%; }
:is(.qk-cascader__level,.qk-cascader__results) > .qk-listbox { height: 100%; grid-template-rows: minmax(0, 1fr); }
:is(.qk-cascader__level,.qk-cascader__results) .qk-listbox__content { max-height: none; }
.qk-cascader__back { min-height: var(--qk-control-touch-target); }
`;
