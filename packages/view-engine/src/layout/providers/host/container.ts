import type { QuireLayoutBox, QuireLayoutContainer } from "../../engine/types";

/**
 * Reports whether one layout box owns recursive children.
 *
 * @param box - Layout box to inspect.
 * @returns Whether the box is a layout container.
 */
export function isLayoutContainer(box: QuireLayoutBox): box is QuireLayoutContainer {
  return Array.isArray((box as Partial<QuireLayoutContainer>).children);
}
