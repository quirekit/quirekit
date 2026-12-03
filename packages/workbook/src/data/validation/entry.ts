import { parseWorkbookInput } from "../../model/input";
import type { WorkbookCell } from "../../model/types";
import { parseWorkbookProgressEntry } from "./progress";
import { isWorkbookTextValidationType } from "./text";
import type { WorkbookValidationDefinition } from "./types";

/** @param text - Draft exactly as entered. @param type - Input rule for its destination.
 * @param openedText - Existing literal from the opened editor. @param numberFormat - Effective format for typed or pasted text.
 * @returns Authored contents before commit validation. */
export function parseWorkbookValidationEntry(text: string, type?: WorkbookValidationDefinition["type"], openedText?: string,
  numberFormat?: string): WorkbookCell | null {
  if (type === "progress") return parseWorkbookProgressEntry(text, openedText);
  const input = parseWorkbookInput(text, openedText, numberFormat === "@");
  // Preserve every typed character before a long number can lose precision or a country prefix.
  return isWorkbookTextValidationType(type) && input?.kind === "value" && typeof input.value !== "string"
    ? { kind: "value", value: text } : input;
}
