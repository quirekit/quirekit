import {
  createWordParagraphCharacterMeasurement,
  createWordParagraphDxaMeasurement
} from "../model";
import type {
  WordParagraphFormatting,
  WordParagraphMeasurement
} from "../types";

/**
 * Reads LitAST indentation into logical Word paragraph measurements.
 *
 * @param value - Candidate LitAST indent record.
 * @returns Logical start, end, and signed first-line indentation.
 */
export function litAstIndentationToWord(
  value: unknown
): WordParagraphFormatting["indentation"] {
  const indent = readRecord(value);
  if (indent === undefined) return { start: null, end: null, firstLine: null };
  const start = readSideMeasurement(indent.leftChars, indent.left);
  const end = readSideMeasurement(indent.rightChars, indent.right);
  const first = readMeasurement(indent.firstLineChars, indent.firstLine);
  const hanging = readMeasurement(indent.hangingChars, indent.hanging);
  // Hanging supersedes a competing first-line setting. A character reset still
  // permits the physical first-line value carried by the same producer.
  const firstLine = hanging?.unit === "character" && hanging.value === 0 && first !== null
    ? first : negateMeasurement(hanging) ?? first;
  // Character-based hanging is stored with the before-text edge; layout consumes
  // the following-line position. Keep the sum relative to the paragraph pitch.
  const beforeChars = indent.leftChars;
  if (firstLine?.unit === "character" && firstLine.value < 0 && typeof beforeChars === "number" && Number.isFinite(beforeChars)) {
    return { start: createWordParagraphCharacterMeasurement(beforeChars - firstLine.value), end, firstLine };
  }
  return { start, end, firstLine };
}

/**
 * Writes current logical indentation back to LitAST physical fields.
 *
 * @param target - Mutable paragraph attrs.
 * @param value - Canonical indentation record.
 */
export function writeWordIndentationToLitAst(
  target: Record<string, unknown>,
  value: unknown
): void {
  const next = wordIndentationToLitAst(value);
  const original = readRecord(target.indent);
  const before = original && wordIndentationToLitAst(litAstIndentationToWord(original));
  if (next === undefined) {
    // A source that resolves to nothing, such as zero characters alone, stays as it was written.
    if (before !== undefined) delete target.indent;
    return;
  }
  const result = { ...next };
  // Preserve paired source units on any axis whose encoded value did not change.
  if (before && original) {
    for (const group of [["left", "leftChars"], ["right", "rightChars"], ["firstLine", "firstLineChars", "hanging", "hangingChars"]]) {
      if (group.some(key => before[key] !== next[key])) continue;
      for (const key of group) {
        if (original[key] === undefined) delete result[key];
        else result[key] = original[key];
      }
    }
  }
  target.indent = result;
}

/**
 * Converts canonical indentation into LitAST physical fields.
 *
 * @param value - Canonical indentation record.
 * @returns LitAST indentation or undefined when no measurement is present.
 */
export function wordIndentationToLitAst(
  value: unknown
): Readonly<Record<string, unknown>> | undefined {
  const indentation = readRecord(value);
  if (indentation === undefined) return undefined;
  const indent: Record<string, unknown> = {};
  writeMeasurement(indent, "left", "leftChars", indentation.start, false);
  writeMeasurement(indent, "right", "rightChars", indentation.end, false);
  const firstLine = readRecord(indentation.firstLine);
  const isHanging = typeof firstLine?.value === "number" && firstLine.value < 0;
  writeMeasurement(
    indent,
    isHanging ? "hanging" : "firstLine",
    isHanging ? "hangingChars" : "firstLineChars",
    firstLine,
    isHanging
  );
  if (typeof indent.leftChars === "number" && typeof indent.hangingChars === "number") {
    indent.leftChars -= indent.hangingChars;
  } else if (indent.leftChars === 0) {
    // Zero characters alone inherit; a zero length beside them clears the inherited indent.
    indent.left = 0;
  }
  if (indent.rightChars === 0) indent.right = 0;
  return Object.keys(indent).length === 0 ? undefined : indent;
}

/**
 * Reads character-relative or absolute input into one canonical measurement.
 *
 * @param characterValue - Hundredths-of-character source value.
 * @param dxaValue - Twip source value.
 * @returns Preferred measurement or null.
 */
function readMeasurement(
  characterValue: unknown,
  dxaValue: unknown
): WordParagraphMeasurement | null {
  const hasCharacters = typeof characterValue === "number" && Number.isFinite(characterValue);
  const hasTwips = typeof dxaValue === "number" && Number.isFinite(dxaValue);
  if (hasCharacters && (characterValue !== 0 || !hasTwips || dxaValue === 0)) {
    return createWordParagraphCharacterMeasurement(characterValue);
  }
  if (hasTwips) return createWordParagraphDxaMeasurement(dxaValue);
  return null;
}

/**
 * Reads a start or end indent, which Word inherits when it is written as zero characters alone.
 *
 * @param characterValue - Hundredths-of-character source value.
 * @param dxaValue - Twip source value.
 * @returns Preferred measurement or null.
 */
function readSideMeasurement(characterValue: unknown, dxaValue: unknown): WordParagraphMeasurement | null {
  return characterValue === 0 && dxaValue === undefined ? null : readMeasurement(characterValue, dxaValue);
}

/**
 * Negates a hanging measurement into the signed first-line convention.
 *
 * @param value - Positive hanging amount.
 * @returns Negative first-line delta or null.
 */
function negateMeasurement(value: WordParagraphMeasurement | null): WordParagraphMeasurement | null {
  return value === null ? null : { ...value, value: -Math.abs(value.value) };
}

/**
 * Writes one canonical measurement to its LitAST unit field.
 *
 * @param target - Mutable indent record.
 * @param dxaKey - Absolute field name.
 * @param characterKey - Character field name.
 * @param value - Candidate measurement.
 * @param absolute - Whether a negative signed value should become positive.
 */
function writeMeasurement(
  target: Record<string, unknown>,
  dxaKey: string,
  characterKey: string,
  value: unknown,
  absolute: boolean
): void {
  const measurement = readRecord(value);
  if (measurement === undefined || typeof measurement.value !== "number") return;
  const amount = absolute ? Math.abs(measurement.value) : measurement.value;
  if (measurement.unit === "character") target[characterKey] = amount;
  if (measurement.unit === "dxa") target[dxaKey] = amount;
}

/**
 * Reads one record without accepting arrays.
 *
 * @param value - Candidate record.
 * @returns Record or undefined.
 */
function readRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Readonly<Record<string, unknown>>
    : undefined;
}
