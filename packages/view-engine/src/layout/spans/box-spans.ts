import type { QuireLayoutBox } from "../engine/types";
import type { QuireChildSpanList } from "@quirekit/layout/block-flow";

/** Child span list of each container box that was laid out as spans. */
const boxSpans = new WeakMap<QuireLayoutBox, QuireChildSpanList<QuireLayoutBox>>();

/**
 * Creates a container box whose children are held as a span list.
 *
 * `children` stays readable: the first read places every child and returns the
 * complete array. Readers that know about spans use the list instead and leave
 * unchanged children unplaced.
 *
 * @param fields - Own fields of the container box.
 * @param list - Children of the container in flow order.
 * @returns Container box with a lazily built `children` array.
 */
export function createQuireSpannedContainerBox(
  fields: Pick<QuireLayoutBox, "id" | "range" | "rect">,
  list: QuireChildSpanList<QuireLayoutBox>
): QuireLayoutBox {
  const box: QuireLayoutBox = { ...fields };
  Object.defineProperty(box, "children", { enumerable: true, configurable: true, get: () => list.toArray() });
  boxSpans.set(box, list);
  return box;
}

/**
 * @param box - Layout box.
 * @returns Its child span list, or undefined when its children are a plain array or absent.
 */
export function readQuireLayoutBoxSpans(box: QuireLayoutBox): QuireChildSpanList<QuireLayoutBox> | undefined {
  return boxSpans.get(box);
}
