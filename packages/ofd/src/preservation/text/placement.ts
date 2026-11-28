import type { OFDTextCode } from "../../model/types";
import { OFDSourceError } from "../error";
import { sourceNumber } from "../model/matrix";

/** Maximum code points and expanded offsets retained per TextCode. */
const maximumCodePoints = 100_000;

/**
 * Copies and validates an explicitly positioned Unicode text run.
 * @param code - Caller-owned text and geometry.
 * @returns Immutable independent positioning data.
 */
export function copySourceTextCode(code: OFDTextCode): OFDTextCode {
  if (
    !code ||
    typeof code.text !== "string" ||
    !Number.isFinite(code.x) ||
    !Number.isFinite(code.y) ||
    typeof code.x !== "number" ||
    typeof code.y !== "number"
  ) {
    throw new OFDSourceError("TextCode requires Unicode text and finite coordinates.");
  }

  const characters = Array.from(code.text);

  if (
    characters.length > maximumCodePoints ||
    characters.some(character => /^[\ud800-\udfff]$/u.test(character))
  ) {
    throw new OFDSourceError("TextCode must contain bounded Unicode scalar text.");
  }
  for (const delta of [code.deltaX, code.deltaY]) {
    if (
      delta !== undefined &&
      (!Array.isArray(delta) ||
        delta.length !== Math.max(0, characters.length - 1) ||
        Array.from(delta).some(value => typeof value !== "number" || !Number.isFinite(value)))
    ) {
      throw new OFDSourceError(
        "TextCode deltas must contain one finite offset per code-point transition."
      );
    }
  }
  return Object.freeze({
    text: code.text,
    x: code.x,
    y: code.y,
    ...(code.deltaX?.length ? { deltaX: Object.freeze([...code.deltaX]) } : {}),
    ...(code.deltaY?.length ? { deltaY: Object.freeze([...code.deltaY]) } : {})
  });
}

/**
 * Expands a compact OFD numeric queue with bounded g repetition.
 * @param value - Original attribute, or undefined for the zero-displacement default.
 * @returns Expanded independent queue when present.
 */
export function parseSourceDeltas(value: string | undefined): readonly number[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!value.trim()) {
    return Object.freeze([]);
  }

  const tokens = value.trim().split(/\s+/u);
  const result: number[] = [];

  for (let index = 0; index < tokens.length; index++) {
    let count = 1;

    if (tokens[index] === "g") {
      count = sourceNumber(tokens[++index] ?? "");
      // Some producers write `g 0 v`, which repeats nothing.
      if (!Number.isSafeInteger(count) || count < 0) {
        throw new OFDSourceError("Invalid TextCode repetition count.");
      }
      index++;
    }

    const number = sourceNumber(tokens[index] ?? "");

    if (result.length + count > maximumCodePoints) {
      throw new OFDSourceError("TextCode delta limit exceeded.");
    }
    for (let repeat = 0; repeat < count; repeat++) {
      result.push(number);
    }
  }
  return Object.freeze(result);
}

/**
 * Compares complete run values to restore the original source on reversal.
 * @param left - First positioned run.
 * @param right - Second positioned run.
 * @returns Whether text and effective positioning match.
 */
export function sameSourceTextCode(left: OFDTextCode, right: OFDTextCode): boolean {
  return (
    left.text === right.text &&
    left.x === right.x &&
    left.y === right.y &&
    sameOffsets(left.deltaX, right.deltaX) &&
    sameOffsets(left.deltaY, right.deltaY)
  );
}

/**
 * Compares an optional displacement queue, treating an absent queue as all zeroes.
 * @param left - First queue.
 * @param right - Second queue.
 * @returns Whether both describe identical displacements.
 */
export function sameOffsets(
  left: readonly number[] | undefined,
  right: readonly number[] | undefined
): boolean {
  if (left === undefined) {
    return right === undefined || right.every(value => value === 0);
  }
  if (right === undefined) {
    return left.every(value => value === 0);
  }
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
