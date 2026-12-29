import type { NibContact } from "./types";

/** @param nib - Projected contact. @param x - Horizontal normal. @param y - Vertical normal.
 * @returns Point on the ellipse with this outward normal. The normal need not have unit length.
 */
function edge(nib: NibContact, x: number, y: number): number[] {
  const dx = nib.xx * x + nib.xy * y;
  const dy = nib.xy * x + nib.yy * y;
  const radius = Math.sqrt(x * dx + y * dy);
  return [nib.x + dx / radius, nib.y + dy / radius];
}

/** @param side - Ordered contour vertices. @param nib - Footprint at a turn or endpoint.
 * @param from - Incoming normal in radians. @param sweep - Signed change in normal.
 */
function arc(side: number[][], nib: NibContact, from: number, sweep: number): void {
  const steps = Math.ceil(Math.abs(sweep) * 10 / Math.PI);
  for (let i = 1; i < steps; i++) {
    const a = from + sweep * i / steps;
    side.push(edge(nib, Math.cos(a), Math.sin(a)));
  }
}

/** @param a - Previous contact. @param b - Next contact. @param dx - Horizontal displacement.
 * @param dy - Vertical displacement. @param length - Segment length. @returns The two outward tangent angles.
 */
function tangents(a: NibContact, b: NibContact, dx: number, dy: number, length: number) {
  const tx = dx / length, ty = dy / length;
  const nx = -ty, ny = tx;
  const ha = Math.sqrt(a.xx * nx * nx + 2 * a.xy * nx * ny + a.yy * ny * ny);
  const hb = Math.sqrt(b.xx * nx * nx + 2 * b.xy * nx * ny + b.yy * ny * ny);
  if (Math.abs(hb - ha) < 1e-6) {
    return { left: Math.atan2(ny, nx), right: Math.atan2(-ny, -nx) };
  }

  // Map the average contact ellipse to a circle to account for changing pressure along the segment.
  // The common tangent is exact at fixed aspect and angle. Near containment keep both sides distinct.
  const xx = (a.xx + b.xx) / 2, xy = (a.xy + b.xy) / 2, yy = (a.yy + b.yy) / 2;
  const area = Math.sqrt(xx * yy - xy * xy);
  const slope = (hb - ha) * 2 * area / (length * (ha * ha + hb * hb));
  const sine = Math.max(-0.999, Math.min(0.999, slope));
  const cosine = Math.sqrt(1 - sine * sine);
  const x = (xy * ty - yy * tx) * sine / area;
  const y = (xy * tx - xx * ty) * sine / area;
  return {
    left: Math.atan2(y + ny * cosine, x + nx * cosine),
    right: Math.atan2(y - ny * cosine, x - nx * cosine)
  };
}

/** @param side - Ordered edge. @param nib - Footprint at a turn. @param before - Incoming normal.
 * @param after - Outgoing normal. @param direction - Sign of an outside turn on this side.
 */
function join(side: number[][], nib: NibContact, before: number, after: number, direction: number): void {
  let turn = after - before;
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  if (Math.abs(turn) < 0.42) {
    const angle = before + turn / 2;
    side.push(edge(nib, Math.cos(angle), Math.sin(angle)));
    return;
  }
  side.push(edge(nib, Math.cos(before), Math.sin(before)));
  if (turn * direction > 0) arc(side, nib, before, turn);
  side.push(edge(nib, Math.cos(after), Math.sin(after)));
}

/** @param contacts - Nib footprints in writing order.
 * @returns Ordered quadratic controls for a single nonzero fill, including reverse turns and dots.
 */
export function nibEnvelope(contacts: readonly NibContact[]): number[][] {
  if (!contacts.length) return [];
  const forward: number[][] = [], back: number[][] = [];
  const first = contacts[0]!;
  let last = first, left = 0, right = 0, startLeft = 0, startRight = 0;
  for (let i = 1; i < contacts.length; i++) {
    const next = contacts[i]!;
    const dx = next.x - last.x, dy = next.y - last.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-6) continue;
    const normals = tangents(last, next, dx, dy, length);
    if (!forward.length) {
      startLeft = normals.left;
      startRight = normals.right;
      forward.push(edge(first, Math.cos(startLeft), Math.sin(startLeft)));
      back.push(edge(first, Math.cos(startRight), Math.sin(startRight)));
    } else {
      // Keep the outside of the bend round even when the tip reverses over its own ink.
      join(forward, last, left, normals.left, -1);
      join(back, last, right, normals.right, 1);
    }
    left = normals.left;
    right = normals.right;
    last = next;
  }
  if (!forward.length) {
    forward.push(edge(first, 1, 0));
    arc(forward, first, 0, -2 * Math.PI);
    return forward;
  }
  // Walk the trailing edge in reverse. The cap of an opening nib can span more than a half-circle.
  forward.push(edge(last, Math.cos(left), Math.sin(left)));
  arc(forward, last, left, right < left ? right - left : right - left - 2 * Math.PI);
  back.push(edge(last, Math.cos(right), Math.sin(right)));
  for (let i = back.length - 1; i >= 0; i--) forward.push(back[i]!);
  arc(forward, first, startRight, startLeft < startRight ? startLeft - startRight : startLeft - startRight - 2 * Math.PI);
  return forward;
}
