import type { OfficeArtEffectiveProperties } from '../../office-art/types'

/** First of the ten consecutive adjustment properties. */
const FIRST_ADJUSTMENT = 327

/** Default leader-line points of callouts by number of segments, in 21600ths of the frame: end first, x before y. */
const CALLOUT_LINES = [[-8280, 24300, -1800, 4050], [-10080, 24300, -3600, 4050, -1800, 4050],
  [23400, 24400, 25200, 21600, 25200, 4050, 23400, 4050]] as const

/**
 * Converts the stored adjustments whose meaning carries over to the DrawingML preset.
 *
 * Block arrows, stars and similar shapes measure their adjustments differently in the two formats and keep the
 * preset's defaults.
 * @param type - Original shape type.
 * @param properties - Effective shape properties.
 * @returns DrawingML adjust values in guide order, empty when the preset's defaults apply.
 */
export function readShapeAdjustments(type: number, properties: OfficeArtEffectiveProperties): readonly number[] {
  /** @param index - Adjustment slot. @param fallback - Value of a slot that is not stored. @returns Hundred-thousandths of the frame. */
  const read = (index: number, fallback: number) => Math.trunc(properties.scalar(FIRST_ADJUSTMENT + index, fallback) * 100000 / 21600)
  // Leader lines run from their end to the frame with x first; DrawingML runs from the frame with y first.
  const callout = type >= 41 && type <= 52 ? CALLOUT_LINES[(type - 41) % 3] : undefined
  if (callout) return callout.map((fallback, index) => read(index, fallback)).reverse()
  // The tip of a speech balloon is measured from the top left corner, in DrawingML from the center.
  if ([61, 62, 63, 106].includes(type)) return [read(0, 1350) - 50000, read(1, 25920) - 50000, ...(type === 62 ? [16667] : [])]
  const defaults = type === 2 ? [3600] : (type >= 34 && type <= 36) || (type >= 38 && type <= 40)
    ? Array.from({ length: (type - 33) % 4 }, () => 10800) : []
  const stored = defaults.map((fallback, index) => read(index, fallback))
  return stored.some((value, index) => value !== Math.trunc(defaults[index]! * 100000 / 21600)) ? stored : []
}
