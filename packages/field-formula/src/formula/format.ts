import { failFormula } from "./failure";
import { compileFieldNumberPicture } from "../number/picture";
import { renderFieldNumberPicture } from "../number/render";

/** @param value - Finite real. @param digits - Decimal precision. @returns Decimal half-away-from-zero rounded value. */
export function roundFieldFormula(value: number, digits: number): number {
  digits = Math.floor(digits);
  if (digits < -14 || digits > 14) failFormula("unsupported-formula-precision");
  const [coefficient, exponent = "0"] = Math.abs(value).toString().split("e");
  const shifted = Number(`${coefficient}e${Number(exponent) + digits}`);
  const rounded = Math.round(shifted);
  const [roundedCoefficient, roundedExponent = "0"] = rounded.toString().split("e");
  const result = Number(`${roundedCoefficient}e${Number(roundedExponent) - digits}`) * Math.sign(value);
  if (!Number.isFinite(result)) failFormula("formula-numeric-overflow");
  return Object.is(result, -0) ? 0 : result;
}

/** @param picture - Exact Word numeric switch. @returns Whether all display items are admitted. */
export function isFieldFormulaPicture(picture: string): boolean {
  return compileFieldNumberPicture(picture) !== undefined;
}

/** @param value - Finite calculated value. @param picture - Admitted picture or default. @returns Word-style numeric display. */
export function formatFieldFormula(value: number, picture: string | null): string {
  if (!Number.isFinite(value) || Math.abs(value) >= 1e15) failFormula("formula-numeric-overflow");
  if (picture === null) return String(roundFieldFormula(value, 2));
  const sections = compileFieldNumberPicture(picture);
  if (!sections) failFormula("unsupported-number-picture");
  const section = sections[value === 0 && sections.length === 3 ? 2 : value < 0 && sections.length > 1 ? 1 : 0]!;
  const magnitude = Math.abs(roundFieldFormula(value, section.fraction.length));
  if (magnitude >= 1e15) failFormula("formula-numeric-overflow");
  return renderFieldNumberPicture(magnitude, section, value < 0 && sections.length === 1);
}

/** @param text - Plain source cell or bookmark display. @returns One numeric value, or undefined for ordinary nonnumeric text. */
export function readFieldFormulaNumber(text: string): number | undefined {
  const source = text.trim();
  if (!/^-?(?:[0-9]+(?:\.[0-9]*)?|[0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]*)?|\.[0-9]+)%?$/u.test(source)) return undefined;
  const value = Number(source.replace(/[, %]/gu, "")) / (source.endsWith("%") ? 100 : 1);
  return Number.isFinite(value) ? value : undefined;
}
