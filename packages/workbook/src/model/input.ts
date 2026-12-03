import { fitsExcelNumber } from "./number";
import type { WorkbookCell } from "./types";

/**
 * Interprets an authored cell entry. A leading apostrophe forces text.
 * @param text - Literal input from a cell editor or plain-text clipboard.
 * @param openedText - Existing text displayed directly in the editor. Its first literal quote or equals sign is part of the content.
 * @param textFormat - Whether the destination uses Excel's Text entry format.
 * @returns Authored cell contents, or null for an empty entry.
 */
export function parseWorkbookInput(text: string, openedText?: string, textFormat = false): WorkbookCell | null {
  if (openedText !== undefined && (text === openedText || /^['=]/u.test(openedText) && text[0] === openedText[0])) {
    return { kind: "value", value: text };
  }
  if (text === "") return null;
  if (text.startsWith("'")) return { kind: "value", value: text.slice(1) };
  if (textFormat) return { kind: "value", value: text };
  if (text.startsWith("=") && text.length > 1) return { kind: "formula", formula: text };
  if (/^(TRUE|FALSE)$/iu.test(text)) return { kind: "value", value: text.toUpperCase() === "TRUE" };
  if (/^[+-]?(?:(?:0|[1-9]\d*)(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(text)) {
    const number = Number(text);
    // An identifier's full digit sequence is significant, including trailing zeros.
    if (Number.isFinite(number) && !/^[+-]?\d{16,}$/u.test(text) && fitsExcelNumber(number, text)) {
      return { kind: "value", value: number };
    }
  }
  return { kind: "value", value: text };
}
