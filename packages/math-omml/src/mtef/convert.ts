import { element } from "../xml/build";
import { LineConverter } from "./lines";
import { readEquation } from "./read";
import { MtefProblem, type LegacyEquationConversion } from "./types";

/**
 * Converts an Equation Editor 3 or MathType equation to a Word formula.
 * The bytes are the `Equation Native` stream of the embedded object. An equation with any part Word formulas
 * cannot hold is refused as a whole, so a caller never replaces the original with an incomplete formula.
 * @param stream - Stream bytes.
 * @returns Preserve-order `m:oMath`, or every reason the equation cannot be converted.
 */
export function convertLegacyEquation(stream: Uint8Array): LegacyEquationConversion {
  try {
    const { generation, body } = readEquation(stream);
    const converter = new LineConverter(generation);
    const content = body.rows.length === 1 ? converter.line(body.rows[0]) : [converter.pile(body)];
    if (converter.problems.length > 0) return { ok: false, problems: converter.problems };
    if (content.length === 0 || body.rows.length === 0) return { ok: false, problems: [{ code: "empty" }] };
    return { ok: true, element: element("m:oMath", content) };
  } catch (error) {
    if (error instanceof MtefProblem) return { ok: false, problems: [{ code: error.code, detail: error.detail }] };
    throw error;
  }
}
