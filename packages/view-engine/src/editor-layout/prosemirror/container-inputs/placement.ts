import type { QuireBlockLayoutInput } from "../../../layout/engine/block-types";
import { readQuireInputRelocationFields } from "../../../layout/cache/block/relocation/admission";
import { relocateQuireTextblockInput } from "../../../layout/cache/block/relocation/input";
import type { QuireChildSpan } from "@quirekit/layout/block-flow";
import { shiftQuireDocumentNodeIdIndex } from "@quirekit/layout/identity";
import { createTextblockLayoutSignature } from "../block-layout-signature";
import type { QuireProseMirrorBlockInputOptions } from "../types";

/** Last signature built for a stable origin input placed under another id. */
const placedInputSignatures = new WeakMap<QuireBlockLayoutInput, { readonly id: string; readonly signature: string }>();

/**
 * Reports whether an input depends only on its node and the collection context.
 *
 * Such an input is an ordinary relocatable textblock product: no generated list
 * marker, no source capability, no owner product and no flow exclusion.
 *
 * @param input - Collected child input.
 * @param options - Options of the collection that produced it.
 * @returns Whether a later collection may take the input as it is.
 */
export function isQuireStableContainerInput(input: QuireBlockLayoutInput, options: QuireProseMirrorBlockInputOptions): boolean {
  return input.textRuns !== undefined
    && input.estimated !== true
    && (input.flowExclusionGaps?.length ?? 0) === 0
    && (input.localFlowExclusions?.length ?? 0) === 0
    && options.wordNumberingMarkers?.has(input.range.from) !== true
    && readQuireInputRelocationFields(input) !== undefined;
}

/**
 * Moves a stable origin input to its current document position and child index.
 *
 * @param input - Stable origin input.
 * @param positionDelta - Current minus origin document position.
 * @param _flowDelta - Unused; inputs carry no flow position.
 * @param indexDelta - Current minus origin index in the container, which the input id ends in.
 * @returns Relocated input sharing the origin's reflow service.
 */
export function placeQuireContainerInput(
  input: QuireBlockLayoutInput,
  positionDelta: number,
  _flowDelta: number,
  indexDelta: number
): QuireBlockLayoutInput {
  const moved = relocateQuireTextblockInput(input, positionDelta, (service) => service, undefined, indexDelta === 0
    ? undefined : { id: shiftQuireDocumentNodeIdIndex(input.id, indexDelta), layoutSignature: (placed) => readPlacedInputSignature(input, placed) });
  if (moved === undefined) {
    throw new RangeError(`Stable block input "${input.id}" cannot be relocated.`);
  }
  return moved;
}

/**
 * Reads the layout signature of a stable input placed under another id.
 *
 * The signature embeds the fragment ids of that id and nothing of the document
 * position, so it stays the same while the input keeps its index: typing ahead
 * of it moves it every frame without building the signature again.
 *
 * @param origin - Stable origin input, which keeps the last signature built for it.
 * @param placed - The origin placed at its current id and position.
 * @returns Layout signature of the placed input.
 */
function readPlacedInputSignature(origin: QuireBlockLayoutInput, placed: QuireBlockLayoutInput): string {
  const retained = placedInputSignatures.get(origin);
  if (retained?.id === placed.id) return retained.signature;
  const signature = createTextblockLayoutSignature(
    placed.textFragments ?? [], placed.sourceAnchors ?? [], placed.sourceCapabilities ?? [], placed.range.from + 1
  );
  placedInputSignatures.set(origin, { id: placed.id, signature });
  return signature;
}

/**
 * @param span - Run holding the child.
 * @param offset - Offset of the child inside the run.
 * @returns The child at its current position, for rebuilding fragmented runs.
 */
export function placeQuireContainerSpanChild(span: QuireChildSpan<QuireBlockLayoutInput>, offset: number): QuireBlockLayoutInput {
  const input = span.source[span.sourceStart + offset]!;
  return span.positionDelta === 0 && span.indexDelta === 0
    ? input : placeQuireContainerInput(input, span.positionDelta, 0, span.indexDelta);
}
