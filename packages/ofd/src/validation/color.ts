import type { OFDValidationIssue } from "../document/types";
import type { OFDColor, OFDGradient } from "../model/types";
import { hasFiniteOFDNumbers, isOFDPositiveFinite } from "./numbers";

/**
 * Validates one direct color value.
 *
 * @param color - Optional color.
 * @param pageIndex - Owning page index.
 * @param objectIndex - Stable object index.
 * @param issues - Mutable issue sink.
 */
export function validateOFDColor(
  color: OFDColor | undefined,
  pageIndex: number,
  objectIndex: number,
  issues: OFDValidationIssue[]
): void {
  if (!color) {
    return;
  }
  const { gradient } = color, colors = [color, ...(gradient?.stops ?? []).map(stop => stop.color)];
  const values = colors.flatMap(({ value, alpha }) => [...value, alpha ?? 255]);
  if (values.some(value => !Number.isInteger(value) || value < 0 || value > 255) || (gradient && !isValidGradient(gradient))) {
    issues.push({
      code: "invalid-color",
      message: `Page ${pageIndex} object ${objectIndex} has an invalid color.`,
      pageIndex,
      objectIndex
    });
  }
}

/** @param gradient - Gradient. @returns Whether its geometry is finite and its positions ascend from 0 through 1. */
function isValidGradient(gradient: OFDGradient): boolean {
  const { stops } = gradient;
  const points = gradient.type === "axial" ? [gradient.start, gradient.end] : [gradient.center];
  return stops.length > 1 && hasFiniteOFDNumbers(points.flatMap(({ x, y }) => [x, y]))
    && (gradient.type === "axial" || isOFDPositiveFinite(gradient.radius))
    && stops.every(({ position }, index) => position >= (stops[index - 1]?.position ?? 0) && position <= 1);
}
