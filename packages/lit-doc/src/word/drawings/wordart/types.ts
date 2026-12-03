import type { FloatingPicturePlacement } from '../pictures/types'
import type { TextboxPaint } from '../textboxes/types'

/** A plain-text WordArt shape behind header text, which Word displays as a page watermark. */
export interface SourceWordArtWatermark {
  /** Original shape identifier. */
  shapeId: number
  /** Literal WordArt text with paragraph breaks as line feeds. */
  text: string
  /** Font family name. */
  font: string
  /** Nominal font size in points; the text is stretched to the shape box. */
  size: number
  /** Whether the text is bold. */
  bold: boolean
  /** Whether the text is italic. */
  italic: boolean
  /** Text paint; an outline-only source uses its line color. */
  fill: TextboxPaint
  /** Whether the fill came from the outline because the source fill is white or absent. */
  outlineFill: boolean
  /** Clockwise rotation in degrees. */
  rotation: number
  /** Horizontal and vertical flips. */
  flips: readonly [boolean, boolean]
  /** Unrotated width and height in EMU. */
  extent: readonly [number, number]
  /** Original anchor placement. */
  placement: FloatingPicturePlacement
  /** Source properties without a watermark projection. */
  unprojected: number[]
}
