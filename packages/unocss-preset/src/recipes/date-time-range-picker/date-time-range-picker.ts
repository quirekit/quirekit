import type { StaticShortcut } from '@unocss/core';
import { timeRangePickerShortcuts } from '../time-range-picker/time-range-picker';
/** Civil ranges reuse wrapping endpoints, shared control sizes and bounded editing tabs. */
export const dateTimeRangePickerShortcuts: StaticShortcut[] = [...timeRangePickerShortcuts.map<StaticShortcut>(([name, value, meta]) => [name.replace('qk-time-range-picker', 'qk-date-time-range-picker'), value, meta ?? { layer: 'qk-recipes' }]),
  ['qk-date-time-range-picker__editor', ['grid min-h-0 gap-qk-surface-compact', { 'grid-template-rows': 'auto minmax(0, 1fr)' }], { layer: 'qk-recipes' }],
  ['qk-date-time-range-picker__endpoint-row', ['inline-flex flex-wrap items-center gap-x-qk-inline gap-y-0 min-w-0 max-w-full', { flex: '1 1 max-content' }], { layer: 'qk-recipes' }]
];
/** Static CSS and the token atlas consume the same recipe inventory. */
export const dateTimeRangePickerRecipeCatalog = Object.freeze(dateTimeRangePickerShortcuts.map(shortcut => shortcut[0]));
