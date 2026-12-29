import type { DocTableHorizontalPosition, DocTableVerticalPosition } from '../../../tables/position/types'

/** Text wrapping beside a frame, in the source and OOXML vocabulary. */
export type DocParagraphFrameWrap = 'auto' | 'notBeside' | 'around' | 'none' | 'tight' | 'through'

/** Complete text frame of a paragraph; adjacent paragraphs with equal frames share one frame. */
export interface DocParagraphFrame {
  /** Physical horizontal reference; none states that the paragraph is not positioned. */
  horizontalAnchor: 'column' | 'margin' | 'page' | 'none'
  /** Vertical reference, with paragraph meaning the preceding paragraph's bottom. */
  verticalAnchor: 'margin' | 'page' | 'paragraph' | 'none'
  /** Decoded twip offset or exact horizontal alignment. */
  horizontal: DocTableHorizontalPosition
  /** Decoded twip offset or exact vertical alignment. */
  vertical: DocTableVerticalPosition
  /** Frame width in twips; zero follows the widest line. */
  widthTwips: number
  /** Frame height in twips; zero follows the content. */
  heightTwips: number
  /** Whether the height is a minimum instead of an exact value. */
  minimumHeight: boolean
  /** How text runs beside the frame. */
  wrap: DocParagraphFrameWrap
  /** Clearance kept left and right of the frame, in twips. */
  horizontalClearanceTwips: number
  /** Clearance kept above and below the frame, in twips. */
  verticalClearanceTwips: number
  /** Dropped initial placement, or none for an ordinary frame. */
  dropCap: 'none' | 'drop' | 'margin'
  /** Lines a dropped initial spans; zero without one. */
  dropCapLines: number
  /** Whether the frame stays with its anchor paragraph. */
  anchorLocked: boolean
}
