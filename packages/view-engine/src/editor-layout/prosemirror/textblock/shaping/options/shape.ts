import type { QuireProseMirrorBlockInputOptions } from "../../../types";
import type { QuireTextFragment } from "@quirekit/layout/text";
import type { ResolveQuireTextblockFlowSlotsOptions } from "../../flow-exclusion/types";
import type { QuireTextblockShapeOptions, ShapeTextblockFragmentsRequest } from "../types";

/** Shaping inputs taken from each collection's conversion options. */
const shapeOptions = new WeakMap<QuireProseMirrorBlockInputOptions, QuireTextblockShapeOptions>();

/** Shaping inputs kept by reflow services, without the trace of the frame that built them. */
const reflowOptions = new WeakMap<QuireTextblockShapeOptions, QuireTextblockShapeOptions>();

/**
 * Reads the conversion options text shaping uses.
 *
 * The result holds neither the editor state nor any callback bound to one
 * document version, so a shaping request kept past its frame does not keep
 * that document alive. One object is shared by every textblock of a collection.
 *
 * @param options - Conversion options of one collection.
 * @returns Shaping inputs of that collection.
 */
export function readQuireTextblockShapeOptions(options: QuireProseMirrorBlockInputOptions): QuireTextblockShapeOptions {
  let picked = shapeOptions.get(options);
  if (picked === undefined) {
    picked = {
      width: options.width,
      insideTableCell: options.insideTableCell,
      textMeasurer: options.textMeasurer,
      lineBreakMode: options.lineBreakMode,
      lineBreaker: options.lineBreaker,
      blockShapeCache: options.blockShapeCache,
      justifySoftBreaks: options.paragraphStyleContext?.justifySoftBreaks,
      paragraphModel: options.paragraphModel,
      layoutDirtyRange: options.layoutDirtyRange,
      trace: options.trace
    };
    shapeOptions.set(options, picked);
  }
  return picked;
}

/**
 * Reads the shaping inputs a reflow service keeps for later frames.
 *
 * @param options - Shaping inputs of the frame that built the service.
 * @returns The same inputs without that frame's trace sink.
 */
export function readQuireTextblockReflowOptions(options: QuireTextblockShapeOptions): QuireTextblockShapeOptions {
  let kept = reflowOptions.get(options);
  if (kept === undefined) {
    kept = { ...options, trace: undefined };
    reflowOptions.set(options, kept);
  }
  return kept;
}

/**
 * Selects the same local placement authority for row shaping and sibling reflow.
 * @param request - Canonical paragraph inputs, including the resolved cell width.
 * @param fragments - Shaped fragments locating this pass's inline anchors.
 * @returns Local exclusion inputs for these fragments.
 */
export function readQuireFlowSlotInputs(request: ShapeTextblockFragmentsRequest,
  fragments: readonly QuireTextFragment[]): ResolveQuireTextblockFlowSlotsOptions {
  return { fragments, sourceAnchors: request.sourceAnchors, sourceCapabilities: request.sourceCapabilities,
    inTableCell: request.options.insideTableCell, width: request.options.width, lineHeight: request.metrics.lineHeight };
}
