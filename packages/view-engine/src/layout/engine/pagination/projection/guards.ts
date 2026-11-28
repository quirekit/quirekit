import type {
  QuireLayoutBox,
  QuireLayoutContainer
} from "../../types";
import { readQuireLayoutBoxSpans } from "../../../spans";

/**
 * Checks whether a layout box owns child layout boxes.
 *
 * @param box - Layout box to inspect.
 * @returns Whether the box is a layout container.
 */
export function isQuireLayoutContainer(
  box: QuireLayoutBox
): box is QuireLayoutContainer {
  // A spanned container is one without reading its children, which would place them all.
  return readQuireLayoutBoxSpans(box) !== undefined || ("children" in box && Array.isArray(box.children));
}
