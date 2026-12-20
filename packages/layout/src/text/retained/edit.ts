import { findPreviousQuireWhitespaceBoundary } from "../words";
import type { QuireTextblockTailTextEditHint } from "./types";
import { findSingleContiguousEditOffsetFromHint } from "./offset";

/**
 * Finds a safe shaping restart for a single insertion or deletion.
 * @param previous - Retained plain text.
 * @param current - Updated plain text.
 * @param edit - Trusted local change if supplied by the caller.
 * @param offset - Candidate offset when no exact edit can be established.
 * @returns Word boundary preceding the change, or undefined for a full reshape.
 */
export function resolveQuireTextRestartOffset(
  previous: string,
  current: string,
  edit?: QuireTextblockTailTextEditHint,
  offset?: number
): number | undefined {
  // A proven text edit does not need a second scan of the unchanged suffix.
  const changed = (edit && findSingleContiguousEditOffsetFromTextEdit(previous, current, edit))
    ?? (offset === undefined ? undefined : findSingleContiguousEditOffsetFromHint(previous, current, offset))
    ?? findSingleContiguousEditOffset(previous, current);
  return changed === undefined ? undefined : findLocalEditRestartOffset(previous, current, changed);
}

/**
 * Resolves a local insert/delete from transaction-derived text edit metadata.
 *
 * This is the hot path for held printable input in a huge paragraph. The
 * transaction step already proves the edit was text-only at this position, so
 * the check only validates lengths and the immediate text boundary before
 * trusting the offset. Complex replace edits still fall back to string diff.
 *
 * @param previousText - Text content from the retained shape.
 * @param currentText - Current single-run text content.
 * @param textEdit - Textblock-local text edit metadata.
 * @returns Dirty offset when it describes a pure insert/delete, or undefined.
 */
function findSingleContiguousEditOffsetFromTextEdit(
  previousText: string,
  currentText: string,
  textEdit: QuireTextblockTailTextEditHint
): number | undefined {
  if (
    !Number.isInteger(textEdit.offset) ||
    !Number.isInteger(textEdit.inserted) ||
    !Number.isInteger(textEdit.deleted) ||
    textEdit.offset < 0 ||
    textEdit.inserted < 0 ||
    textEdit.deleted < 0 ||
    textEdit.inserted - textEdit.deleted !== currentText.length - previousText.length
  ) {
    return undefined;
  }

  if (textEdit.inserted > 0 && textEdit.deleted === 0) {
    const currentSuffixStart = textEdit.offset + textEdit.inserted;
    return textEdit.offset <= previousText.length &&
      currentSuffixStart <= currentText.length &&
      textEditBoundaryMatches(previousText, textEdit.offset, currentText, currentSuffixStart)
      ? textEdit.offset
      : undefined;
  }

  if (textEdit.deleted > 0 && textEdit.inserted === 0) {
    const previousSuffixStart = textEdit.offset + textEdit.deleted;
    return previousSuffixStart <= previousText.length &&
      textEdit.offset <= currentText.length &&
      textEditBoundaryMatches(previousText, previousSuffixStart, currentText, textEdit.offset)
      ? textEdit.offset
      : undefined;
  }

  return undefined;
}

/**
 * Checks the immediate suffix boundary around a transaction-derived edit.
 *
 * @param previousText - Previous retained text.
 * @param previousSuffixStart - Previous suffix start after the edit.
 * @param currentText - Current text.
 * @param currentSuffixStart - Current suffix start after the edit.
 * @returns Whether the adjacent unchanged code unit still lines up.
 */
function textEditBoundaryMatches(
  previousText: string,
  previousSuffixStart: number,
  currentText: string,
  currentSuffixStart: number
): boolean {
  if (
    previousSuffixStart >= previousText.length ||
    currentSuffixStart >= currentText.length
  ) {
    return true;
  }

  return (
    previousText.charCodeAt(previousSuffixStart) ===
    currentText.charCodeAt(currentSuffixStart)
  );
}

/**
 * Finds the first changed offset for one contiguous insert or delete.
 *
 * @param previousText - Text content from the retained shape.
 * @param currentText - Current single-run text content.
 * @returns Offset where the edit begins, or undefined for a fallback edit.
 */
function findSingleContiguousEditOffset(
  previousText: string,
  currentText: string
): number | undefined {
  let prefix = 0;
  const minLength = Math.min(previousText.length, currentText.length);
  while (
    prefix < minLength &&
    previousText.charCodeAt(prefix) === currentText.charCodeAt(prefix)
  ) {
    prefix += 1;
  }

  let previousSuffix = previousText.length;
  let currentSuffix = currentText.length;
  while (
    previousSuffix > prefix &&
    currentSuffix > prefix &&
    previousText.charCodeAt(previousSuffix - 1) === currentText.charCodeAt(currentSuffix - 1)
  ) {
    previousSuffix -= 1;
    currentSuffix -= 1;
  }

  const previousChanged = previousSuffix - prefix;
  const currentChanged = currentSuffix - prefix;
  if (previousChanged === 0 && currentChanged === 0) {
    return undefined;
  }

  if (previousChanged > 0 && currentChanged > 0) {
    return undefined;
  }

  return prefix;
}

/**
 * Finds a conservative restart offset for a local text edit.
 *
 * Word wrapping can reflow from the start of the edited word, not just the first
 * changed code unit. Restarting from the nearest preceding whitespace boundary
 * keeps normal paragraph edits local while falling back toward the whole block
 * for very long unbroken words.
 *
 * @param previousText - Text content from the retained shape.
 * @param currentText - Current single-run text content.
 * @param affectedOffset - First changed offset from the text diff.
 * @returns Offset where suffix layout may safely restart.
 */
function findLocalEditRestartOffset(
  previousText: string,
  currentText: string,
  affectedOffset: number
): number {
  return Math.min(
    findPreviousQuireWhitespaceBoundary(previousText, affectedOffset),
    findPreviousQuireWhitespaceBoundary(currentText, affectedOffset)
  );
}
