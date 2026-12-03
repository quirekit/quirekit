/** @param code - Native number format. @param elapsed - Placeholder for time duration tokens, when needed.
 * @returns Same-length format with literals, modifiers and layout operands masked. */
export function maskWorkbookNumberFormat(code: string, elapsed = "h"): string {
  return code.replace(/"(?:[^"]|"")*"|[\\_*][\s\S]|\[[^\]]*\]/gu, token =>
    /^\[(?:h+|m+|s+)\]$/iu.test(token) ? elapsed.padEnd(token.length, " ") : " ".repeat(token.length));
}
