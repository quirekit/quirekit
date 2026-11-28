/** Largest raise or lowering Word accepts, in points. */
const maximumPosition = 1584;

/**
 * @param value - Candidate signed offset in points.
 * @returns Whether it is a Word text position: whole half-points within ±1584 pt (ST_SignedHpsMeasure).
 */
export function isTextPosition(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && Number.isInteger(value * 2) && Math.abs(value) <= maximumPosition;
}

/**
 * @param attributes - Mark attributes.
 * @returns Direct raise (positive) or lowering (negative) in points, or undefined.
 */
export function readTextPosition(attributes: Readonly<Record<string, unknown>>): number | undefined {
  return isTextPosition(attributes.position) ? attributes.position : undefined;
}

/**
 * @param attributes - Mutable mark attributes.
 * @param value - Offset in points, or null to resume inheritance.
 */
export function writeTextPosition(attributes: Record<string, unknown>, value: number | null): void {
  attributes.position = value;
}

/**
 * @param source - Source run properties.
 * @param target - Destination run properties.
 * @param path - Diagnostic path.
 */
export function copyTextPosition(source: Readonly<Record<string, unknown>>, target: Record<string, unknown>, path: string): void {
  const value = source.position;
  if (value === undefined || value === null) return;
  if (!isTextPosition(value)) throw new TypeError(`Unsupported textStyle.position at ${path}; expected whole half-points within ±1584 pt.`);
  target.position = value;
}
