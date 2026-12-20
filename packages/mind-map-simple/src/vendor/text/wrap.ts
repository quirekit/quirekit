/** Interpolation steps before falling back to bisection, which bounds irregular text. */
const INTERPOLATIONS = 4;

/**
 * Wraps one paragraph at the widest prefix that fits, as a character-by-character scan would.
 * Width grows with the prefix, so each break is found by interpolating between known widths
 * instead of measuring every prefix; every measurement forces a browser layout.
 * @param text - Paragraph without line breaks.
 * @param limit - Maximum line width.
 * @param measure - Rendered width of a candidate line.
 * @returns Lines in order; an empty paragraph has none.
 */
export function wrapSimpleText(text: string, limit: number, measure: (line: string) => number): string[] {
  const lines: string[] = [];
  let rest = text;
  while (rest) {
    const length = breakAt(rest, limit, measure);
    lines.push(rest.slice(0, length));
    rest = rest.slice(length);
  }
  return lines;
}

/** @param text - Remaining paragraph. @param limit - Maximum width. @param measure - Width authority. @returns Characters on the next line, at least one. */
function breakAt(text: string, limit: number, measure: (line: string) => number): number {
  let high = text.length, highWidth = measure(text);
  if (highWidth <= limit) return high;
  // `low` always fits and `high` never does; a single character stays on its line even when too wide.
  let low = 0, lowWidth = 0;
  for (let step = 0; high - low > 1; step++) {
    const guess = step < INTERPOLATIONS && highWidth > lowWidth
      ? low + Math.round((limit - lowWidth) / (highWidth - lowWidth) * (high - low)) : (low + high) >> 1;
    const next = Math.min(high - 1, Math.max(low + 1, guess)), width = measure(text.slice(0, next));
    if (width <= limit) { low = next; lowWidth = width; } else { high = next; highWidth = width; }
  }
  const length = Math.max(1, low);
  // A surrogate pair is one character and never spans two lines.
  if (!isHighSurrogate(text.charCodeAt(length - 1)) || length >= text.length) return length;
  return length > 1 ? length - 1 : length + 1;
}

/** @param code - UTF-16 unit. @returns Whether it starts a surrogate pair. */
function isHighSurrogate(code: number): boolean { return code >= 0xd800 && code <= 0xdbff; }
