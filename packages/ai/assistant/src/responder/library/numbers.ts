import type { AiChatAttachment } from "@quirekit/ai-chat/session";
import type { QuireAiReferenceQuery } from "@quirekit/ai-runtime";
import { coordinates, parts, rectangle } from "../references";

/** @param file - Attachment. @returns Whether the local extraction has addressable tabular data. */
export function tabular(file: AiChatAttachment): boolean {
  return (file.kind === "document" && /\.xlsx$/iu.test(file.name)) || (file.kind === "text" && /\.(csv|tsv)$/iu.test(file.name));
}

/** @param source - Delimited text. @param separator - Comma or tab. @param range - Explicit A1 selection. @returns Values, including quoted fields with newlines. */
function* delimited(source: string, separator: string, range: string) {
  const [first, last, extra] = range.split(":");
  if (!first || extra !== undefined) throw new Error("Use one A1 range.");
  const [left, top] = coordinates(first);
  const [right, bottom] = coordinates(last ?? first);
  if (right < left || bottom < top) throw new Error("Start at the top left.");
  let row = 1, column = 1, quoted = false, field = "";
  for (let index = 0; index <= source.length; index++) {
    const char = source[index];
    if (char === '"') {
      if (quoted && source[index + 1] === '"') { field += '"'; index++; }
      else quoted = !quoted;
    } else if (char === undefined || (!quoted && (char === separator || char === "\r" || char === "\n"))) {
      if (quoted) throw new Error("Unclosed quoted field.");
      if (row >= top && row <= bottom && column >= left && column <= right) yield field;
      field = "";
      if (char === separator) column++;
      else {
        if (char === "\r" && source[index + 1] === "\n") index++;
        column = 1;
        if (++row > bottom) break;
      }
    } else field += char;
  }
}

/** @param files - Allowed local files. @param input - Worksheet and region. @returns Numeric aggregates only, excluding blank and non-numeric values. */
export function analyzeCells(files: readonly AiChatAttachment[], input: Pick<QuireAiReferenceQuery, "file" | "part" | "range">): string {
  const { file, part = 1, range } = input;
  const target = files[file - 1];
  if (!Number.isSafeInteger(file) || !Number.isSafeInteger(part) || !target || !tabular(target) || !range) {
    throw new Error("Choose an XLSX, CSV or TSV file and a range such as B2:B20.");
  }
  const section = parts(target)[part - 1];
  if (!section) throw new Error("Unknown worksheet.");
  const values = target.kind === "document" ? rectangle(section.text, range).split(/[\t\n]/u).map(cell => cell.slice(cell.indexOf("=") + 1))
    : delimited(section.text, /\.tsv$/iu.test(target.name) ? "\t" : ",", range);
  let count = 0, excluded = 0, sum = 0, min = Infinity, max = -Infinity, adjustment = 0;
  for (const raw of values) {
    const text = raw.trim();
    if (!text) continue;
    const value = Number(text);
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/iu.test(text) || !Number.isFinite(value)) { excluded++; continue; }
    // Compensate rounding on long columns. Never evaluate formulas, macros or external references.
    const add = value - adjustment;
    const next = sum + add;
    adjustment = next - sum - add;
    sum = next;
    min = Math.min(min, value);
    max = Math.max(max, value);
    count++;
  }
  if (!Number.isFinite(sum)) throw new Error("Total exceeds numeric precision.");
  return JSON.stringify({ file, part, range, count, excluded, sum, mean: count ? sum / count : null, min: count ? min : null, max: count ? max : null });
}
