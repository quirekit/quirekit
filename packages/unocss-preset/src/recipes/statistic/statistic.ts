import type { UserShortcuts } from '@unocss/core';

/** Quiet native metrics without duplicate container padding, surfaces or borders. */
export const statisticShortcuts = [
  ['qk-statistic-group', 'grid min-w-0 gap-x-qk-group gap-y-qk-surface', { layer: 'qk-recipes' }],
  ['qk-statistic', 'm-0 grid min-w-0 max-w-full content-start font-qk-product text-qk-text-primary [overflow-wrap:anywhere]', { layer: 'qk-recipes' }],
  ['qk-statistic--sm', 'gap-qk-inline-tight', { layer: 'qk-recipes' }],
  ['qk-statistic--md', 'gap-qk-inline', { layer: 'qk-recipes' }],
  ['qk-statistic__title', 'min-w-0 text-qk-control leading-qk-control font-qk-body text-qk-text-secondary', { layer: 'qk-recipes' }],
  ['qk-statistic__body', 'm-0 grid min-w-0 gap-qk-inline', { layer: 'qk-recipes' }],
  ['qk-statistic__content', 'flex min-w-0 flex-wrap items-baseline gap-x-qk-inline tabular-nums font-qk-heading', { layer: 'qk-recipes' }],
  ['qk-statistic__content--sm', 'text-qk-section-title leading-qk-section-title min-h-[calc(var(--qk-type-section-title-font-size)*var(--qk-type-section-title-line-height))]', { layer: 'qk-recipes' }],
  ['qk-statistic__content--md', 'text-qk-page-title leading-qk-page-title min-h-[calc(var(--qk-type-page-title-font-size)*var(--qk-type-page-title-line-height))]', { layer: 'qk-recipes' }],
  ['qk-statistic__value', 'min-w-0 max-w-full', { layer: 'qk-recipes' }],
  ['qk-statistic__empty', 'text-qk-text-tertiary', { layer: 'qk-recipes' }],
  ['qk-statistic__prefix', 'min-w-0 text-qk-control leading-qk-control font-qk-body text-qk-text-secondary', { layer: 'qk-recipes' }],
  ['qk-statistic__suffix', 'min-w-0 text-qk-control leading-qk-control font-qk-body text-qk-text-secondary', { layer: 'qk-recipes' }],
  ['qk-statistic__description', 'min-w-0 text-qk-helper leading-qk-helper font-qk-body text-qk-text-secondary', { layer: 'qk-recipes' }],
] satisfies UserShortcuts;

/** Group layout follows the available panel width, independently of the page viewport. */
export const statisticStaticCss = `
.qk-statistic-group {
  container: qk-statistics / inline-size;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr));
}
@container qk-statistics (width < 35rem) {
  .qk-statistic-group > .qk-statistic { grid-column: 1 / -1; }
}
@container qk-statistics (14rem <= width < 35rem) {
  .qk-statistic-group > .qk-statistic {
    grid-template-columns: minmax(0, 1fr) fit-content(45%);
    align-items: center;
    gap: var(--qk-space-inline-tight) var(--qk-space-surface-compact);
  }
  .qk-statistic-group > .qk-statistic > .qk-statistic__title {
    color: var(--qk-color-text-primary);
    font-size: var(--qk-type-body-font-size);
    font-weight: var(--qk-type-control-font-weight);
  }
  .qk-statistic-group > .qk-statistic > .qk-statistic__body { display: contents; }
  .qk-statistic-group > .qk-statistic > .qk-statistic__body > .qk-statistic__content {
    grid-column: 2;
    grid-row: 1;
    justify-content: flex-end;
    text-align: end;
    min-height: 1lh;
  }
  .qk-statistic-group > .qk-statistic > .qk-statistic__body > .qk-statistic__content:not(:only-child) {
    grid-row: 1 / span 2;
  }
  .qk-statistic-group > .qk-statistic > .qk-statistic__body > .qk-statistic__content--md {
    font-size: var(--qk-type-section-title-font-size);
    line-height: var(--qk-type-section-title-line-height);
  }
  .qk-statistic-group > .qk-statistic > .qk-statistic__body > .qk-statistic__content--sm {
    font-size: var(--qk-type-heading-font-size);
    line-height: var(--qk-type-heading-line-height);
  }
}
/* Reserve width without adding a second visible or selectable value. */
.qk-statistic__value[data-reserve] { text-align: end; }
.qk-statistic__value[data-reserve]::after {
  content: attr(data-reserve); display: block; block-size: 0; overflow: hidden;
  white-space: nowrap; visibility: hidden; user-select: none;
}
`;

/** Public statistic anatomy and typography selectors for both CSS delivery modes. */
export const statisticRecipeCatalog = Object.freeze(statisticShortcuts.map(shortcut => shortcut[0]));
