/** @param number - Parsed native number. @param literal - Canonical decimal spelling.
 * @returns Whether Excel can retain its significant digits and magnitude. */
export function fitsExcelNumber(number: number, literal: string): boolean {
  const coefficient = literal.split(/[eE]/u, 1)[0]!;
  const significant = coefficient.replace(/\D/gu, "").replace(/^0+|0+$/gu, "");
  if (significant.length > 15) return false;
  if (significant.length === 0) return true;
  return Math.abs(number) >= 2.2250738585072014e-308 && Math.abs(number) <= 9.99999999999999e307;
}
