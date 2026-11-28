import type { QuireAffineTransform, QuireRect } from "@quirekit/renderer";

/**
 * Writing modes a laid-out flow can use, named after CSS `writing-mode`.
 *
 * - `vertical-rl`: lines run top to bottom, columns advance right to left,
 *   East Asian characters stay upright.
 * - `sideways-rl`: the same geometry with every glyph turned clockwise.
 * - `sideways-lr`: lines run bottom to top, columns advance left to right,
 *   every glyph turned counter-clockwise.
 */
export type QuireWritingMode =
  | "horizontal-tb"
  | "vertical-rl"
  | "sideways-rl"
  | "sideways-lr";

/** Writing modes whose lines run vertically on the page. */
export type QuireVerticalWritingMode = Exclude<QuireWritingMode, "horizontal-tb">;

/**
 * Projection between a physical content rectangle and the logical horizontal
 * frame its vertical content is laid out in.
 *
 * The logical frame shares the physical rectangle's top-left corner so a
 * translation of the owning cell moves logical and physical geometry alike;
 * only its width and height are swapped.
 */
export interface QuireWritingModeFrame {
  /** Vertical writing mode of the content. */
  readonly mode: QuireVerticalWritingMode;
  /** Content rectangle in document coordinates. */
  readonly physical: QuireRect;
  /** Logical frame: line length as width, column extent as height. */
  readonly logical: QuireRect;
  /** Maps logical points to physical document points. */
  readonly toPhysical: QuireAffineTransform;
  /** Maps physical document points to logical points. */
  readonly toLogical: QuireAffineTransform;
}

/**
 * Unicode vertical orientation (UAX #50) of one code point.
 *
 * - `U`: upright, the glyph keeps its horizontal orientation.
 * - `R`: rotated clockwise with the line.
 * - `Tu`: needs a vertical glyph; upright when the font has none.
 * - `Tr`: needs a vertical glyph; rotated when the font has none.
 */
export type QuireVerticalOrientation = "U" | "R" | "Tu" | "Tr";
