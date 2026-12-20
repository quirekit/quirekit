import type { QuireKitChatMessageListItem, QuireKitChatMessagePart, QuireKitChatToolPart } from "@quirekit/ui";
import type { AiChatDocumentOperation, AiChatExecutionTraceEntry, AiChatMessage, AiChatSnapshot } from "../types";
import { messageActions, type ChatMessageOffers } from "./message-actions";
import { projectProcessSequences } from "./process/sequence";
import { failureLabel } from "./process/failure";
import { documentTools } from "./process/tools";
import { questionCard } from "../session/interactions";
import { aiChatAttachmentUrl } from "../attachments/read";

const readTools = new Set(["document_read", "document_help", "skill_read", "attachment_list", "attachment_search", "attachment_analyze", "attachment_read", "attachment_look"]);

/** @param message - Saved user turn. @returns One ordered gallery followed by its optional caption. */
function userParts(message: AiChatMessage): QuireKitChatMessagePart[] {
  const parts: QuireKitChatMessagePart[] = [];
  if (message.attachments?.length) {
    parts.push({
      id: `${message.id}:attachments`, kind: "attachment", layout: "wrap",
      items: message.attachments.map(attachment => {
        const { id, name, mediaType, size } = attachment;
        const url = aiChatAttachmentUrl(attachment);
        return { id, name, mediaType, size, source: "local", ...(url ? { url } : { actions: ["open"] }) };
      })
    });
  }
  if (!message.attachments?.length || message.content.trim()) {
    parts.push({ id: `${message.id}:text`, kind: "text", text: message.content });
  }
  return parts;
}

/** Project business state into engine-neutral public Chat props.
 * @param snapshot - Retained conversation state.
 * @param locale - Product language.
 * @returns Ordered public message projections.
 */
