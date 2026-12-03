import { workbookDateSerial } from "../../../model/date";
import { WorkbookError } from "../../../model/error";
import type { WorkbookCellResult } from "../../../model/types";
import type { WorkbookFilterOperator } from "../../types";
import { compileWorkbookRowFilter } from "../conditions";

const operators = { "=": "eq", "<>": "ne", ">": "gt", ">=": "gte", "<": "lt", "<=": "lte" } as const satisfies Readonly<Record<string, WorkbookFilterOperator>>;

/** @param criterion - Evaluated criterion value. @param dateSystem - Worksheet's Excel calendar.
 * @returns A typed field test, or null when the criterion cell is blank. */
export function compileWorkbookAdvancedCondition(criterion: WorkbookCellResult, dateSystem: "1900" | "1904"):
  ((actual: WorkbookCellResult) => boolean) | null {
  if (criterion.status !== "value") throw new WorkbookError("invalid-input", "高级筛选条件必须是可计算的数值、逻辑值或文本。");
  const { value } = criterion;
  if (value === null || value === "") return null;
  if (typeof value !== "string") return actual => actual.status === "value" && actual.value === value;

  const sign = /^(>=|<=|<>|=|>|<)/u.exec(value)?.[1] as keyof typeof operators | undefined;
  let operand = sign ? value.slice(sign.length) : value;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(operand);
  const date = iso ? workbookDateSerial(Number(iso[1]), Number(iso[2]), Number(iso[3]), dateSystem) : NaN;
  // Bare text is a prefix. Pair a final, unescaped tilde before appending the wildcard.
  if (!sign && !Number.isFinite(date)) {
    const escapes = /~+$/u.exec(operand)?.[0].length ?? 0;
    operand += escapes % 2 ? "~*" : "*";
  }
  const compare = compileWorkbookRowFilter([{ column: 0, rule: { kind: "custom", join: "all", conditions: [
    { operator: sign ? operators[sign] : "eq", value: Number.isFinite(date) ? String(date) : operand }
  ] } }], dateSystem);
  return actual => compare(() => actual);
}
