import type { ClassicEditorStagePlacement } from "./types";

const preferredStageGutterPixels = 48;
const minimumStageGutterPixels = 16;
const minimumRailWidthPixels = 240;
const preferredRailWidthPixels = 340;
/** Strip of marks in place of a rail there is no room for. */
export const classicEditorMarksWidth = 28;
/** Room between the paper and the marks. */
export const classicEditorMarksGap = 4;

/**
 * Resolves the document-scrolled review rail width from the space the paper leaves.
 *
 * The paper keeps its minimum gutters first. Below the minimum the rail keeps a
 * readable width and extends beyond the viewport instead.
 *
 * @param paperWidth - Scaled paper width in CSS pixels.
 * @param workspaceWidth - Available workspace width in CSS pixels.
 * @returns Rail width in CSS pixels.
 */
export function calculateResponsiveRailWidth(
  paperWidth: number,
  workspaceWidth: number
): number {
  return Math.min(preferredRailWidthPixels, Math.max(minimumRailWidthPixels, readRoomBesidePaper(paperWidth, workspaceWidth)));
}

/**
 * Tells whether a readable rail fits beside the paper and its minimum gutters.
 * @param paperWidth - Scaled paper width in CSS pixels.
 * @param workspaceWidth - Available workspace width in CSS pixels.
 * @returns Whether the rail is completely in the window.
 */
export function fitsResponsiveRail(paperWidth: number, workspaceWidth: number): boolean {
  return readRoomBesidePaper(paperWidth, workspaceWidth) >= minimumRailWidthPixels;
}

/**
 * Tells whether the marks need a strip of the window of their own, because the paper would reach under them.
 * @param paperWidth - Scaled paper width in CSS pixels.
 * @param workspaceWidth - Available workspace width in CSS pixels.
 * @returns Whether the paper, its minimum gutters and the marks are wider than the window.
 */
export function needsMarksStrip(paperWidth: number, workspaceWidth: number): boolean {
  return readRoomBesidePaper(paperWidth, workspaceWidth) < classicEditorMarksWidth;
}

/**
 * @param paperWidth - Scaled paper width in CSS pixels.
 * @param workspaceWidth - Available workspace width in CSS pixels.
 * @returns Whole pixels that the paper and its minimum gutters leave; negative when they do not fit themselves.
 */
function readRoomBesidePaper(paperWidth: number, workspaceWidth: number): number {
  return Math.floor(Math.max(0, workspaceWidth) - Math.max(0, paperWidth) - minimumStageGutterPixels * 2);
}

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
 * horizontal scroll. A rail that cannot fit leaves the centered paper in place.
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
  if (start + width <= room || room < Math.max(0, paperWidth) + minimumStageGutterPixels * 2) return { width, start };
  const fitted = Math.min(width, room);
  return { width: fitted, start: room - fitted };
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
