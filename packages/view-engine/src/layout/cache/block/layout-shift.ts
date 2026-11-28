import { translateQuireAffineTransform } from "@quirekit/renderer";
import { forwardQuireLayoutSignature } from "@quirekit/layout/block-flow";
import type { QuireTextFragment } from "@quirekit/layout/text";
import type { QuireBlockLayoutInput } from "../../engine/block-types";
import type { QuireLayoutBox } from "../../engine/types";
import {
  attachQuireLazyShiftedTextFragments,
  materializeQuireLazyShiftedTextFragments,
  quireLazyShiftedTextFragmentsKey,
  resolveQuireLazyShiftedTextFragmentSource
} from "../../engine/lazy-text-fragments";
import {
  acceptsQuireBoxRelocation,
  acceptsQuireInputRelocation,
  haveSameQuireCapabilityPlacements
} from "./relocation/admission";
import { rebaseQuireInlineSourceAnchors } from "./relocation/identity";

/**
 * Relocates a validated ordinary leaf while preserving complete physical policy.
 *
 * Unknown owner products return a miss before retained reconciliation commits.
 * Source services and identity come from the current input, never the old
 * placed box: a block whose index in its parent changed has another id, which
 * its fragment and source-anchor ids are prefixed by.
 * @param box - Retained leaf layout box.
 * @param input - Current source input with current-position service authority.
 * @param dy - Vertical translation in the same containing-flow coordinate system.
 * @param rangeDelta - Current minus retained document start.
 * @returns Complete shifted box, or undefined when safe projection is unavailable.
 */
export function shiftCanvasLeafBlockLayoutBox(
  box: QuireLayoutBox,
  input: QuireBlockLayoutInput,
  dy: number,
  rangeDelta: number
): QuireLayoutBox | undefined {
  if (!acceptsQuireInputRelocation(input) || !acceptsQuireBoxRelocation(box)
    || (box.textFlowReflow !== undefined && input.textFlowReflow === undefined)
    || !haveSameQuireCapabilityPlacements(box.sourceCapabilities, input.sourceCapabilities)) return undefined;

  // Known physical fields retain their descriptors; only coordinate-dependent
  // fields are replaced before defining the new object, including frozen input.
  const descriptors: PropertyDescriptorMap = Object.getOwnPropertyDescriptors(box);
  for (const field of ["id", "range", "rect", "inlineLayoutRect", "textRuns", "sourceAnchors", "sourceCapabilities",
    "textFragments", "textFlowReflow", "layoutSignature", "paintTransform", "paintBounds"]) {
    delete descriptors[field];
  }
  Reflect.deleteProperty(descriptors, quireLazyShiftedTextFragmentsKey);
  const renamed = input.id !== box.id;
  const shifted: QuireLayoutBox = Object.defineProperties({
    id: input.id,
    range: input.range,
    rect: { ...box.rect, y: box.rect.y + dy },
    ...(box.inlineLayoutRect === undefined ? {} : {
      inlineLayoutRect: { ...box.inlineLayoutRect, y: box.inlineLayoutRect.y + dy }
    }),
    ...(box.paintBounds === undefined ? {} : {
      paintBounds: { ...box.paintBounds, y: box.paintBounds.y + dy }
    }),
    ...(box.paintTransform === undefined ? {} : {
      paintTransform: translateQuireAffineTransform(box.paintTransform, 0, dy)
    }),
    ...(box.textRuns === undefined ? {} : {
      textRuns: box.textRuns.map((run) => ({
        ...run, range: { from: run.range.from + rangeDelta, to: run.range.to + rangeDelta }
      }))
    }),
    ...(box.sourceAnchors === undefined ? {} : {
      sourceAnchors: rebaseQuireInlineSourceAnchors(box.sourceAnchors, rangeDelta, box.id, input.id)
    }),
    // Sidecars carry the current presentation; their placements were checked equal.
    ...(box.sourceCapabilities === undefined ? {} : { sourceCapabilities: input.sourceCapabilities }),
    ...(input.textFlowReflow === undefined ? {} : { textFlowReflow: input.textFlowReflow })
  }, descriptors);
  // The signature embeds fragment ids; the current input carries it under the current id.
  forwardQuireLayoutSignature(shifted, renamed ? input : box);

  // Reuse the existing lazy provenance to compose repeated moves against the
  // original fragments, without accumulating caret-stop wrapper chains.
  const source = resolveQuireLazyShiftedTextFragmentSource(box);
  if (source !== undefined) {
    const fromId = source.fromId ?? box.id;
    const metadata = {
      sourceFragments: source.sourceFragments,
      dy: source.dy + dy,
      rangeDelta: source.rangeDelta + rangeDelta,
      ...(fromId === input.id ? {} : { fromId, toId: input.id })
    };
    let fragments: readonly QuireTextFragment[] | undefined;
    attachQuireLazyShiftedTextFragments(shifted, metadata);
    Object.defineProperty(shifted, "textFragments", {
      configurable: true, enumerable: true,
      get() { return fragments ??= materializeQuireLazyShiftedTextFragments(metadata); }
    });
  }
  return shifted;
}

/**
 * Moves a placed stable leaf to another document position and flow position.
 *
 * A stable leaf has no source capability and its reflow service answers for
 * any placement, so the box alone determines the moved result.
 *
 * @param box - Placed box of a stable leaf.
 * @param rangeDelta - Current minus placed document position.
 * @param dy - Current minus placed flow position.
 * @returns Box at the current position, or undefined when it owns products that cannot be moved.
 */
export function shiftQuireStableLeafBox(box: QuireLayoutBox, rangeDelta: number, dy = 0): QuireLayoutBox | undefined {
  return shiftCanvasLeafBlockLayoutBox(box, {
    id: box.id,
    range: { from: box.range.from + rangeDelta, to: box.range.to + rangeDelta },
    ...(box.sourceCapabilities === undefined ? {} : { sourceCapabilities: box.sourceCapabilities }),
    ...(box.textFlowReflow === undefined ? {} : { textFlowReflow: box.textFlowReflow })
  }, dy, rangeDelta);
}
