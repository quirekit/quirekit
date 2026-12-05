/** @param code - Native number format. @param elapsed - Placeholder for time duration tokens, when needed.
 * @returns Same-length format with literals, modifiers and layout operands masked. */
export function maskWorkbookNumberFormat(code: string, elapsed = "h"): string {
  return code.replace(/"(?:[^"]|"")*"|[\\_*][\s\S]|\[[^\]]*\]/gu, token =>
    /^\[(?:h+|m+|s+)\]$/iu.test(token) ? elapsed.padEnd(token.length, " ") : " ".repeat(token.length));
}

/** @param code - Effective Excel number format. @param value - Numeric cell value that selects the format section.
 * @returns Whether the number is displayed as a calendar date or date and time. */
export function isWorkbookCalendarFormat(code: string, value: number): boolean {
  const sections = maskWorkbookNumberFormat(code).split(";");
  const section = sections[value === 0 && sections.length > 2 ? 2 : value < 0 && sections.length > 1 ? 1 : 0]!.toLowerCase();
  return /[yd]/u.test(section) || section.includes("m") && !/[hs]/u.test(section) || /\[\$-f800\]/iu.test(code);
}
