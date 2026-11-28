import { sourceDestinationValue } from "../structure/destination";
import type { SourceElement } from "../xml/types";
import type { OFDSourceDestination } from "./types";

/**
 * Resolves a destination using only pages of its owning document. Invalid targets never fall back to another page.
 * @param element - Native Dest element.
 * @param pages - Document-scoped page ID to entry map.
 * @returns Valid page target, or undefined for unsupported or malformed destinations.
 */
export function readSourceDestination(
  element: SourceElement,
  pages: ReadonlyMap<string, string>
): OFDSourceDestination | undefined {
  const type = element.attributes.get("Type")?.value;
  const pageId = element.attributes.get("PageID")?.value.trim();
  const pagePath = pageId && pages.get(pageId);

  if (
    !pageId ||
    !pagePath ||
    (type !== "XYZ" && type !== "Fit" && type !== "FitH" && type !== "FitV" && type !== "FitR")
  ) {
    return;
  }

  const values: { left?: number; top?: number; right?: number; bottom?: number; zoom?: number } =
    {};

  for (const [name, key] of [
    ["Left", "left"],
    ["Top", "top"],
    ["Right", "right"],
    ["Bottom", "bottom"],
    ["Zoom", "zoom"]
  ] as const) {
    const raw = sourceDestinationValue(element, name);
    if (raw === undefined) {
      continue;
    }
    if (!raw || !Number.isFinite(Number(raw))) {
      return;
    }

    values[key] = Number(raw);
  }

  const left = values.left ?? 0;
  const top = values.top ?? 0;
  const { right, bottom, zoom } = values;

  if (zoom !== undefined && zoom !== 0 && (zoom < 0.1 || zoom > 64)) {
    return;
  }
  if (
    type === "FitR" &&
    (right === undefined || bottom === undefined || right <= left || bottom <= top)
  ) {
    return;
  }
  return Object.freeze({ ...values, type, pageId, pagePath, left, top });
}
