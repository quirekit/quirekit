import type { ClassicEditorStagePlacement } from "./types";

const preferredStageGutterPixels = 48;
const minimumStageGutterPixels = 16;
/** Width of the panel beside the paper; it never narrows with the window, which scrolls instead. */
export const classicEditorCompanionWidth = 340;

/**
 * Resolves the product stage width without changing the View-owned paper size.
 *
 * @param paperWidth - Measured paper width in CSS pixels.
 * @param workspaceWidth - Available workspace width in CSS pixels.
 * @returns Elastic stage width in CSS pixels.
 */
export function calculateResponsiveStageWidth(
  paperWidth: number,
  workspaceWidth: number
): number {
  const safePaperWidth = Math.max(0, paperWidth);
  const safeWorkspaceWidth = Math.max(0, workspaceWidth);
  const preferredWidth = safePaperWidth + preferredStageGutterPixels * 2;
  return Math.max(
    safePaperWidth,
    Math.min(preferredWidth, safeWorkspaceWidth)
  );
}

/**
 * Places the stage in the workspace, beside a trailing review rail when one is open.
 *
 * The paper stays centered while the rail fits after it. When only the centered
 * position pushes the rail out of the workspace, the stage gives up its leading
 * free space and then its gutters, down to the minimum, so the rail adds no
 * horizontal scroll. A rail that cannot fit even then keeps the paper at the
 * minimum gutter, and only the part of the rail past the workspace scrolls.
 *
 * @param paperWidth - Scaled paper width in CSS pixels.
 * @param workspaceWidth - Workspace width in CSS pixels.
 * @param railWidth - Trailing review rail width in CSS pixels; 0 without a rail.
 * @returns Stage width and inline start in CSS pixels.
 */
export function placeResponsiveStage(
  paperWidth: number,
  workspaceWidth: number,
  railWidth: number
): ClassicEditorStagePlacement {
  const width = calculateResponsiveStageWidth(paperWidth, workspaceWidth);
  const start = Math.max(0, (workspaceWidth - width) / 2);
  const room = workspaceWidth - Math.max(0, railWidth);
  if (start + width <= room) return { width, start };
  const fitted = Math.max(Math.min(width, room), Math.min(width, Math.max(0, paperWidth) + minimumStageGutterPixels * 2));
  return { width: fitted, start: Math.max(0, room - fitted) };
}

/**
 * Projects a horizontal reading position into the next overflow range.
 *
 * @param scrollLeft - Previous horizontal scroll offset in CSS pixels.
 * @param overflow - Previous maximum horizontal scroll offset in CSS pixels.
 * @param nextOverflow - Next maximum horizontal scroll offset in CSS pixels.
 * @param center - Previous scroll offset that centers the reading surface.
 * @param nextCenter - Next scroll offset that centers the reading surface.
 * @returns Next horizontal scroll offset in CSS pixels.
 */
export function projectResponsiveScrollLeft(
  scrollLeft: number,
  overflow: number,
  nextOverflow: number,
  center = overflow / 2,
  nextCenter = nextOverflow / 2
): number {
  if (nextOverflow <= 0) return 0;
  const origin = Math.min(overflow, Math.max(0, center));
  const target = Math.min(nextOverflow, Math.max(0, nextCenter));
  if (overflow <= 0) return target;
  const offset = Math.min(overflow, Math.max(0, scrollLeft)) - origin;
  // Native scroll positions may round to whole CSS pixels. Do not amplify
  // that rounding into a reading offset when the trailing rail grows.
  if (Math.abs(offset) <= 0.5) return target;
  // Each side keeps its own travel fraction; the review rail only enlarges
  // the right-hand range and cannot shift the default paper reading anchor.
  return offset < 0
    ? target + offset / origin * target
    : target + (overflow > origin ? offset / (overflow - origin) * (nextOverflow - target) : 0);
}
