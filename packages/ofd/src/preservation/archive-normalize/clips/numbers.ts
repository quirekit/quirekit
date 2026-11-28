import { OFDSourceError } from "../../error";

/** Number of integer units per millimetre at the writer's six-decimal precision. */
export const clipUnit = 1_000_000n;

/** @param source - One standard decimal token. @returns The exact value in units of 10⁻⁶, with no rounding. */
export function clipNumber(source: string): bigint {
  const parts = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/u.exec(source);
  if (!parts || !Number.isFinite(Number(source)) || (!parts[2] && !parts[3])) {
    throw new OFDSourceError("Invalid archive clip coordinate.");
  }
  const [, sign, whole, fraction = "", exponent = "0"] = parts;
  const digits = `${whole}${fraction}`.replace(/^0+/u, "");
  if (!digits) return 0n;
  const coefficient = digits.replace(/0+$/u, "");
  const points = 6 + Number(exponent) - fraction.length + digits.length - coefficient.length;
  if (!Number.isSafeInteger(points) || points < 0) throw new OFDSourceError("Archive clip coordinate exceeds supported precision.");
  return BigInt(`${sign === "-" ? "-" : ""}${coefficient}`) * 10n ** BigInt(points);
}

/** @param value - Decoded standard attribute. @param count - Number of expected plain numeric operands.
 * @returns Exact operands in their source order.
 */
export function clipNumbers(value: string | undefined, count: number): readonly bigint[] {
  const tokens = value?.trim().split(/\s+/u);
  if (tokens?.length !== count) throw new OFDSourceError("Invalid archive clip attribute.");
  return tokens.map(clipNumber);
}