export function projectChatMessages(snapshot: Pick<AiChatSnapshot, "messages" | "reviews" | "documentEvents" | "outcome" | "checkpoints">, locale: "zh-CN" | "en",
  offers: ChatMessageOffers = {}): readonly QuireKitChatMessageListItem[] {
  const operations = new Map(snapshot.documentEvents.flatMap(event => event.type === "operation" ? [[event.operation.id, event.operation] as const] : []));
  const reviews = new Map(snapshot.reviews.map(review => [review.preview.id, review]));
  const waiting = new Set(snapshot.reviews.filter(review => review.state === "pending").map(review => review.preview.operationId));
  const progress = new Map(snapshot.documentEvents.flatMap(event => event.type === "progress" ? [[event.operationId, event.progress] as const] : []));
  return snapshot.messages.map((message, index) => {
    const state = message.errorCode === "stale-preview" ? "stopped" : message.status ?? (message.pending ? "streaming" : "complete");
    const interrupted = state === "stopped" || state === "error";
    const tailState = state === "pending" ? "streaming" : state;
    const structured = offers.detailRenderer && message.contentInDetail && message.detail !== undefined && state === "complete";
    const source = (message.parts ?? []).filter(part => !(structured && part.kind === "content") &&
      (part.kind !== "trace" || (part.entry.kind !== "agent" && part.entry.kind !== "model")));
    // Older histories retain the answer directly on the message, sometimes alongside tool records.
    if (message.role === "assistant" && !structured && message.content && !source.some(part => part.kind === "content")) {
      source.push({ id: `${message.id}:text`, kind: "content", content: message.content });
    }
    const cards = new Set<string>();
    const traces = new Map<string, AiChatExecutionTraceEntry>();
    for (const part of source) {
      if (part.kind === "question") cards.add("ask_user");
      if (part.kind === "tasks") cards.add(part.parallel ? "delegate" : "update_plan");
      if (part.kind === "trace" && part.entry.operationId !== undefined) {
        traces.set(part.entry.operationId, { ...traces.get(part.entry.operationId), ...part.entry });
      }
    }
    const seen = new Set<string>();
    const readIds = new Set<string>();
    // Facts are indexed, but only the first-arrival timeline determines placement.
    // Trace and SDK snapshots share one opaque operation ID and one visible Tool.
    const parts: QuireKitChatMessagePart[] = message.role === "user"
      ? userParts(message)
      : source.flatMap<QuireKitChatMessagePart>(part => {
        if (part.kind === "question") return [questionCard(part, locale)];
        if (part.kind === "tasks") return [{ id: part.id, kind: "custom", name: "task-progress",
          data: { ...part, messageId: message.id, settled: !message.pending }, fallback: locale === "zh-CN" ? "任务进度" : "Task progress" }];
        if (part.kind === "trace" && cards.has(part.entry.toolName ?? "") && part.entry.status !== "failed") return [];
        if (part.kind === "content") return [{
          id: part.id, kind: "text", format: "markdown", text: part.content,
          state: part === source.at(-1) ? tailState : "complete"
        }];
        if (part.kind === "reasoning") return [{ id: part.id, kind: "reasoning", text: part.content,
          state: part === source.at(-1) && (part.status === "streaming" || interrupted) ? tailState : "complete" }];
        if (part.kind === "compaction") return [{ id: part.id, kind: "custom", name: "compaction", data: "",
          fallback: locale === "zh-CN" ? "较早的对话已压缩成摘要" : "Earlier messages were summarized" }];
        if (part.kind === "steer") return [{ id: part.id, kind: "custom", name: "steer", data: part.content,
          fallback: `${locale === "zh-CN" ? "你补充：" : "You added: "}${part.content}` }];
        if (part.kind === "review") {
          const review = reviews.get(part.reviewId);
          return review === undefined ? [] : [{ id: part.id, kind: "custom", name: "document-review", data: review,
            fallback: locale === "zh-CN" ? "文档修改审阅" : "Document change review" }];
        }
        const operationId = part.kind === "document" ? part.operationId : part.entry.operationId;
        if (operationId !== undefined && seen.has(operationId)) return [];
        if (operationId !== undefined) seen.add(operationId);
        const id = operationId === undefined ? part.id : `operation:${operationId}`;
        const entry = operationId === undefined ? (part.kind === "trace" ? part.entry : undefined) : traces.get(operationId);
        const operation = operationId === undefined ? undefined : operations.get(operationId);
        if (!operation?.committed && readTools.has(operation?.toolName ?? entry?.toolName ?? "")) readIds.add(id);
        return [projectTool(id, entry, operation, operationId !== undefined && waiting.has(operationId), interrupted, locale,
          operationId === undefined ? undefined : progress.get(operationId))];
      });
    if (message.role === "user" && message.selectionQuote !== undefined) {
      parts.unshift({ id: `${message.id}:quote`, kind: "custom", name: "selection-quote",
        fallback: message.selectionQuote || (locale === "zh-CN" ? "所选文档内容" : "Selected document content") });
    }
    if (message.role === "assistant" && message.detail !== undefined) {
      parts.push({ id: `${message.id}:detail`, kind: "custom", name: "assistant-detail", data: message.detail,
        fallback: locale === "zh-CN" ? "回复详情" : "Answer details" });
    }
    if (message.evidence?.length) parts.push({ id: message.id + ":sources", kind: "custom", name: "sources",
      data: { evidence: message.evidence, messageId: message.id, pending: message.pending }, fallback: locale === "zh-CN" ? "读取记录" : "File reads" });
    if (message.references?.length) parts.push({ id: `${message.id}:references`, kind: "custom", name: "document-references",
      data: message.references, fallback: message.references.map(item => item.label).join(" · ") });
    const outcome = snapshot.checkpoints?.find(item => item.messageId === message.id) ?? (snapshot.outcome?.messageId === message.id ? snapshot.outcome : undefined);
    if (outcome &&
      !snapshot.reviews.some(review => review.messageId === message.id && review.state !== "approved")) parts.push({ id: `${message.id}:outcome`, kind: "custom", name: "document-result",
      data: outcome, fallback: outcome.title });
    // Keep the disclosure out of the streamed text sequence, clipboard and older conversations without usage.
    if (message.role === "assistant" && !message.pending) {
      const task = message.parts?.find(part => part.kind === "trace" && part.entry.kind === "agent" && part.entry.requests?.length);
      if (task?.kind === "trace") parts.push({ id: `${message.id}:usage`, kind: "custom", name: "task-usage", data: task.entry,
        fallback: locale === "zh-CN" ? "本次用量" : "Task usage" });
    }
    // The open or collapsed reasoning header already shows the streaming status.
    const last = parts.at(-1);
    const thinking = last?.kind === "reasoning" && last.state === "streaming";
    const prompt = snapshot.messages[index - 1];
    const actions = messageActions(message, interrupted, prompt?.role === "user" && (prompt.content.length > 0 || !!prompt.attachments?.length), state === "complete", offers, locale);
    return {
      messageId: message.id, author: message.role === "user" ? (locale === "zh-CN" ? "你" : "You") : "Quire AI",
      align: message.role === "user" ? "end" : "start", variant: message.role === "user" ? "soft" : "plain",
      parts: projectProcessSequences(parts, readIds, message.id, locale), state, ...(message.content ? { copyText: message.content } : {}),
      ...(thinking ? { statusText: "" } : {}),
      ...(interrupted ? { statusText: failureLabel(message.errorCode ?? (state === "stopped" ? "cancelled" : undefined), locale) } : {}),
      ...(actions.length ? { actions } : {})
    };
  });
}

