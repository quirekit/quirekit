import { v4 as uuidv4 } from "uuid";
import { WorkbookError } from "../../model/error";
import { workbookColumns } from "../../model/range";
import { numberBatchSize, workbookNumberEditLimit } from "./limits";
import { resumeNumberTask } from "./schedule";
import type { WorkbookNumberPaste, WorkbookNumberPasteOptions } from "./types";

const maximumText = 16 * 1024 * 1024;
const maximumField = 64;
const previews = new WeakMap<WorkbookNumberPaste, Float64Array>();
const decimal = /^[+-]?((?:0|[1-9]\d*)(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/u;

/** @returns A consistent error for blank, ambiguous and imprecise clipboard fields. */
function invalidNumber(): WorkbookError {
  return new WorkbookError("invalid-input", "请仅粘贴普通数字，每格最多 15 位有效数字。不支持空白、前导零、千分位或公式。");
}

/** @param text - One bounded field from a tab-separated source.
 * @returns A finite decimal value without interpreting formulas, dates, identifiers or localized text. */
function readNumber(text: string): number {
  const match = decimal.exec(text);
  if (!match) throw invalidNumber();
  const digits = match[1]!.replace(".", "").replace(/^0+/u, "");
  const value = Number(text);
  if (digits.length > 15 || !Number.isFinite(value) || value === 0 && digits.length > 0) throw invalidNumber();
  return value || 0;
}

/** @param text - Plain clipboard text, with tabs between cells and CR, LF or CRLF between rows.
 * @param options - Local progress and cancellation for this read.
 * @returns A frozen preview usable only with its original, privately retained numeric buffer. */
export async function prepareWorkbookNumberPaste(text: string, options: WorkbookNumberPasteOptions = {}): Promise<WorkbookNumberPaste> {
  const { signal, progress } = options;
  signal?.throwIfAborted();
  if (typeof text !== "string" || !text.length) throw invalidNumber();
  if (text.length > maximumText) throw new WorkbookError("resource-limit", "粘贴数值的文本最多为 16 MiB。");

  // Even a one-digit value needs one separator except at the end. Keep only the numeric payload.
  const values = new Float64Array(Math.min(workbookNumberEditLimit, Math.ceil(text.length / 2)));
  let offset = 0, count = 0, rows = 0, columns = 0, width = 0;
  while (offset < text.length) {
    if (count >= workbookNumberEditLimit || width >= workbookColumns) {
      throw new WorkbookError("resource-limit", "粘贴数值最多支持 100 万格，且每行不超过 16,384 列。");
    }
    const start = offset;
    while (offset < text.length && text[offset] !== "\t" && text[offset] !== "\r" && text[offset] !== "\n") {
      if (offset - start >= maximumField) throw invalidNumber();
      offset++;
    }
    values[count++] = readNumber(text.slice(start, offset));
    width++;
    const delimiter = text[offset];
    if (delimiter === "\t") {
      if (++offset === text.length) throw invalidNumber();
    } else {
      columns ||= width;
      if (width !== columns) throw new WorkbookError("invalid-input", "粘贴数值的每一行必须有相同的列数。");
      rows++;
      width = 0;
      if (delimiter) offset += delimiter === "\r" && text[offset + 1] === "\n" ? 2 : 1;
    }
    // Never expose a partial preview or depend on a frame while the page is in the background.
    if (count % numberBatchSize === 0 || offset === text.length) {
      progress?.(offset, text.length);
      if (offset < text.length) await resumeNumberTask();
      signal?.throwIfAborted();
    }
  }
  const preview = Object.freeze({ id: uuidv4(), rows, columns, first: values[0]!, last: values[count - 1]! });
  previews.set(preview, values.subarray(0, count));
  return preview;
}

/** @param source - Original preview approved by this caller.
 * @returns Private row-major values for numeric transaction preparation. */
export function pasteValues(source: WorkbookNumberPaste): Readonly<Float64Array> {
  const values = previews.get(source);
  if (!values) throw new WorkbookError("invalid-input", "粘贴预览已失效，请重新粘贴数值。");
  return values;
}
