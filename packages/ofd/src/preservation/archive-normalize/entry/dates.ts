import { isValidOFDAttachmentDate, isValidSchemaDate } from "../../../model/date";
import { editSourceAttribute } from "../../xml/edits";
import type { SourceEdit, SourceElement } from "../../xml/types";
import type { StaticPlan } from "../static-content/types";
import { parameters } from "../static-content/xml";

export const annotationTimeField = "原注释修改时间";

/**
 * Keep the producer's local calendar day. Midnight written as hour 24 would require choosing
 * between the written day and the following one, so it cannot be reduced unambiguously.
 * @param value - A producer timestamp with an ISO time or a space separator.
 * @returns Original day if the entire date, clock and optional offset can be verified.
 */
export function producerCalendarDay(value: string): string | undefined {
  if (!/^\d{4}-\d\d-\d\d[T ]/u.test(value) || value.slice(11, 13) === "24") return;
  return isValidOFDAttachmentDate(value.replace(" ", "T")) ? value.slice(0, 10) : undefined;
}

/** @param value - Original annotation timestamp, including the six-field producer convention.
 * @returns The validated date, without inferring an offset or parsing a host-local time.
 */
function annotationDay(value: string): string | undefined {
  return producerCalendarDay(value.replace(/^(\d{4}-\d\d-\d\d)-(\d\d)-(\d\d)-(\d\d)$/u, "$1T$2:$3:$4"));
}

/**
 * Project LastModDate to table 61 while retaining time precision on that very annotation.
 * @param plan - Candidate and its source-located evidence.
 * @param path - Original annotation part.
 * @param node - Annotation with the original attribute.
 * @param fields - Existing parameter elements, including facts from an earlier projection.
 * @param edits - XML changes at the original offsets.
 * @returns Escaped parameter to append, an empty string if unchanged, or undefined on conflict.
 */
export function projectAnnotationDate(plan: StaticPlan, path: string, node: SourceElement,
  fields: readonly SourceElement[], edits: SourceEdit[]): string | undefined {
  const value = node.attributes.get("LastModDate")?.value, date = value?.trim();
  const id = node.attributes.get("ID")?.value;
  const site = "注释 " + (id ?? "（无标识）") + " 的 LastModDate";
  const clause = "6.10.1 a";
  const normalized = date && isValidSchemaDate(date);
  const day = normalized ? date : date && annotationDay(date);
  if (!day || !id || !value) {
    plan.blockers.push({ clause, path, message: site + " 缺少可核对的标识或完整有效的日历日期和时间。" });
    return;
  }

  // A repeated pass must keep exactly one inert original timestamp. Never overwrite an
  // unrelated producer field or manufacture a date from a parameter alone.
  const prior = fields.filter(field => field.attributes.get("Name")?.value === annotationTimeField);
  if (prior.length && (prior.length !== 1 || !normalized || prior[0]!.children.length || annotationDay(prior[0]!.text.trim()) !== day)) {
    plan.blockers.push({ clause, path, message: site + " 与已有的“" + annotationTimeField + "”参数无法唯一对应。" });
    return;
  }
  if (normalized) return "";
  editSourceAttribute(node, "LastModDate", day, edits);
  plan.changes.push({ clause, path, message: site + " 原值 " + value + " 已保留在注释参数中，日期按表 61 写为 " + day + "。" });
  return parameters({ [annotationTimeField]: value });
}
