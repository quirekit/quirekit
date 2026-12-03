import { WorkbookError } from "../../../model/error";

/** Maximum result columns for labelled text. */
export const workbookSplitLabelLimit = 32;
/** Maximum length of one label. */
export const workbookSplitLabelLength = 64;

const separator = /[\s,，;；|｜]/u;

/** @param labels - Literal keys in the requested output order.
 * @returns A parser that preserves missing fields and rejects repeated keys in a record. */
export function compileWorkbookLabelFields(labels: readonly string[]): (value: string) => readonly (string | null)[] {
  const order = new Map(labels.map((label, index) => [label.trim(), index]));
  if (order.has("") || order.size !== labels.length) throw new WorkbookError("invalid-input", "Choose distinct nonempty labels.");
  const keys = [...order.keys()].sort((a, b) => b.length - a.length)
    .map(label => label.replace(/[$.*+?^{}()|[\]\\]/gu, "\\$&"));
  const markers = new RegExp("(?:^|[\\s,，;；|｜])(" + keys.join("|") + ")[ \\t]*[:：=＝]", "gu");

  return value => {
    const matches = [...value.matchAll(markers)];
    if (!matches.length) return [];
    const fields: (string | null)[] = Array.from({ length: order.size }, () => null);
    for (const [index, match] of matches.entries()) {
      const label = match[1]!;
      const slot = order.get(label)!;
      if (fields[slot] !== null) throw new WorkbookError("invalid-input", "Duplicate label " + label + ".");
      const start = match.index + match[0].length;
      let end = matches[index + 1]?.index ?? value.length;
      // Only record separators that precede a known label or close the record are trimmed.
      while (end > start && separator.test(value[end - 1]!)) end--;
      fields[slot] = value.slice(start, end).trim();
    }
    return fields;
  };
}
