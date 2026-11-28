import type { QuireTableGridCellConstraint } from "../types";
import { clampDonorSlackBySpans, satisfySpanningCellIdeals } from "./spanning";
import {
  normalizeIntrinsicWidth,
  reconcileWidthResidual,
  sumWidths,
  transferTrackWidths
} from "./width-transfer";

/**
 * Rebalances declared tracks toward intrinsic cell widths.
 *
 * The solver preserves the declared total width. Single-column cells first
 * establish independently measurable floors and ideals; spanning cells then
 * grow their combined tracks only by borrowing proven slack outside the span.
 *
 * @param baseWidths - Resolved declared track widths in source order.
 * @param constraints - Semantic cell constraints in stable source order.
 * @returns Rebalanced widths with the same total as the declared tracks.
 */
export function rebalanceQuireTableAutoFitWidths(
  baseWidths: readonly number[],
  constraints: readonly QuireTableGridCellConstraint[]
): readonly number[] {
  if (baseWidths.length === 0 || constraints.length === 0) {
    return baseWidths;
  }

  const minimums = [...baseWidths];
  const ideals = [...baseWidths];
  const preferredWidths = new Array<number | undefined>(baseWidths.length);
  const constrained = new Array<boolean>(baseWidths.length).fill(false);

  // Single-column cells establish the first independently solvable track bounds.
  for (const constraint of constraints) {
    if (constraint.columnSpan !== 1) {
      continue;
    }

    const index = constraint.startColumn;
    if (index < 0 || index >= baseWidths.length) {
      continue;
    }

    const minimum = normalizeIntrinsicWidth(constraint.minWidth);
    const ideal = Math.max(minimum, normalizeIntrinsicWidth(constraint.maxWidth));
    if (constraint.preferredWidth !== undefined) {
      preferredWidths[index] = Math.max(preferredWidths[index] ?? 0, constraint.preferredWidth);
    }
    if (!constrained[index]) {
      minimums[index] = minimum;
      ideals[index] = ideal;
      constrained[index] = true;
      continue;
    }

    minimums[index] = Math.max(minimums[index] ?? 1, minimum);
    ideals[index] = Math.max(ideals[index] ?? 1, ideal);
  }

  const widths = [...baseWidths];
  const preferredIdeals = ideals.map((ideal, index) =>
    Math.max(minimums[index] ?? 1, preferredWidths[index] ?? ideal)
  );
  const minimumConstraints = constraints.some(cell => cell.preferredWidth !== undefined)
    ? constraints.map(cell => ({ ...cell, maxWidth: cell.minWidth, preferredWidth: undefined }))
    : [];
  if (minimumConstraints.length > 0) {
    // Borrow for content that cannot wrap before distributing space to the
    // declared preferences. Keep measured spanning minima during both passes.
    satisfySingleColumnWidths(widths, minimums, constrained, minimumConstraints);
    satisfySpanningCellIdeals(widths, minimums, constrained, minimumConstraints);
  }
  satisfySingleColumnWidths(widths, preferredIdeals, constrained, minimumConstraints);
  satisfySpanningCellIdeals(widths, preferredIdeals, constrained, constraints);
  return reconcileWidthResidual(widths, sumWidths(baseWidths));
}

/**
 * Redistributes surplus across independently constrained tracks.
 * @param widths - Mutable track widths in grid order.
 * @param targets - Minimum or preferred targets for the current pass.
 * @param constrained - Tracks with independently measured cells.
 * @param protectedSpans - Spanning minima to protect during the transfer.
 */
function satisfySingleColumnWidths(
  widths: number[],
  targets: readonly number[],
  constrained: readonly boolean[],
  protectedSpans: readonly QuireTableGridCellConstraint[]
): void {
  const deficits = widths.map((width, index) =>
    Math.max(0, (targets[index] ?? width) - width)
  );
  const totalDeficit = sumWidths(deficits);
  if (totalDeficit === 0) return;
  const donorSlack = widths.map((width, index) =>
    constrained[index] ? Math.max(0, width - (targets[index] ?? width)) : 0
  );
  clampDonorSlackBySpans(widths, donorSlack, protectedSpans);
  const totalSlack = sumWidths(donorSlack);
  const transfer = Math.min(totalDeficit, totalSlack);

  if (transfer > 0) {
    transferTrackWidths(
      widths,
      deficits,
      donorSlack,
      transfer,
      totalDeficit,
      totalSlack
    );
  }

}
