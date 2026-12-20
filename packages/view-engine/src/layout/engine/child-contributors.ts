import { readQuireLayoutBoxSpans } from "../spans";
import { createQuireSpanOriginIndex } from "@quirekit/layout/block-flow";
import type { QuireLayoutBox } from "./types";

/** Child count from which a plain child array keeps an index of its contributing children. */
const wideChildCount = 64;

/** Boxes that are not plain leaves, per child-box array or origin array. */
const contributors = createQuireSpanOriginIndex<QuireLayoutBox>((box) => !isPlainLeaf(box));

/**
 * Visits the regular children of a box that can contribute document-level products.
 *
 * A plain leaf has no children, table, nested flow, inline source, source
 * capability or flow-exclusion gap, so the anchor, capability, gap and table
 * collectors find nothing in it. Wide containers skip such leaves: a spanned
 * container reads which objects of each origin array contribute once and
 * places only those, a wide plain array is scanned once per array.
 *
 * @param box - Layout box whose regular children are visited in source order.
 * @param visit - Receives each child that is not a plain leaf, at its current position.
 */
export function visitQuireContributingChildBoxes(box: QuireLayoutBox, visit: (child: QuireLayoutBox) => void): void {
  const list = readQuireLayoutBoxSpans(box);
  if (list !== undefined) {
    contributors.visit(list, (index) => visit(list.at(index)));
    return;
  }
  if (!("children" in box) || !Array.isArray(box.children)) return;
  const children = box.children as readonly QuireLayoutBox[];
  if (children.length < wideChildCount) {
    for (const child of children) visit(child);
    return;
  }
  for (const index of contributors.read(children)) visit(children[index]!);
}

/**
 * @param box - Child box of a wide container.
 * @returns Whether no document-level collector can find a product in it.
 */
function isPlainLeaf(box: QuireLayoutBox): boolean {
  return !("children" in box)
    && box.table === undefined
    && box.subLayoutFragments === undefined
    && (box.sourceAnchors?.length ?? 0) === 0
    && (box.sourceCapabilities?.length ?? 0) === 0
    && (box.flowExclusionGaps?.length ?? 0) === 0;
}
