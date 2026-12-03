import { WorkbookError } from "../../../model/error";
import type { WorkbookRange } from "../../../model/types";
import { planWorkbookRangeOrder } from "../../../data/sort/order";
import type { WorkbookSortState } from "../../../data/sort/types";
import type { WorkbookAppearance } from "../../../presentation/types";
import type { WorkbookConditionalFormat } from "../../../presentation/conditional/types";
import type { WorkbookRangeOrder } from "../../../structure/types";
import { createWorkbookDraftColors } from "../../calculation/colors";
import { draftDataResult } from "../../calculation/draft-result";
import type { createWorkbookOverlay } from "../../overlay";
import { reorderWorkbookDraftCells } from "../reorder";
import type { WorkbookDraftSource } from "../../types";

/** @param overlay - Current authored data before this action. @param source - Committed result and translation authority.
 * @param state - Validated data rectangle and keys in priority order.
 * @param visible - Whether the record is movable at the current draft coordinates.
 * @param inputsChanged - Whether earlier draft commands may invalidate calculation.
 * @param intersectsMerge - Tests whether a sortable region contains merged cells.
 * @param appearance - Source styles positioned at this draft step.
 * @param conditional - Rules in effect before the sort.
 * @returns Exact record permutation, or undefined when already in order. */
export function sortWorkbookDraft(
  overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource, state: WorkbookSortState,
  visible: (index: number) => boolean, inputsChanged: boolean,
  intersectsMerge: (target: WorkbookRange) => boolean, appearance: WorkbookAppearance | undefined, conditional: readonly WorkbookConditionalFormat[]
): WorkbookRangeOrder | undefined {
  if (intersectsMerge(state.range)) {
    throw new WorkbookError("command-unavailable", "Split the merged cells in this range before sorting.");
  }
  const visuals = state.keys.some(key => !("direction" in key))
    ? createWorkbookDraftColors(overlay, source, state.range.sheetId, conditional, appearance, inputsChanged) : undefined;
  const order = planWorkbookRangeOrder(state, {
    visible,
    result: address => draftDataResult(overlay, source, address, inputsChanged),
    paint: (address, channel) => visuals!.paint(address, channel),
    icon: address => visuals!.icon(address)
  });
  if (order) reorderWorkbookDraftCells(overlay, source.translate, order);
  return order;
}
