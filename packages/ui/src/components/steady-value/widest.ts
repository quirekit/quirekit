/**
 * Picks the text a changing number must reserve room for, so its neighbours stay in place.
 * @param texts - The same wording at the ends of its range.
 * @returns The longest text; digits share one width, so the longest is also the widest.
 */
export function widestText(texts: readonly string[]): string {
  return texts.reduce((widest, text) => text.length > widest.length ? text : widest, "");
}

/**
 * Finds the widest value text a slider can show.
 * @param range - Bounds, step, thumb count and unit.
 * @returns The text to reserve room for.
 */
export function widestSliderText(range: Readonly<{
  /** Lowest value. */ min: number;
  /** Highest value. */ max: number;
  /** Distance between values, which decides the decimals shown. */ step: number;
  /** Number of thumbs whose values are joined. */ count: number;
  /** Text after the values. */ unit: string;
}>): string {
  const decimals = Math.max(decimalPlaces(range.min), decimalPlaces(range.step));
  return widestText([range.min, range.max].map(end =>
    Array.from({ length: range.count }, () => end.toFixed(decimals)).join(" – ") + range.unit));
}

/** @param value - A finite number. @returns Decimals in its shortest notation. */
function decimalPlaces(value: number): number {
  return String(value).split(".")[1]?.length ?? 0;
}
