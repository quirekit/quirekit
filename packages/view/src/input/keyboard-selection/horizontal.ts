import { setQuireSelectionCollapse } from "@quirekit/core";
import { TextSelection, type Transaction } from "@quirekit/pm";
import {
  findNextQuireWordBoundary,
  findPreviousQuireWordBoundary,
  isWordNavigationShortcut
} from "../keyboard-navigation";
import {
  collapseSelectionToHorizontalEdge,
  clampKeyboardSelectionPosition,
  setCollapsedSelection,
  setExtendedSelection
} from "./shared";
import type { QuireKeyboardSelectionTransactionOptions } from "./types";
import { navigateLineBoundary } from "./boundary";
import { resolveTableHorizontalBoundaryPosition } from "./table-boundary";

/**
 * Handles horizontal arrow navigation, including word and line shortcuts.
 *
 * @param options - State, event, and resolver options.
 * @param direction - Negative moves left, positive moves right.
 * @returns Selection transaction, or null when movement is unavailable.
 */
export function dispatchHorizontalArrowKey(
  options: QuireKeyboardSelectionTransactionOptions,
  direction: -1 | 1
): Transaction | null {
  if (options.event.metaKey === true) {
    return navigateLineBoundary(
      options,
      direction < 0 ? "start" : "end",
      options.event.shiftKey === true
    );
  }

  if (isWordNavigationShortcut(options.event)) {
    const { selection } = options.state;
    const extend = options.event.shiftKey === true;
    if (!extend && !selection.empty) return collapseSelectionToHorizontalEdge(options, direction);
    const boundary = resolveWordBoundary(options, direction);
    if (boundary === null || (!extend && boundary === selection.head)) return null;
    return extend ? setExtendedSelection(options, boundary, direction)
      : setCollapsedSelection(options, boundary, direction);
  }

  return options.event.shiftKey === true
    ? extendSelection(options, direction)
    : moveSelection(options, direction);
}

/**
 * Moves a collapsed text selection by one document position.
 *
 * @param options - State and resolver options.
 * @param direction - Negative moves left, positive moves right.
 * @returns Selection transaction, or null when movement is unavailable.
 */
function moveSelection(
  options: QuireKeyboardSelectionTransactionOptions,
  direction: -1 | 1
): Transaction | null {
  const { selection, doc } = options.state;
  if (!selection.empty) {
    const tr = collapseSelectionToHorizontalEdge(options, direction);
    const { altKey, ctrlKey, metaKey, shiftKey } = options.event;
    // Only the plain arrow gesture may cross a semantic boundary. Keep the
    // resolved document direction even when the head already sits on this edge.
    if (tr && !altKey && !ctrlKey && !metaKey && !shiftKey && selection instanceof TextSelection
      && tr.selection instanceof TextSelection && tr.selection.empty
      && tr.selection.from === (direction < 0 ? selection.from : selection.to)) {
      setQuireSelectionCollapse(tr, direction);
    }
    return tr;
  }
  const tableBoundaryPosition = resolveTableHorizontalBoundaryPosition(options, direction);
  if (tableBoundaryPosition !== null) return setCollapsedSelection(options, tableBoundaryPosition, direction);
  // One position step; an atomic inline node is crossed whole by the shared target resolver.
  const nextPosition = clampKeyboardSelectionPosition(options, Math.min(Math.max(selection.from + direction, 0), doc.content.size));
  return nextPosition === selection.from ? null : setCollapsedSelection(options, nextPosition, direction);
}

/**
 * Resolves the nearest word boundary from the moving selection head.
 *
 * @param options - State and resolver options.
 * @param direction - Negative resolves previous boundary, positive next boundary.
 * @returns Document position for the boundary, or null outside a textblock.
 */
function resolveWordBoundary(
  options: QuireKeyboardSelectionTransactionOptions,
  direction: -1 | 1
): number | null {
  const { selection } = options.state;

  if (!(selection instanceof TextSelection) || !selection.$head.parent.isTextblock) {
    return null;
  }

  const textblockText = selection.$head.parent.textBetween(
    0,
    selection.$head.parent.content.size,
    "\n",
    "\uFFFC"
  );
  const localOffset = selection.$head.parentOffset;
  const boundaryOffset = direction < 0
    ? findPreviousQuireWordBoundary(textblockText, localOffset)
    : findNextQuireWordBoundary(textblockText, localOffset);

  return selection.$head.start() + boundaryOffset;
}

/**
 * Extends a text selection by one document position while preserving anchor.
 *
 * @param options - State and resolver options.
 * @param direction - Negative extends left, positive extends right.
 * @returns Selection transaction, or null when movement is unavailable.
 */
function extendSelection(
  options: QuireKeyboardSelectionTransactionOptions,
  direction: -1 | 1
): Transaction | null {
  const { selection, doc } = options.state;
  const nextHead = clampKeyboardSelectionPosition(
    options,
    Math.min(Math.max(selection.head + direction, 0), doc.content.size)
  );

  if (nextHead === selection.head) {
    return null;
  }

  return setExtendedSelection(options, nextHead, direction);
}
