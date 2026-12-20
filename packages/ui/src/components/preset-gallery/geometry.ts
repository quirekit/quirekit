import { themeVariableReferences } from "../../theme";

/** Theme-derived default preview width, shared by CSS and both framework adapters. */
export const presetGalleryMinimumWidth = `calc(${themeVariableReferences.spacing.major} * 3)`;

/**
 * Count actual visible CSS grid tracks, excluding collapsed auto-fit columns.
 *
 * @param template - Resolved grid-template-columns from the public gallery grid.
 * @returns At least one column for Ark's navigation model.
 */
export function countPresetGalleryColumns(template: string): number {
  return Math.max(1, template.trim().split(/\s+/u).filter((track) => {
    const width = Number.parseFloat(track);
    return Number.isFinite(width) && width > 0;
  }).length);
}

/**
 * Keep a host's maximum column constraint finite and positive.
 *
 * @param value - Requested maximum column count.
 * @returns A whole positive column count, or the default four columns.
 */
export function normalizePresetGalleryColumns(value: number): number {
  return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 4;
}

/**
 * Project the public grid's rendered tracks into the keyboard navigation model.
 * @param root - Gallery after its items and sizing constraints have been committed.
 * @param update - Publish the number of usable tracks without changing the CSS template.
 * @returns Cleanup for the current grid or undefined when observation is unavailable.
 */
export function observePresetGalleryGrid(root: HTMLElement | null | undefined, update: (columns: number) => void) {
  const grid = root?.querySelector<HTMLElement>(".qk-preset-gallery__grid");
  if (!grid) return;
  /** Count resolved tracks only after the browser has applied the host constraints. */
  const measure = () => update(countPresetGalleryColumns(getComputedStyle(grid).gridTemplateColumns));
  measure();
  if (typeof ResizeObserver === "undefined") return;
  const observer = new ResizeObserver(measure);
  observer.observe(grid);
  return () => observer.disconnect();
}
