import { WorkbookError } from "../../../model/error";
import { workbookColumns } from "../../../model/range";
import type { WorkbookTextSplitMode } from "../types";
import { compileWorkbookLabelFields } from "./labels";

/** @param mode - Field extraction syntax. @returns A parser for one cell, in worksheet order. */
export function splitWorkbookFields(mode: Exclude<WorkbookTextSplitMode, { type: "auto" | "extract" }>): (value: string) => readonly (string | null)[] {
  if (mode.type === "labels") return compileWorkbookLabelFields(mode.labels);
  if (mode.type === "fixed") {
    const cuts = [...mode.cuts].sort((a, b) => a - b);
    return value => {
      const characters = [...value];
      const fields: string[] = [];
      let from = 0;
      for (const cut of cuts) {
        if (cut >= characters.length) break;
        fields.push(characters.slice(from, cut).join(""));
        from = cut;
      }
      fields.push(characters.slice(from).join(""));
      return fields;
    };
  }

  const quote = mode.quote === "none" ? undefined : mode.quote === "single" ? "'" : '"';
  const delimiters = [...mode.delimiters].sort((a, b) => b.length - a.length);
  if (quote && delimiters.some(delimiter => delimiter.startsWith(quote))) {
    throw new WorkbookError("invalid-input", "A delimiter cannot begin with the field quote character.");
  }
  return value => readDelimitedFields(value, delimiters, quote, mode.collapse === true);
}

/** @param text - Contents of a single spreadsheet cell. @param tokens - Longest delimiters first.
 * @param quote - Optional text qualifier. @param collapse - Treat adjacent delimiters as one.
 * @returns Text and explicit blank fields in their original order. */
function readDelimitedFields(text: string, tokens: readonly string[], quote: string | undefined, collapse: boolean): readonly (string | null)[] {
  const fields: (string | null)[] = [];
  let field = "", opened = false, closed = false, next = 0;

  /** @param index - Current character position. @returns Its longest matching delimiter, if any. */
  const delimiterAt = (index: number) => tokens.find(token => text.startsWith(token, index));

  /** Finishes one field, distinguishing a quoted empty string from an empty slot. */
  function complete(): void {
    if (fields.length >= workbookColumns) throw new WorkbookError("resource-limit", "Split fields exceed the worksheet column limit.");
    fields.push(field || (closed ? "" : null));
    field = "";
    closed = false;
  }

  while (next < text.length) {
    const character = text[next++]!;
    if (opened) {
      if (character !== quote) field += character;
      else if (text[next] === quote) { field += character; next++; }
      else { opened = false; closed = true; }
      continue;
    }

    const delimiter = delimiterAt(next - 1);
    if (delimiter) {
      complete();
      next += delimiter.length - 1;
      if (collapse) {
        let adjacent = delimiterAt(next);
        while (adjacent) { next += adjacent.length; adjacent = delimiterAt(next); }
      }
      continue;
    }
    if (closed) {
      if (/\s/u.test(character)) continue;
      throw new WorkbookError("invalid-input", "A closing text quote must be followed by a separator or the end of the cell.");
    }
    if (field === "" && character === quote) opened = true;
    else field += character;
  }
  if (opened) throw new WorkbookError("invalid-input", "A quoted text field has no closing quote.");
  complete();
  return fields;
}
