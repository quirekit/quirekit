import { WorkbookError, workbookDateSerial, type WorkbookCell } from "@quirekit/workbook";
import type { WorkbookCollectionField } from "./types";

/** Maximum size of one text answer passed through the room. */
export const workbookCollectionAnswerLimit = 2_000;

/** An input diagnostic allowed on the submit-only form. */
export class WorkbookCollectionAnswerError extends WorkbookError {
  /** @param label - Public question label. @param reason - Constraint violated by the answer. */
  constructor(label: string, reason: string) { super("invalid-input", label ? `「${label}」${reason}` : reason); }
}

/** @param fields - Approved public schema. @param answers - Untrusted answer vector.
 * @param dateSystem - Epoch of the destination workbook. @returns Detached typed values in question order. */
export function readWorkbookCollectionAnswers(fields: readonly WorkbookCollectionField[], answers: readonly string[],
  dateSystem: "1900" | "1904"): readonly (WorkbookCell | null)[] {
  if (!Array.isArray(answers) || answers.length !== fields.length) throw new WorkbookCollectionAnswerError("", "请按当前表单填写后提交。");
  const cells = fields.map((field, index): WorkbookCell | null => {
    const input = answers[index];
    if (typeof input !== "string" || input.length > workbookCollectionAnswerLimit) throw new WorkbookCollectionAnswerError(field.label, "超出可提交的字数。");
    const cleaned = input.trim();
    if (!cleaned) {
      if (field.required) throw new WorkbookCollectionAnswerError(field.label, "为必填项。");
      return null;
    }
    if (field.kind === "number") {
      const number = Number(cleaned);
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(cleaned) || !Number.isFinite(number)) {
        throw new WorkbookCollectionAnswerError(field.label, "需要填写有效数值。");
      }
      return { kind: "value", value: number };
    }
    if (field.kind === "date") {
      const date = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(cleaned);
      if (!date) throw new WorkbookCollectionAnswerError(field.label, "需要填写有效日期。");
      const serial = workbookDateSerial(Number(date[1]), Number(date[2]), Number(date[3]), dateSystem);
      if (!Number.isFinite(serial)) throw new WorkbookCollectionAnswerError(field.label, "需要填写有效日期。");
      return { kind: "value", value: serial };
    }
    if (field.kind === "choice" && !field.choices?.includes(input)) throw new WorkbookCollectionAnswerError(field.label, "需要从给定选项中选择。");
    return { kind: "value", value: input };
  });
  if (!cells.some(cell => cell !== null)) throw new WorkbookCollectionAnswerError("", "请至少填写一项。");
  return cells;
}
