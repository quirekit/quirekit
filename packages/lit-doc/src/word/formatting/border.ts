import { ByteView } from '../../binary/bytes'
import { requireDoc } from '../../errors'
import { colorRefValue, palette } from './color'

const lineStyles: ReadonlyMap<number, string> = new Map([
  [0, 'none'], [1, 'single'], [3, 'double'], [6, 'dotted'], [7, 'dashed'], [8, 'dotDash'], [9, 'dotDotDash'],
  [10, 'triple'], [11, 'thinThickSmallGap'], [12, 'thickThinSmallGap'], [13, 'thinThickThinSmallGap'],
  [14, 'thinThickMediumGap'], [15, 'thickThinMediumGap'], [16, 'thinThickThinMediumGap'],
  [17, 'thinThickLargeGap'], [18, 'thickThinLargeGap'], [19, 'thinThickThinLargeGap'],
  [20, 'wave'], [21, 'doubleWave'], [22, 'dashSmallGap'], [23, 'dashDotStroked'], [24, 'threeDEmboss'],
  [25, 'threeDEngrave'], [26, 'outset'], [27, 'inset'],
])

/**
 * Decodes a single ordinary BRC without confusing the automatic color with black.
 * @param bytes - A complete BRC or BRC80 without its containing operand's byte count.
 * @param modern - Whether the record uses an RGB color instead of a palette index.
 * @returns Standard line style, eighth-point width, color, spacing and flags.
 */
export function readLineBorder(bytes: Uint8Array, modern: boolean): Record<string, string | number> {
  const view = new ByteView(bytes, 'invalid-formatting-data')
  const offset = modern ? 4 : 0, width = view.u8(offset), style = view.u8(offset + 1)
  requireDoc(lineStyles.has(style), 'unsupported-formatting', 'Unsupported border style')
  requireDoc(modern || style <= 25, 'invalid-formatting-data', 'Invalid old border style')
  requireDoc(width <= 96, 'unsupported-formatting', 'Unsupported border width')
  const flags = view.u8(modern ? 6 : 3)
  let color: string
  if (modern) {
    requireDoc(view.u8(3) === 0 || view.u8(3) === 255, 'invalid-formatting-data', 'Invalid border automatic color')
    color = colorRefValue(view.u32(0))
  } else {
    requireDoc(view.u8(2) <= 16, 'invalid-formatting-data', 'Invalid border palette color')
    color = palette[view.u8(2)]!
  }
  return { val: lineStyles.get(style)!, sz: Math.max(2, width), space: flags & 31, color,
    shadow: flags & 32 ? '1' : '0', frame: flags & 64 ? '1' : '0' }
}
