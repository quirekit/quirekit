import type { StaticShortcut } from '@unocss/core';

/** Covers every open panel while notices, such as an undo offer, stay within reach. */
const layer = 'calc(var(--qk-layer-toast) - 10)';
/** Shares the fade of the dialog backdrop. */
const fade = 'qk-dialog-backdrop-enter var(--qk-motion-overlay-duration) ease-out';
/** Draws the eye to the uncovered element when a step opens. */
const ring = '0 0 0 2px var(--qk-color-surface-page)';

/** A dimmed page with one uncovered element and an explanation pointing at it. */
export const tourShortcuts: StaticShortcut[] = [
  ['qk-tour', ['fixed inset-0 pointer-events-none', { 'z-index': layer }], { layer: 'qk-recipes' }],
  ['qk-tour__backdrop', ['bg-qk-surface-scrim motion-reduce:![animation:none]', { 'pointer-events': 'auto', animation: fade }], { layer: 'qk-recipes' }],
  ['qk-tour__spotlight', ['motion-reduce:![animation:none]', { 'box-shadow': ring, animation: fade }], { layer: 'qk-recipes' }],
  ['qk-tour__positioner', [
    { '--tour-z-index': '0' },
    'data-[inside]:![position:fixed] data-[inside]:![inset:auto_16px_16px_auto] data-[inside]:![transform:none]'
  ], { layer: 'qk-recipes' }],
  ['qk-tour__content', ['font-qk-product text-qk-text-primary bg-qk-surface-page rounded-qk-overlay shadow-qk-overlay motion-reduce:![animation:none]', {
    position: 'relative', 'box-sizing': 'border-box', width: '300px', 'max-width': 'calc(100vw - 24px)', padding: '16px', outline: '0', 'pointer-events': 'auto',
    'overflow-wrap': 'anywhere', animation: fade
  }], { layer: 'qk-recipes' }],
  ['qk-tour__arrow', ['[[data-inside]_&]:hidden', { '--arrow-background': 'var(--qk-color-surface-page)', '--arrow-size': '12px' }], { layer: 'qk-recipes' }],
  ['qk-tour__arrow-tip', 'size-full bg-qk-surface-page', { layer: 'qk-recipes' }],
  ['qk-tour__title', ['m-0', { 'font-size': '15px', 'font-weight': '600', 'line-height': '22px' }], { layer: 'qk-recipes' }],
  ['qk-tour__description', ['m-0 text-qk-text-secondary', { 'margin-top': '6px', 'font-size': '13px', 'line-height': '21px' }], { layer: 'qk-recipes' }],
  ['qk-tour__footer', ['flex items-center', { gap: '6px', 'margin-top': '14px', 'justify-content': 'flex-end' }], { layer: 'qk-recipes' }],
  ['qk-tour__progress', ['text-qk-text-secondary', { 'margin-inline-end': 'auto', 'font-size': '12px', 'font-variant-numeric': 'tabular-nums' }], { layer: 'qk-recipes' }]
];
/** Public anatomy included in standalone CSS and the token catalog. */
export const tourRecipeCatalog = Object.freeze(tourShortcuts.map(shortcut => shortcut[0]));
