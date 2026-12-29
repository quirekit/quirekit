import { fitMathFontSize, type MathSurfaceRect } from '@quirekit/math';

/**
 * Converts neutral content pixels into consumer-owned overlay styles.
 * @param rect - Numeric core/browser rectangle.
 * @returns Explicit CSS dimensions, or no decoration.
 */
export function mathRectStyle(rect: MathSurfaceRect | undefined) {
  return rect ? { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` } : undefined;
}

/**
 * Measures the mounted formula graphic against its scrollable viewport.
 * @param element - Theme and viewport owner.
 * @param current - Graphic width in em.
 * @returns Font size in CSS pixels.
 */
export function measureMathSize(element: HTMLElement, current: number) {
  const style = getComputedStyle(element);
  const available = element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const minimum = parseFloat(style.getPropertyValue('--qk-math-editor-min-size'));
  return fitMathFontSize(current, { available, base: parseFloat(style.fontSize), ...(minimum > 0 ? { minimum } : {}) });
}
