import { ofdNamespace } from "../xml/parse";
import type { SourceElement } from "../xml/types";

/**
 * Verifies that neutral grouping wrappers share the same physical drawing layer.
 * @param left - Original drawing parent.
 * @param right - Target drawing parent.
 * @returns Whether content can retain its namespace, resources and page coordinate space.
 */
export function sameSourceDrawingContext(
  left: SourceElement | undefined,
  right: SourceElement | undefined
): boolean {
  if (left === right) {
    return true;
  }

  const first = sourceLayer(left);
  const second = sourceLayer(right);
  return first !== undefined && first === second;
}

/**
 * Resolves only standard PageBlock wrappers with identity-only attributes.
 * @param parent - Drawing parent to inspect.
 * @returns Shared layer, or undefined for extended grouping semantics.
 */
function sourceLayer(parent: SourceElement | undefined): SourceElement | undefined {
  while (parent?.namespace === ofdNamespace && parent.localName === "PageBlock") {
    if ([...parent.attributes.keys()].some(name => name !== "ID")) {
      return undefined;
    }
    parent = parent.parent;
  }
  return parent?.namespace === ofdNamespace && parent.localName === "Layer" ? parent : undefined;
}
