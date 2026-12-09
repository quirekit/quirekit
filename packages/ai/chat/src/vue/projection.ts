import type { QuireKitChatMessageListItem, QuireKitChatMessagePart, QuireKitChatToolPart } from "@quirekit/ui";
import type { AiChatDocumentOperation, AiChatExecutionTraceEntry, AiChatSnapshot } from "../types";
import { messageActions, type ChatMessageOffers } from "./message-actions";
import { projectProcessSequences } from "./process/sequence";
import { aiChatAttachmentUrl } from "../attachments/read";

const readTools = new Set(["document_read", "document_help", "skill_read"]);

/** Project business state into engine-neutral public Chat props.
 * @param snapshot - Retained conversation state.
 * @param locale - Product language.
 * @returns Ordered public message projections.
 */
export function projectChatMessages(snapshot: Pick<AiChatSnapshot, "messages" | "reviews" | "documentEvents">, locale: "zh-CN" | "en",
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
    const traces = new Map<string, AiChatExecutionTraceEntry>();
    for (const part of source) {
      if (part.kind === "trace" && part.entry.operationId !== undefined) {
        traces.set(part.entry.operationId, { ...traces.get(part.entry.operationId), ...part.entry });
      }
    }
    const seen = new Set<string>();
    const readIds = new Set<string>();
    // Facts are indexed, but only the first-arrival timeline determines placement.
    // Trace and SDK snapshots share one opaque operation ID and one visible Tool.
    const parts: QuireKitChatMessagePart[] = message.role === "user"
      ? [...message.content || !message.attachments?.length ? [{ id: `${message.id}:text`, kind: "text" as const, text: message.content }] : [],
        ...message.attachments?.length ? [{ id: `${message.id}:attachments`, kind: "attachment" as const, layout: "strip" as const,
          items: message.attachments.map(attachment => {
            const url = aiChatAttachmentUrl(attachment);
            return { id: attachment.id, name: attachment.name, mediaType: attachment.mediaType, size: attachment.size, source: "local" as const, ...(url ? { url } : {}) };
          }) }] : []]
      : source.flatMap<QuireKitChatMessagePart>(part => {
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
    const prompt = snapshot.messages[index - 1];
    const actions = messageActions(message, interrupted, prompt?.role === "user" && prompt.content.length > 0, state === "complete", offers, locale);
    return {
      messageId: message.id, author: message.role === "user" ? (locale === "zh-CN" ? "你" : "You") : "Quire AI",
      align: message.role === "user" ? "end" : "start", variant: message.role === "user" ? "soft" : "plain",
      parts: projectProcessSequences(parts, readIds, message.id, locale), state, ...(message.content ? { copyText: message.content } : {}),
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

const documentTools: Readonly<Record<string, readonly [chinese: string, english: string, icon: string]>> = {
  document_read: ["读取文档", "Read document", "fileText"],
  document_edit: ["修改文档", "Edit document", "edit"],
  document_transform: ["逐段处理文档", "Process document block by block", "textQuote"],
  document_help: ["查看编辑参数", "Look up edit parameters", "bookOpen"],
  skill_read: ["读取技能", "Read skill", "bookOpen"],
  delegate: ["分组同时处理", "Work on parts in parallel", "users"]
};

/** Serialize only already-sanitized trace data for optional inspection.
 * @param value - Public trace payload.
 * @returns Readable trace content when present.
 */
function stringify(value: unknown): string | undefined {
  return value === undefined ? undefined : typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

/** Translate stable harness categories without parsing exception text.
 * @param code - Machine failure category.
 * @param locale - Product language.
 * @returns Recovery-oriented status.
 */
export function failureLabel(code: string | undefined, locale: "zh-CN" | "en"): string {
  const chinese: Record<string, string> = {
    cancelled: "已停止生成。", timeout: "模型响应超时，可重新发送或调整连接。",
    "turn-budget-exceeded": "已达到本轮执行上限，请缩小任务范围后继续。",
    "no-progress": "连续几次修改都没有生效，已停止；已生效的修改仍保留。可展开上面的步骤查看原因。",
    "stale-preview": "文档已更新，这次修改未写入。",
    "provider-failed": "模型请求失败，请检查连接后继续。",
    "stale-revision": "工作簿已更新，这批草稿已失效。请基于当前内容重新发起任务。",
    "permission-denied": "当前权限不足以应用草稿。请检查工作簿和选区权限。",
    "draft-discarded": "草稿步骤失败，这批修改已丢弃。可展开步骤查看失败原因。",
    "rate-limited": "模型服务商限流或额度不足，可以稍后重试，或换个模型。",
    "context-exceeded": "对话超出了模型的上下文长度，可以压缩对话记录，或换个上下文更长的模型。",
    "invalid-response": "模型返回无效结果，请检查模型能力或重试。",
    "document-mismatch": "文档已切换，请新建对话后继续。", closed: "会话已关闭，请重新打开编辑器。", busy: "上一轮尚未结束，请等待或停止。"
  };
  if (locale === "zh-CN") return chinese[code ?? ""] ?? "本轮未完成，可以继续发送请求。";
  const english: Record<string, string> = {
    cancelled: "Generation stopped.",
    timeout: "The model timed out. Check the connection or send the request again.",
    "turn-budget-exceeded": "This turn reached its execution limit. Continue with a smaller task.",
    "no-progress": "Several edits in a row changed nothing, so the turn stopped. Applied changes remain; expand the steps above to see why.",
    "stale-preview": "The document changed. This proposed edit was not applied.",
    "provider-failed": "The model request failed. Check the connection before continuing.",
    "stale-revision": "The workbook changed. Start a new request using the current revision.",
    "permission-denied": "You no longer have permission to apply the draft.",
    "draft-discarded": "An edit step failed and the draft was discarded. Expand the steps to inspect the failure.",
    "rate-limited": "The provider is rate limiting or out of quota. Try again later or switch models.",
    "context-exceeded": "The conversation exceeds the model's context. Compact it or switch to a model with a longer context.",
    "invalid-response": "The model returned an invalid response. Check its capabilities or try again.",
    "document-mismatch": "The document was switched. Start a new conversation to continue.",
    closed: "This conversation is closed. Reopen the editor to continue.",
    busy: "The previous turn is still running. Wait or stop it before continuing."
  };
  return english[code ?? ""] ?? "The turn did not complete. You can send a follow-up.";
}
