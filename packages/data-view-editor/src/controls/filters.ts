import type { DataField, DataFilter, DataQuery, DataView } from "@quirekit/data-view";
import { dataViewDisplayValue } from "./presentation";

/** Known operator labels; available operators are narrowed by the field. */
export const filterLabels = {eq: "等于", neq: "不等于", contains: "包含", lt: "小于", lte: "不大于", gt: "大于", gte: "不小于", isEmpty: "为空", isNotEmpty: "不为空"};
const englishFilters = {eq: "Equals", neq: "Does not equal", contains: "Contains", lt: "Less than", lte: "At most", gt: "Greater than", gte: "At least", isEmpty: "Is empty", isNotEmpty: "Is not empty"};
/** @param field - Typed field. @param en - English descriptions. @returns Only semantically valid filter operators. */
export function filterOperators(field: DataField, en = false) {
  const ops: (keyof typeof filterLabels)[] = field.type === "multiSelect" ? ["contains"] : field.type === "text" ? ["contains", "eq", "neq"] : ["eq", "neq"];
  if (["number", "date", "datetime"].includes(field.type)) ops.push("gt", "gte", "lt", "lte");
  return [...ops, "isEmpty" as const, "isNotEmpty" as const].map(value => ({value, label: (en ? englishFilters : filterLabels)[value]}));
}
/** Preserves each imported compound rule as a unit in an AND list.
 * @param filter - Existing complete expression.
 * @returns Top-level conjunction entries without flattening OR semantics.
 */
export function filterEntries(filter?: DataFilter): readonly DataFilter[] { return !filter ? [] : "all" in filter ? filter.all : [filter]; }
/** @param query - Current sort and filter. @param entries - Remaining conjunction. @returns Query without an empty logical group. */
export function withFilterEntries(query: DataQuery, entries: readonly DataFilter[]): DataQuery {
  const {filter: _filter, ...rest} = query;
  return {...rest, ...(entries.length ? {filter: entries.length === 1 ? entries[0]! : {all: entries}} : {})};
}
/** @param filter - Rule or preserved compound group. @param fields - Schema. @param en - English descriptions. @returns Human-readable condition without changing its logic. */
export function filterDescription(filter: DataFilter, fields: readonly DataField[], en = false): string {
  if ("all" in filter) return `(${filter.all.map(child => filterDescription(child, fields, en)).join(en ? " and " : " 且 ")})`;
  if ("any" in filter) return `(${filter.any.map(child => filterDescription(child, fields, en)).join(en ? " or " : " 或 ")})`;
  const field = fields.find(field => field.id === filter.fieldId);
  const value = "value" in filter ? field ? dataViewDisplayValue(field, field.type === "multiSelect" ? [String(filter.value)] : filter.value, en) : String(filter.value) : "";
  return `${field?.name ?? filter.fieldId} ${(en ? englishFilters : filterLabels)[filter.op]}${value ? ` ${value}` : ""}`;
}

/** @param view - Authored projection. @param field - Selected schema field. @param operator - Available operator.
 * @param input - Entered text or choice identifier. @param en - English validation messages.
 * @returns Complete expression with the predicate appended or a visible validation message. */
export function appendViewFilter(view: DataView, field: DataField, operator: string, input: string, en = false): DataView | string {
  const op = filterOperators(field).find(item => item.value === operator)?.value;
  if (!op) return en ? "Select a condition." : "请选择筛选条件";
  let rule: DataFilter;
  if (op === "isEmpty" || op === "isNotEmpty") rule = {fieldId: field.id, op};
  else {
    if (!input.trim()) return en ? "Enter a filter value." : "请填写筛选值";
    const value = field.type === "number" ? Number(input) : field.type === "boolean" ? input === "true" : input;
    if (typeof value === "number" && !Number.isFinite(value)) return en ? "Enter a valid number." : "请输入有效数字";
    rule = {fieldId: field.id, op, value};
  }
  return {...view, query: withFilterEntries(view.query, [...filterEntries(view.query.filter), rule])};
}
