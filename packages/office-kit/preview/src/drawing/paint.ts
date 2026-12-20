import type { getShapeEffects } from '@quirekit/office-kit-pptx';

/**
 * @param radians - Clockwise paint angle in shape coordinates.
 * @param aspect - Width over height, or one for a scaled gradient.
 * @returns The end of the gradient relative to the unit box center.
 */
export function gradientExtent(radians: number, aspect: number) {
  // SVG measures distance along the gradient in its unit box. Convert the
  // pixel-space color slope before projecting the two farthest corners.
  const x = Math.cos(radians) * aspect;
  const y = Math.sin(radians);
  const half = (Math.abs(x) + Math.abs(y)) / (2 * (x * x + y * y));
  return { dx: x * half, dy: y * half };
}

/**
 * @param shadow - Native outer shadow, independent of adjacent glow filters.
 * @param result - Unique local filter result consumed by the outer layer merge.
 * @returns Filter primitives that contribute only the shadow below the source.
 */
export function outerShadow(
  shadow: Extract<ReturnType<typeof getShapeEffects>[number], { kind: 'outerShdw' }>,
  result: string,
) {
  const radians = (shadow.angleDeg * Math.PI) / 180;
  const dx = ((shadow.distEmu * Math.cos(radians)) / 9525).toFixed(2);
  const dy = ((shadow.distEmu * Math.sin(radians)) / 9525).toFixed(2);
  const blur = (shadow.blurEmu / 9525 / 2).toFixed(2);
  const color = shadow.color || '#000000';
  const opacity = (shadow.opacity ?? 1).toFixed(3);
  const { scaleX = 1, scaleY = 1, skewX = 0, skewY = 0 } = shadow;
  // The editor uses the drop-shadow primitive to place a perspective copy.
  if (scaleX !== 1 || scaleY !== 1 || skewX || skewY) {
    return `<feDropShadow in="SourceGraphic" dx="${dx}" dy="${dy}" stdDeviation="${blur}" flood-color="${color}" flood-opacity="${opacity}" result="${result}"/>`;
  }
  // Some SVG rasterizers ignore feDropShadow. Filtering the alpha separately
  // also keeps a translucent source from being painted a second time.
  return (
    `<feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="${result}Blur"/>` +
    `<feOffset in="${result}Blur" dx="${dx}" dy="${dy}" result="${result}Offset"/>` +
    `<feFlood flood-color="${color}" flood-opacity="${opacity}" result="${result}Tint"/>` +
    `<feComposite in="${result}Tint" in2="${result}Offset" operator="in" result="${result}"/>`
  );
}
