/** Outline of a seal face. */
export type SealShape = "circle" | "ellipse" | "square";

/** Font families, as CSS font-family lists, for the two kinds of characters a seal carries. */
export interface SealFonts {
  /** Chinese characters, such as a Song (宋体) or FangSong (仿宋) list. */
  readonly han: string;
  /** Latin letters and digits, such as Arial. */
  readonly latin: string;
}

/** Text set along the upper arc of a round or oval seal, or in the grid of a square stamp. */
export interface SealNameText {
  /** Characters to set, usually the legal name. */
  readonly text: string;
  /** Character height in millimetres; a size derived from the seal size when omitted. */
  readonly size?: number;
  /** Horizontal glyph scale; seal characters are commonly narrower than they are tall. */
  readonly scaleX?: number;
  /** Space between the border's inner edge and the characters, in millimetres. */
  readonly gap?: number;
  /** Angle the arc text spans at most, in degrees; wider text is narrowed to fit. */
  readonly span?: number;
}

/** A centred star of the size seal rules give (DB4403/T 383.6 5.2.2: 14 mm). */
export interface SealStar {
  /** Discriminator. */
  readonly kind: "star";
  /** Diameter of the circle through the star's points, in millimetres. */
  readonly diameter: number;
}

/** Centred text instead of a star, such as an invoice seal's taxpayer number. */
export interface SealCentreText {
  /** Discriminator. */
  readonly kind: "text";
  /** Characters to set on one line. */
  readonly text: string;
  /** Character height in millimetres. */
  readonly size?: number;
  /** Horizontal glyph scale. */
  readonly scaleX?: number;
}

/** A horizontal line of text below the centre, such as “合同专用章”. */
export interface SealLine {
  /** Characters to set. */
  readonly text: string;
  /** Character height in millimetres. */
  readonly size?: number;
  /** Horizontal glyph scale. */
  readonly scaleX?: number;
  /** Vertical position of the line's centre below the seal centre, as a share of the vertical radius. */
  readonly offset?: number;
}

/** Complete description of a seal or name stamp, in millimetres; it holds data only and draws nothing. */
export interface SealDesign {
  /** Outline. */
  readonly shape: SealShape;
  /** Outer width in millimetres. */
  readonly width: number;
  /** Outer height in millimetres; equal to the width for a circle. */
  readonly height: number;
  /** Border width in millimetres (DB4403/T 383.6 5.2.3: 1.0 or 1.2). */
  readonly border: number;
  /** Ink colour as a CSS colour (DB4403/T 383.6 5.3: rgb(218, 37, 29)). */
  readonly color: string;
  /** Arc or grid text. */
  readonly name: SealNameText;
  /** Star or text at the centre of a round or oval seal. */
  readonly centre?: SealStar | SealCentreText;
  /** Horizontal lines below the centre. */
  readonly lines?: readonly SealLine[];
  /** Seal code set along the lower edge (DB4403/T 383.6 6.2). */
  readonly code?: string;
  /** Font families. */
  readonly fonts: SealFonts;
  /** Stroke added around glyph outlines in millimetres, so screen fonts look as heavy as carved characters; 0.15 by default. */
  readonly stroke?: number;
}

/** One character placed on the seal, centred on its position. */
export interface SealGlyph {
  /** Discriminator. */
  readonly kind: "glyph";
  /** The character. */
  readonly text: string;
  /** Centre, in millimetres from the seal's top-left corner. */
  readonly x: number;
  /** Centre, in millimetres from the seal's top-left corner. */
  readonly y: number;
  /** Clockwise rotation in degrees about the centre. */
  readonly rotate: number;
  /** Font size in millimetres. */
  readonly size: number;
  /** Horizontal glyph scale. */
  readonly scaleX: number;
  /** CSS font-family list. */
  readonly font: string;
  /** Stroke width added around the outline, in millimetres. */
  readonly stroke: number;
}

/** An outline stroked with the border width. */
export interface SealOutline {
  /** Discriminator. */
  readonly kind: "ellipse" | "rect";
  /** Centre x in millimetres. */
  readonly cx: number;
  /** Centre y in millimetres. */
  readonly cy: number;
  /** Half width of the stroke's centre line. */
  readonly rx: number;
  /** Half height of the stroke's centre line. */
  readonly ry: number;
  /** Stroke width in millimetres. */
  readonly width: number;
}

/** A filled polygon, such as the star. */
export interface SealPolygon {
  /** Discriminator. */
  readonly kind: "polygon";
  /** Vertices in millimetres. */
  readonly points: readonly (readonly [number, number])[];
}

/** One drawing primitive of the laid-out seal. */
export type SealPrimitive = SealGlyph | SealOutline | SealPolygon;

/** A seal laid out in millimetres, ready for any renderer. */
export interface SealArtwork {
  /** Width in millimetres. */
  readonly width: number;
  /** Height in millimetres. */
  readonly height: number;
  /** Ink colour. */
  readonly color: string;
  /** Primitives in paint order. */
  readonly primitives: readonly SealPrimitive[];
}

/** A named starting design and the rule it follows. */
export interface SealPreset {
  /** Stable identity. */
  readonly id: string;
  /** Name shown to users. */
  readonly label: string;
  /** Regulation the sizes and layout come from. */
  readonly basis: string;
  /** Builds the design for a holder's name. @param name - Legal name or person's name. @returns Design. */
  readonly design: (name: string) => SealDesign;
}
