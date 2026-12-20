/**
 * Test the pointer against the triangle between its previous position and the
 * two visible corners of the child edge facing the parent. All points use CSS viewport pixels.
 * @param from - Previous position in the parent.
 * @param to - New pointer position.
 * @param panel - Placed child bounds after flipping and viewport constraints.
 * @returns Whether the pointer is advancing into the child without overshooting the edge.
 */
export function headsIntoSubmenu(
  from: { x: number; y: number },
  to: { x: number; y: number },
  panel: Pick<DOMRect, "left" | "right" | "top" | "bottom">
): boolean {
  const edge = from.x < panel.left ? panel.left : panel.right;
  const progress = (to.x - from.x) / (edge - from.x);
  if (!(progress > 0 && progress <= 1)) return false;
  return to.y >= from.y + (panel.top - from.y) * progress
    && to.y <= from.y + (panel.bottom - from.y) * progress;
}
