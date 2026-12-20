/**
 * Verifies a local insert/delete from a known dirty offset.
 *
 * Transaction mapping can provide the first changed text offset in the final
 * document, which avoids scanning an unchanged long-prefix for tail edits. The
 * suffix is still checked so a broad or stale hint falls back to the full diff.
 *
 * @param previousText - Text content from the retained shape.
 * @param currentText - Current single-run text content.
 * @param dirtyTextOffset - Textblock-local offset where the edit starts.
 * @returns Dirty offset when it describes a pure insert/delete, or undefined.
 */
export function findSingleContiguousEditOffsetFromHint(
  previousText: string,
  currentText: string,
  dirtyTextOffset: number
): number | undefined {
  if (!Number.isInteger(dirtyTextOffset)) {
    return undefined;
  }

  const offset = Math.max(
    0,
    Math.min(dirtyTextOffset, previousText.length, currentText.length)
  );
  const lengthDelta = currentText.length - previousText.length;

  if (lengthDelta > 0) {
    const currentSuffixStart = offset + lengthDelta;
    return textSlicesEqual(previousText, offset, currentText, currentSuffixStart)
      ? offset
      : undefined;
  }

  if (lengthDelta < 0) {
    const previousSuffixStart = offset - lengthDelta;
    return textSlicesEqual(previousText, previousSuffixStart, currentText, offset)
      ? offset
      : undefined;
  }

  return undefined;
}

/**
 * Compares two string suffixes without allocating substring copies.
 *
 * @param left - First text value.
 * @param leftStart - Start offset in the first text.
 * @param right - Second text value.
 * @param rightStart - Start offset in the second text.
 * @returns Whether the suffixes are equal.
 */
function textSlicesEqual(
  left: string,
  leftStart: number,
  right: string,
  rightStart: number
): boolean {
  const leftLength = left.length - leftStart;
  const rightLength = right.length - rightStart;
  if (
    leftStart < 0 ||
    rightStart < 0 ||
    leftLength < 0 ||
    rightLength < 0 ||
    leftLength !== rightLength
  ) {
    return false;
  }

  for (let offset = 0; offset < leftLength; offset += 1) {
    if (left.charCodeAt(leftStart + offset) !== right.charCodeAt(rightStart + offset)) {
      return false;
    }
  }

  return true;
}