/** Fold authoritative commits into the existing tool disclosure, never a trailing alert.
 * @param id - Stable first-arrival presentation identity.
 * @param entry - Latest redacted adapter trace, when supplied.
 * @param operation - SDK facts, independent of model success.
 * @param waiting - Whether this operation needs a review decision.
 * @param interrupted - Whether the turn ended without guaranteeing a final tool result.
 * @param locale - Product language.
 * @param progress - Latest progress the operation reported, when any.
 * @returns One compact public Tool with inspectable results and commit receipts.
 */
function projectTool(id: string, entry: AiChatExecutionTraceEntry | undefined, operation: AiChatDocumentOperation | undefined, waiting: boolean, interrupted: boolean, locale: "zh-CN" | "en", progress?: { readonly done?: number; readonly total?: number }): QuireKitChatToolPart {
  const expiredReview = operation?.error?.code === "stale-preview";
  const status = entry?.status === "failed" || entry?.status === "cancelled"
    ? entry.status : operation?.status ?? entry?.status ?? "running";
  const state = waiting ? "waiting" : expiredReview || (interrupted && (status === "running" || status === "pending")) ? "interrupted"
    : status === "completed" ? "succeeded" : status === "pending" ? "queued" : status;
  const value = entry?.result ?? operation?.result?.value;
  const output = operation === undefined ? value : {
    ...(value === undefined ? {} : { result: value }),
    document: { status: operation.status, committed: operation.committed, receipts: operation.receipts }
  };
  const counted = state === "running" && progress?.done !== undefined && progress.total !== undefined;
  const outcome = expiredReview ? (locale === "zh-CN" ? "未写入" : "Not applied")
    : state === "succeeded" && operation ? documentOutcomeLabel(operation, locale) : undefined;
  const toolName = entry?.toolName ?? operation?.toolName;
  const tool = toolName === undefined ? undefined : documentTools[toolName];
  return {
    id, kind: "tool", state, title: tool?.[locale === "zh-CN" ? 0 : 1] ?? (locale === "zh-CN" ? "文档操作" : "Document operation"),
    ...(tool ? { icon: tool[2] } : {}),
    ...(waiting ? { stateLabel: locale === "zh-CN" ? "等待批准" : "Awaiting approval" }
      : counted ? { stateLabel: locale === "zh-CN" ? `已处理 ${progress.done}/${progress.total}` : `${progress.done} of ${progress.total} done` }
      : outcome ? { stateLabel: outcome } : {}),
    ...(entry?.arguments === undefined ? {} : { input: stringify(entry.arguments)! }),
    ...(output === undefined ? {} : { output: stringify(output)! }),
    ...(state !== "failed" ? {} : { error: operation?.committed
      ? (locale === "zh-CN" ? "已有修改写入文档；本次操作未完成，可展开检查结果。" : "Changes were committed, but the operation did not finish. Expand to inspect the result.")
      : (locale === "zh-CN" ? "操作未完成，可展开检查输入与结果。" : "The operation did not complete. Expand to inspect its input and result.") })
  };
}

/** Describe the observed document effect even when a tool successfully returned rejected edit operations.
 * @param operation - SDK operation and its committed-write facts.
 * @param locale - Product language.
 * @returns An outcome worth showing beside the tool title, when known.
 */
function documentOutcomeLabel(operation: AiChatDocumentOperation, locale: "zh-CN" | "en"): string | undefined {
  const zh = locale === "zh-CN";
  if (operation.toolName === "document_edit") {
    const value = operation.result?.value;
    const edit = value && typeof value === "object" && "edit" in value ? value.edit : undefined;
    if (edit && typeof edit === "object" && "failed" in edit && Array.isArray(edit.failed)
      && "unprocessed" in edit && typeof edit.unprocessed === "number") {
      const skipped = edit.failed.length + edit.unprocessed;
      if (skipped > 0) {
        if (operation.committed) return zh ? `已写入部分修改，另有 ${skipped} 项未执行` : `Partially updated · ${skipped} skipped`;
        return zh ? `${skipped} 项未执行，文档未修改` : `Document unchanged · ${skipped} skipped`;
      }
    }
    if (!operation.committed && value && typeof value === "object" && "status" in value && value.status === "staged") {
      return zh ? "草稿步骤" : "Draft step";
    }
    if (!operation.committed) return zh ? "文档无改动" : "Document unchanged";
  }
  return operation.committed ? (zh ? "已修改文档" : "Document updated") : undefined;
}

/** Serialize only already-sanitized trace data for optional inspection.
 * @param value - Public trace payload.
 * @returns Readable trace content when present.
 */
function stringify(value: unknown): string | undefined {
  return value === undefined ? undefined : typeof value === "string" ? value : JSON.stringify(value, null, 2);
}
