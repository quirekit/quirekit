import { text, textContent, type XmlElement } from '../../xml/index.ts';
import type { SmartArtTextEdit } from '../types.ts';

/** @param edits - Ranges in the original labels. @returns Validated, ordered edits grouped by point id. */
export function labelChanges(edits: readonly SmartArtTextEdit[]) {
  if (!edits.length) throw new Error('Expected SmartArt text edits.');
  const groups = new Map<string, SmartArtTextEdit[]>();
  for (const edit of edits) {
    const group = groups.get(edit.id) ?? [];
    group.push(edit);
    groups.set(edit.id, group);
  }
  return Array.from(groups, ([id, ranges]) => {
    ranges.sort((a, b) => a.start - b.start);
    let cursor = 0;
    const before = ranges[0]!.before;
    let value = '';
    for (const edit of ranges) {
      const { start, end } = edit;
      if (edit.before !== before || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
          start < cursor || end < start || end > before.length ||
          /[\udc00-\udfff]/u.test(before[start] ?? '') || /[\udc00-\udfff]/u.test(before[end] ?? ''))
        throw new Error('Invalid or overlapping SmartArt text ranges.');
      value += before.slice(cursor, start) + edit.text;
      cursor = end;
    }
    return { id, before, text: value + before.slice(cursor), ranges };
  });
}

/**
 * Project the same logical ranges independently onto the data and drawing runs.
 * Traverse right to left, so a later replacement never shifts an earlier offset.
 * @param runs - Authored text elements of one label.
 * @param ranges - Ordered edits in original UTF-16 coordinates.
 */
export function patchRuns(runs: XmlElement[], ranges: readonly SmartArtTextEdit[]): void {
  let length = 0;
  const starts = runs.map(run => {
    const start = length;
    length += textContent(run).length;
    return start;
  });
  let last = runs.length - 1;
  for (let i = ranges.length - 1; i >= 0; i--) {
    const edit = ranges[i]!;
    while (last > 0 && starts[last]! >= edit.end && starts[last]! > edit.start) last--;
    const tail = textContent(runs[last]!).slice(edit.end - starts[last]!);
    const endRun = last;
    while (last > 0 && starts[last]! > edit.start) {
      runs[last]!.children = [text(last === endRun ? tail : '')];
      last--;
    }
    const head = textContent(runs[last]!).slice(0, edit.start - starts[last]!);
    runs[last]!.children = [text(head + edit.text + (last === endRun ? tail : ''))];
  }
}
