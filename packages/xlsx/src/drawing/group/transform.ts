import type { XlsxGroupMatrix, XlsxGroupMemberFrame, XlsxGroupRect } from "./types";

/** @param parent - Matrix from the containing coordinates into the root group.
 * @param child - Matrix from the member into the containing coordinates. @returns Their composed projection. */
export function composeXlsxGroupTransforms([a, b, c, d, e, f]: XlsxGroupMatrix,
  [left, up, right, down, x, y]: XlsxGroupMatrix): XlsxGroupMatrix {
  return [a * left + c * up, b * left + d * up, a * right + c * down, b * right + d * down, a * x + c * y + e, b * x + d * y + f];
}

/** @param frame - Output rectangle before its transform. @param domain - Input coordinate domain.
 * @param rotation - Clockwise degrees. @param flipX - Reflect about the vertical center. @param flipY - Reflect about the horizontal center.
 * @returns Child-to-parent matrix, scaling the child coordinates before rotation and reflections. */
export function xlsxGroupTransform(frame: XlsxGroupRect, domain: XlsxGroupRect, rotation: number, flipX: boolean, flipY: boolean): XlsxGroupMatrix {
  const { x, y, width, height } = frame;
  const scaleX = (domain.width ? width / domain.width : 1) * (flipX ? -1 : 1);
  const scaleY = (domain.height ? height / domain.height : 1) * (flipY ? -1 : 1);
  const centerX = x + width / 2, centerY = y + height / 2;
  const radians = rotation * Math.PI / 180, exact = rotation % 90 === 0;
  const cosine = exact ? Math.round(Math.cos(radians)) : Math.cos(radians), sine = exact ? Math.round(Math.sin(radians)) : Math.sin(radians);
  const offsetX = x + (flipX ? width : 0) - domain.x * scaleX - centerX;
  const offsetY = y + (flipY ? height : 0) - domain.y * scaleY - centerY;
  return [cosine * scaleX, sine * scaleX, -sine * scaleY, cosine * scaleY,
    centerX + cosine * offsetX - sine * offsetY, centerY + sine * offsetX + cosine * offsetY];
}

/** @param matrix - Matrix from the member's local native coordinates into root CSS pixels.
 * @param width - Member width in its own units. @param height - Member height in its own units.
 * @returns Physical content dimensions and the remaining affine transform. */
export function xlsxGroupMemberFrame([a, b, c, d, e, f]: XlsxGroupMatrix, width: number, height: number): XlsxGroupMemberFrame | undefined {
  const horizontal = Math.hypot(a, b), vertical = Math.hypot(c, d);
  const across = width * horizontal, down = height * vertical;
  if (![across, down, e, f].every(Number.isFinite) || !across && !down) return;
  // WPS may use small integer units for children. Lay out text and strokes in physical pixels.
  const transform: XlsxGroupMatrix = [a / (horizontal || 1) || 0, b / (horizontal || 1) || 0, c / (vertical || 1) || 0, d / (vertical || 1) || 0, e, f];
  return { width: across, height: down, transform };
}
