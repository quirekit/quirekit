import { sourceChild } from "../xml/parse";
import type { SourceElement } from "../xml/types";

/**
 * Reads one coordinate of a `Dest`. The standard writes coordinates as attributes; earlier versions of this package
 * wrote them as child elements, which are still accepted.
 * @param dest - Dest element.
 * @param name - `Left`, `Top`, `Right`, `Bottom` or `Zoom`.
 * @returns Trimmed value text, or undefined when absent.
 */
export function sourceDestinationValue(dest: SourceElement, name: string): string | undefined {
  return dest.attributes.get(name)?.value.trim() ?? sourceChild(dest, name)?.text.trim();
}
