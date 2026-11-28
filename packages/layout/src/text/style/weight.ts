/** Weight keywords and numeric weights in the shorthand prefix. */
const weightTokenPattern = /^(?:normal|bold|bolder|lighter|[1-9]00)$/u;

/**
 * Resolves the CSS `bolder` weight one step above an inherited weight.
 *
 * @param weight - Numeric CSS weight.
 * @returns 400, 700, or 900 following the CSS Fonts relative-weight table.
 */
export function resolveQuireBolderFontWeight(weight: number): number {
  if (weight < 350) return 400;
  if (weight < 550) return 700;
  return 900;
}

/**
 * Installs the weight named by a font face into a CSS font shorthand.
 *
 * A `bold` token means the run is also bold, so the face becomes one step
 * bolder instead of jumping to 700. A 400 result writes no weight token.
 *
 * @param font - CSS font shorthand whose prefix may contain `bold`.
 * @param faceWeight - Weight named by the run's font face.
 * @returns Shorthand carrying the effective numeric weight.
 */
export function applyQuireFontFaceWeight(font: string, faceWeight: number): string {
  if (faceWeight === 400) return font;
  const sizeIndex = font.search(/\d+(?:\.\d+)?px/u);
  if (sizeIndex < 0) return font;
  const tokens = font.slice(0, sizeIndex).trim().split(/\s+/u).filter((token) => token.length > 0);
  const bold = tokens.includes("bold");
  const weight = bold ? resolveQuireBolderFontWeight(faceWeight) : faceWeight;
  const prefix = tokens.filter((token) => !weightTokenPattern.test(token));
  if (weight !== 400) prefix.push(String(weight));
  const suffix = font.slice(sizeIndex);
  return prefix.length === 0 ? suffix : `${prefix.join(" ")} ${suffix}`;
}
