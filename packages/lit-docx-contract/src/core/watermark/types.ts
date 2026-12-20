import type { XmlElement } from '../../ooxml/element.js'

/**
 * Identity, geometry and placement shared by native VML watermarks.
 * The parser records only what the producer wrote; an absent field means its native default.
 */
export interface LitAstWatermarkGeometry {
  /** Native VML shape id, such as `PowerPlusWaterMarkObject1`; present on parsed watermarks. */
  readonly shapeId?: string;
  /** Unrotated width in points; the writer requires it. */
  readonly widthPt?: number;
  /** Unrotated height in points; the writer requires it. */
  readonly heightPt?: number;
  /** Clockwise degrees; absent when the source is not rotated, while the writer requires it. */
  readonly rotation?: number;
  /** Fill opacity from zero through one; omission means opaque. */
  readonly opacity?: number;
  /** Horizontal placement reference; the writer defaults to the margin. */
  readonly horizontalRelativeTo?: 'page' | 'margin';
  /** Vertical placement reference; the writer defaults to the margin. */
  readonly verticalRelativeTo?: 'page' | 'margin';
  /** Native horizontal alignment when no explicit offset is present. */
  readonly horizontalAlignment?: 'left' | 'center' | 'right' | 'inside' | 'outside';
  /** Native vertical alignment when no explicit offset is present. */
  readonly verticalAlignment?: 'top' | 'center' | 'bottom' | 'inside' | 'outside';
  /** Explicit horizontal offset in points; omission means centered. */
  readonly leftPt?: number;
  /** Explicit vertical offset in points; omission means centered. */
  readonly topPt?: number;
  /** Horizontal reflection. */
  readonly flipHorizontal?: boolean;
  /** Vertical reflection. */
  readonly flipVertical?: boolean;
  /** Source `w:rPr` of the run that owns the watermark. */
  readonly _runPropertiesRaw?: XmlElement;
}

/** Typed attributes of a native VML text watermark. */
export interface LitAstTextWatermarkAttributes extends LitAstWatermarkGeometry {
  /** Native text discriminator. */
  readonly watermarkType: 'text';
  /** Complete text, including spaces and explicit line breaks. */
  readonly text: string;
  /** Single typeface used by all script slots; the writer requires it. */
  readonly fontFamily?: string;
  /** Point size token; 1pt is the producer's nominal automatic size. The writer requires it. */
  readonly fontSize?: string;
  /** Text fill as the producer wrote it; the writer requires a solid `#RRGGBB` color. */
  readonly fillColor?: string;
  /** Fits text to its path. */
  readonly fitPath: boolean;
  /** Fits the text to the plain shape boundaries. */
  readonly fitShape: boolean;
  /** Uniform font weight. */
  readonly bold?: boolean;
  /** Uniform font slant. */
  readonly italic?: boolean;
  /** Marks a source text path the writer cannot regenerate; only its raw XML can be replayed. */
  readonly unsupportedTextArt?: boolean;
}

/** Typed attributes of a native VML picture watermark. */
export interface LitAstImageWatermarkAttributes extends LitAstWatermarkGeometry {
  /** Native picture discriminator. */
  readonly watermarkType: 'image';
  /** Alternative text; empty when the source has none. */
  readonly altText: string;
  /** Picture title. */
  readonly title?: string;
  /** Source relationship id of the picture. */
  readonly rId?: string;
  /** Picture data URL or external address; absent when the source picture cannot be resolved. */
  readonly src?: string;
  /** File name of the embedded picture in the source package. */
  readonly mediaFileName?: string;
  /** Picture contrast multiplier; one leaves the picture unchanged. */
  readonly gain: number;
  /** Picture brightness offset; zero leaves the picture unchanged. */
  readonly blackLevel: number;
  /** Marks source picture effects the writer cannot regenerate; only its raw XML can be replayed. */
  readonly unsupportedImageEffects?: boolean;
}

/** Attributes of a watermark node, discriminated by `watermarkType`. */
export type LitAstWatermarkAttributes = LitAstTextWatermarkAttributes | LitAstImageWatermarkAttributes;
