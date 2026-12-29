import type { QuireMountedTableChromeFragment } from "@quirekit/core";
import type { EditorUITableAxis } from "../types";

/**
 * Select a mounted track and closest insertion gap in the canonical table space.
 * @param model - Current mounted table fragment.
 * @param axis - Rail under the pointer.
 * @param bounds - Physical rail box in client CSS pixels.
 * @param event - Idle pointer location in client CSS pixels.
 * @returns Physical neighbors or undefined while dragging or outside the rail.
 */
export function editorUITablePointerNeighbor(
  model: QuireMountedTableChromeFragment, axis: EditorUITableAxis,
  bounds: Pick<DOMRect,"left"|"top"|"width"|"height">, event: Pick<PointerEvent,"clientX"|"clientY"|"buttons">
) {
  if (event.buttons !== 0) return;
  const anchors = axis === "row" ? model.rows : model.columns;
  const localExtent = axis === "row" ? bounds.height : bounds.width;
  const sourceStart = axis === "row"
    ? model.tableRect.top
    : model.tableRect.left;
  const sourceExtent = axis === "row"
    ? model.tableRect.bottom - model.tableRect.top
    : model.tableRect.right - model.tableRect.left;
  if (localExtent <= 0 || sourceExtent <= 0) return;
  const localCoordinate = axis === "row"
    ? event.clientY - bounds.top
    : event.clientX - bounds.left;
  const sourceCoordinate = localCoordinate * sourceExtent / localExtent
    + sourceStart;
  const anchor = anchors.find(candidate => axis === "row"
    ? sourceCoordinate >= candidate.rect.top
      && sourceCoordinate <= candidate.rect.bottom
    : sourceCoordinate >= candidate.rect.left
      && sourceCoordinate <= candidate.rect.right
  );
  const index = axis === "row" ? anchor?.rowIndex : anchor?.columnIndex;
  if (index === undefined) return;
  const insertionKind = `insert-${axis}`;
  const nearestBoundary = model.insertions
    .filter(candidate => candidate.kind === insertionKind)
    .reduce<(typeof model.insertions)[number] | null>((nearest, candidate) => {
      const candidateCoordinate = axis === "row"
        ? (candidate.rect.top + candidate.rect.bottom) / 2
        : (candidate.rect.left + candidate.rect.right) / 2;
      if (nearest === null) return candidate;
      const nearestCoordinate = axis === "row"
        ? (nearest.rect.top + nearest.rect.bottom) / 2
        : (nearest.rect.left + nearest.rect.right) / 2;
      return Math.abs(candidateCoordinate - sourceCoordinate)
        < Math.abs(nearestCoordinate - sourceCoordinate)
        ? candidate
        : nearest;
    }, null);
  return { index, boundaryIndex: nearestBoundary?.boundaryIndex ?? index + 1 };
}

/**
 * @param fragment - Existing View-projected anchors in physical order.
 * @param axis - Materialized rail.
 * @param index - Source index of the active track.
 * @param key - Arrow key from the focused button.
 * @returns Adjacent source index, including clamped edges, or undefined for unrelated keys.
 */
export function editorUITableKeyboardNeighbor(
  fragment: QuireMountedTableChromeFragment, axis: EditorUITableAxis, index: number, key: string
): number | undefined {
  const step = axis === "row"
    ? key === "ArrowUp" ? -1 : key === "ArrowDown" ? 1 : 0
    : key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
  if (step === 0) return;
  const anchors = axis === "row" ? fragment.rows : fragment.columns;
  const currentIndex = anchors.findIndex(anchor => axis === "row"
    ? anchor.rowIndex === index
    : anchor.columnIndex === index
  );
  const next = anchors[Math.max(0, Math.min(
    anchors.length - 1,
    currentIndex + step
  ))];
  return axis === "row" ? next?.rowIndex : next?.columnIndex;
}

/**
 * @param fragment - Workspace geometry for this visual table occurrence.
 * @param activeAxis - Rail owning the current handle.
 * @param activeRowIndex - Source row under the current pointer or caret.
 * @param activeColumnIndex - Grid column under the current pointer or caret.
 * @param activeBoundaryIndex - Nearest insertion gap.
 * @returns One insert button and the segment crossing the retained opposite track.
 */
export function projectEditorUITableBoundaries(
  fragment: QuireMountedTableChromeFragment, activeAxis: EditorUITableAxis,
  activeRowIndex: number, activeColumnIndex: number, activeBoundaryIndex: number
) {
  const activeIndex = activeAxis === "row" ? activeRowIndex : activeColumnIndex;
  const insertion = fragment.insertions.find(anchor =>
    anchor.kind === `insert-${activeAxis}` && anchor.boundaryIndex === activeBoundaryIndex
  ) ?? null;
  const crossAnchor = activeAxis === "row"
    ? fragment.columns.find(
        anchor => anchor.columnIndex === activeColumnIndex
      )
    : fragment.rows.find(
        anchor => anchor.rowIndex === activeRowIndex
      );
  const crossCoordinate = crossAnchor === undefined
    ? null
    : activeAxis === "row"
      ? (crossAnchor.rect.left + crossAnchor.rect.right) / 2
      : (crossAnchor.rect.top + crossAnchor.rect.bottom) / 2;
  const candidates = fragment.resizes.filter(anchor => (
    anchor.kind === `resize-${activeAxis}`
    && (activeAxis === "row"
      ? anchor.rowIndex === activeIndex
      : anchor.columnIndex === activeIndex)
  ));
  const resize = candidates.find(anchor => crossCoordinate !== null && (
    activeAxis === "row"
      ? crossCoordinate >= anchor.rect.left
        && crossCoordinate <= anchor.rect.right
      : crossCoordinate >= anchor.rect.top
        && crossCoordinate <= anchor.rect.bottom
  )) ?? candidates[0] ?? null;
  return { insertion, resize };
}
