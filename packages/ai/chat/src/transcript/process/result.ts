import type { QuireKitChatToolPart } from "@quirekit/ui";
import type { AiChatDocumentOperation, AiChatExecutionTraceEntry, AiChatToolProgress, AiChatWorkspaceOptions } from "../../types";
import { describeTool } from "./tools";
import type { ProcessStep, DocumentOutcome } from "./types";

/** Fold authoritative commits into the existing tool disclosure, never a trailing alert.
 * @param id - Stable first-arrival presentation identity.
 * @param entry - Latest redacted adapter trace, when supplied.
 * @param operation - SDK facts, independent of model success.
 * @param waiting - Whether this operation needs a review decision.
 * @param interrupted - Whether the turn ended without guaranteeing a final tool result.
 * @param locale - Product language.
 * @param progress - Latest progress the operation reported, when any.
 * @param tools - How the host's own tools read.
 * @returns One step whose public Tool keeps inspectable results and commit receipts.
 */
export function projectTool(id: string, entry: AiChatExecutionTraceEntry | undefined, operation: AiChatDocumentOperation | undefined, waiting: boolean, interrupted: boolean, locale: "zh-CN" | "en", progress?: AiChatToolProgress, tools?: AiChatWorkspaceOptions["tools"]): ProcessStep {
  const expiredReview = operation?.error?.code === "stale-preview";
  const status = entry?.status === "failed" || entry?.status === "cancelled"
    ? entry.status : operation?.status ?? entry?.status ?? "running";
  const state = waiting ? "waiting" : expiredReview || (interrupted && (status === "running" || status === "pending")) ? "interrupted"
    : status === "completed" ? "succeeded" : status === "pending" ? "queued" : status;
  const value = entry?.result ?? operation?.result?.value;
  const output = operation === undefined ? value : {
    ...(value === undefined ? {} : { result: value }),
    ...(operation.error?.code ? { error: operation.error.code } : {}),
    document: { status: operation.status, committed: operation.committed, receipts: operation.receipts }
  };
  const counted = state === "running" && progress?.done !== undefined && progress.total !== undefined;
  const zh = locale === "zh-CN";
  const outcome = expiredReview ? { label: zh ? "未写入" : "Not applied" }
    : state === "succeeded" && operation ? documentOutcome(operation, locale) : undefined;
  const tool = describeTool(entry?.toolName ?? operation?.toolName, tools, locale);
  const title = tool?.title ?? (zh ? "文档操作" : "Document operation");
  // Built-in tools report progress in English for diagnostics, so only the host's own words are shown.
  const saying = state === "running" && !counted && (tool?.own || entry?.progress) ? progress?.summary : undefined;
  // What a finished step dealt with, such as the file it read, tells repeated calls of one tool apart.
  const said = state === "succeeded" && tool?.own ? entry?.progress?.summary : undefined;
  const part: QuireKitChatToolPart = {
    id, kind: "tool", state, title,
    ...(tool?.icon ? { icon: tool.icon } : {}),
    ...(waiting ? { stateLabel: locale === "zh-CN" ? "等待批准" : "Awaiting approval" }
      : counted ? { stateLabel: locale === "zh-CN" ? `已处理 ${progress.done}/${progress.total}` : `${progress.done} of ${progress.total} done` }
      : saying ? { stateLabel: saying }
      : outcome?.label ? { stateLabel: outcome.label }
      : said ? { stateLabel: said } : {}),
    ...(entry?.arguments === undefined ? {} : { input: stringify(entry.arguments)! }),
    ...(output === undefined ? {} : { output: stringify(output)! }),
    ...(state === "failed" && operation?.committed ? { error: zh
      ? "部分修改已写入，请检查结果后再试。" : "Some changes were applied. Check the result before retrying." } : {})
  };
  return {
    part, activity: outcome?.activity ?? tool?.activity ?? "other",
    ...(tool?.own ? { name: title } : {}),
    current: (tool?.current ?? (zh ? "正在处理文档" : "Working on the document")) + (counted ? ` ${progress.done}/${progress.total}` : ""),
    attention: outcome?.partial === true || state === "failed" || state === "cancelled" || state === "interrupted"
  };
}

/** Describe the observed document effect even when a tool successfully returned rejected edit operations.
 * @param operation - SDK operation and its committed-write facts.
 * @param locale - Product language.
 * @returns The effect, when the operation reported one.
 */
function documentOutcome(operation: AiChatDocumentOperation, locale: "zh-CN" | "en"): DocumentOutcome | undefined {
  const zh = locale === "zh-CN";
  if (operation.toolName === "document_edit") {
    const value = operation.result?.value;
    const edit = value && typeof value === "object" && "edit" in value ? value.edit : undefined;
    if (edit && typeof edit === "object" && "failed" in edit && Array.isArray(edit.failed)
      && "unprocessed" in edit && typeof edit.unprocessed === "number") {
      const skipped = edit.failed.length + edit.unprocessed;
      if (skipped > 0) {
        return { partial: true, label: operation.committed ? zh ? `已写入部分修改，另有 ${skipped} 项未执行` : `Partially updated, ${skipped} skipped`
          : zh ? `${skipped} 项未执行，文档未修改` : `Document unchanged, ${skipped} skipped` };
      }
    }
    if (!operation.committed && value && typeof value === "object" && "status" in value && value.status === "staged") {
      return { label: zh ? "草稿步骤" : "Draft step", activity: "draft" };
    }
    if (!operation.committed) return { label: zh ? "文档无改动" : "Document unchanged", activity: "unchanged" };
  }
  return operation.committed ? { activity: "edit" } : undefined;
}

/** Serialize only already-sanitized trace data for optional inspection.
 * @param value - Public trace payload.
 * @returns Readable trace content when present.
 */
function stringify(value: unknown): string | undefined {
  return value === undefined ? undefined : typeof value === "string" ? value : JSON.stringify(value, null, 2);
}
