import { WorkbookError } from "../../../model/error";

/** Fifteen digits fit in an Excel input and can be accumulated as exact integers in JavaScript. */
const maximumUnits = 999_999_999_999_999;

/** @param value - Original workbook scalar. @param decimals - Number of fractional places.
 * @returns Signed integer units rounded half away from zero, or null for invalid amounts. */
export function reconciliationAmount(value: unknown, decimals: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const [mantissa, exponent = "0"] = String(Math.abs(value)).split("e");
  const [whole, fraction = ""] = mantissa!.split(".");
  const shift = decimals + Number(exponent) - fraction.length;
  const digits = BigInt(whole! + fraction);
  let units;
  if (shift < 0) {
    const denominator = 10n ** BigInt(-shift);
    units = (digits + denominator / 2n) / denominator;
  } else {
    units = digits * (10n ** BigInt(shift));
  }
  const magnitude = Number(units);
  if (magnitude > maximumUnits) return null;
  return value < 0 && magnitude ? -magnitude : magnitude;
}

/** @param sum - Sum of magnitudes in the current currency. @param units - Next eligible amount.
 * @returns Updated safe precision budget. */
export function addReconciliationMagnitude(sum: number, units: number): number {
  const next = sum + Math.abs(units);
  if (next > maximumUnits) {
    throw new WorkbookError("resource-limit", "The selected amounts exceed Excel precision at these decimal places. Use a smaller range or fewer decimal places.");
  }
  return next;
}
