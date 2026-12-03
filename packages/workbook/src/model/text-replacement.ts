import { workbookCellTextLimit } from "./cell";
import { WorkbookError } from "./error";
import { copyWorkbookTextRuns, isWorkbookTextBoundary } from "./text";
import type { WorkbookTextCell, WorkbookTextReplacement, WorkbookTextRun } from "./types";

/** @param input - Original authored text and optional formatting runs.
 * @param replacements - Disjoint substitutions expressed in original UTF-16 offsets.
 * @param charge - Optional accounting before allocating the new cell.
 * @returns Literal replacement and remapped runs, or null when all text was removed. */
export function replaceWorkbookTextSpans(input: WorkbookTextCell, replacements: readonly WorkbookTextReplacement[],
  charge?: (units: number) => void): WorkbookTextCell | null {
  const { value, textRuns } = input;
  const changes = [...replacements].sort((left, right) => left.start - right.start);
  let length = value.length;
  let previousEnd = 0;
  for (const { start, before, after } of changes) {
    const end = start + before.length;
    if (start < previousEnd || !before.length || !isWorkbookTextBoundary(value, start) || !isWorkbookTextBoundary(value, end)) {
      throw new WorkbookError("invalid-input", "Cell text changes must be nonoverlapping and preserve character boundaries.");
    }
    if (!value.startsWith(before, start)) {
      throw new WorkbookError("invalid-input", "The original cell text has changed. Read the current value before replacing it.");
    }
    previousEnd = end;
    length += after.length - before.length;
  }
  if (length > workbookCellTextLimit) throw new WorkbookError("resource-limit", "Replacement would exceed 32767 characters in a cell.");
  if (!length) return null;
  charge?.(length);

  const parts: string[] = [];
  const runs: WorkbookTextRun[] = [];
  const source = textRuns ?? [];
  let from = 0, to = 0, index = 0;

  /** @param end - First omitted source offset after the unchanged segment. */
  function keep(end: number): void {
    parts.push(value.slice(from, end));
    const shift = to - from;
    while (index < source.length) {
      const run = source[index]!;
      if (run.start >= end) break;
      if (from < end && run.end > from) {
        runs.push({ start: Math.max(run.start, from) + shift, end: Math.min(run.end, end) + shift, style: run.style });
      }
      if (run.end > end) break;
      index++;
    }
    to += end - from;
    from = end;
  }

  // Advance in the original string so text between separate corrections keeps its own font.
  for (const { start, before, after } of changes) {
    if (before === after) continue;
    keep(start);
    parts.push(after);
    const inherited = source[index];
    if (after && inherited && inherited.start <= start && inherited.end > start) {
      runs.push({ start: to, end: to + after.length, style: inherited.style });
    }
    from = start + before.length;
    to += after.length;
  }
  keep(value.length);
  const next = parts.join("");
  const remapped = copyWorkbookTextRuns(next, runs);
  return { kind: "value", value: next, ...(remapped && { textRuns: remapped }) };
}
