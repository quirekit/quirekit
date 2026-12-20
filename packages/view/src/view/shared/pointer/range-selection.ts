import type {
  QuireHitTestResult,
  QuireInteractionSelectionTarget
} from "@quirekit/view-engine";
import { quireNeutralDocumentProfile, type QuireLayoutSnapshot } from "@quirekit/view-engine";
import type {
  QuireViewPointerHitTestResult,
  QuireViewPointerRangeSelectionResult,
  QuireViewPointerSelectionOptions
} from "../../types";
import { selectQuireViewPointerRangeHits } from "../../facade/pointer";
import {
  resolveMountedSelectionBetween,
  resolveMountedSelectionRangeEndpointTargets
} from "../selection";
import type { BindMountedPointerSessionOptions } from "./session/types";
import { resolveMountedPointerPolicyDecision } from "./policy";
import { constrainMountedSelectionScopeDragHeadHit } from "./session/story-selection";

/** Endpoint hits produced for a mounted pointer drag range. */
export interface MountedPointerRangeEndpointHits {
  /** Hit-test result for the fixed drag anchor. */
  readonly anchorHitTestResult: QuireHitTestResult;
  /** Hit-test result for the moving drag head. */
  readonly headHitTestResult: QuireHitTestResult;
  /** Retained interaction target resolved with the moving drag head. */
  readonly headInteractionTarget: QuireInteractionSelectionTarget | null;
}

/** One moving endpoint and the canonical anchor saved on press. */
export interface ResolveMountedPointerRangeEndpointHitsOptions
  extends Omit<QuireViewPointerSelectionOptions, "clientPoint"> {
  /** Resolves only the moving head against its own frame. */
  readonly hitTestPointer: (options: QuireViewPointerSelectionOptions) => QuireViewPointerHitTestResult;
  /** Browser client point that becomes the moving selection head. */
  readonly headClientPoint: QuireViewPointerSelectionOptions["clientPoint"];
  /** Logical hit-test result that anchors the drag selection. */
  readonly anchorHitTestResult: QuireHitTestResult;
}

/** Mounted session hooks and resolved endpoints used to update the range. */
export interface ApplyMountedPointerRangeSelectionOptions extends MountedPointerRangeEndpointHits,
  Pick<BindMountedPointerSessionOptions, "mountedView" | "setInteractionTarget" | "setSelectionGeometryContext" | "onPointerHitTest"> {
  /** Geometry snapshot that produced the endpoint hits. */
  readonly geometrySnapshot: QuireLayoutSnapshot;
  /** Requests a selection render pass after pointer selection changes. */
  readonly renderSelection: () => void;
}

/**
 * Resolves Canvas/HTML drag endpoint hits without applying selection semantics.
 *
 * @param options - Mounted drag endpoint points and backend hit-test capability.
 * @returns Resolved endpoint hit facts for shared range selection.
 */
export function resolveMountedPointerRangeEndpointHits(
  options: ResolveMountedPointerRangeEndpointHitsOptions
): MountedPointerRangeEndpointHits {
  const { hitTestPointer, anchorHitTestResult, headClientPoint, ...surface } = options;
  const headHit = hitTestPointer({ ...surface, clientPoint: headClientPoint });
  return {
    anchorHitTestResult,
    headHitTestResult: headHit.hitTestResult,
    headInteractionTarget: headHit.interactionTarget
  };
}

/**
 * Applies mounted pointer drag endpoint hits through shared selection semantics.
 *
 * @param options - Mounted view, endpoint hits, geometry context hooks, and render hooks.
 * @returns Pointer range selection result produced by shared selection semantics.
 */
export function applyMountedPointerRangeSelection(
  options: ApplyMountedPointerRangeSelectionOptions
): QuireViewPointerRangeSelectionResult {
  options.onPointerHitTest(options.headHitTestResult);

  // Missing geometry and retained controls cannot replace a valid drag head.
  // Reject them before scope normalization can fall back to the fixed anchor,
  // preserving both the last range and the input/paint ownership during scroll.
  if (!shouldAcceptMountedPointerRangeHead(options)) {
    return {
      geometrySnapshot: options.geometrySnapshot,
      anchorHitTestResult: options.anchorHitTestResult,
      headHitTestResult: options.headHitTestResult,
      updated: false
    };
  }

  const acceptedHeadHitTestResult = constrainMountedSelectionScopeDragHeadHit({
    doc: options.mountedView.state.doc,
    selection: options.mountedView.state.selection,
    geometrySnapshot: options.geometrySnapshot,
    anchorHitTestResult: options.anchorHitTestResult,
    headHitTestResult: options.headHitTestResult,
    pageModel: (options.geometrySnapshot?.documentProfile ?? quireNeutralDocumentProfile).pageModel
  });
  const result = selectQuireViewPointerRangeHits({
    state: options.mountedView.state,
    dispatchTransaction: (transaction) =>
      options.mountedView.dispatch(transaction),
    geometrySnapshot: options.geometrySnapshot,
    anchorHitTestResult: options.anchorHitTestResult,
    headHitTestResult: acceptedHeadHitTestResult,
    createSelectionBetween: (anchor, head) =>
      resolveMountedSelectionBetween(options.mountedView, anchor, head)
  });
  const endpointTargets = resolveMountedSelectionRangeEndpointTargets({
    anchorHitTestResult: result.anchorHitTestResult,
    headHitTestResult: result.headHitTestResult
  });

  options.setInteractionTarget(endpointTargets.headTarget);
  options.setSelectionGeometryContext(endpointTargets.selectionContext);

  if (result.updated) {
    options.renderSelection();
  }

  return result;
}

/**
 * Resolves whether one retained moving endpoint may update a text drag range.
 *
 * Only actual positions can continue a drag. Retained targets must also opt
 * into selection through the same mounted policy used by pointer down.
 *
 * @param options - Mounted view status and moving endpoint target facts.
 * @returns Whether the moving endpoint may replace the current text drag head.
 */
function shouldAcceptMountedPointerRangeHead(
  options: ApplyMountedPointerRangeSelectionOptions
): boolean {
  return options.headHitTestResult.kind !== "miss" && (options.headInteractionTarget === null
    || resolveMountedPointerPolicyDecision({
      status: options.mountedView.status,
      interactionTarget: options.headInteractionTarget
    }).shouldStartSelection);
}
