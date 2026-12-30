import type { QuireKitChatMessageListItem, QuireKitChatMessagePart } from "@quirekit/ui";
import type { AiChatExecutionTraceEntry, AiChatMessage, AiChatSnapshot } from "../types";
import { messageActions } from "./actions";
import type { ChatMessageOffers } from "./types";
import { projectProcessSequences } from "./process/sequence";
import { failureLabel } from "./process/failure";
import { projectTool } from "./process/result";
import type { ProcessStep } from "./process/types";
import { questionCard } from "../session/interactions";
import { aiChatAttachmentUrl } from "../attachments/read";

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
 * @param offers - Actions available in this host.
 * @returns Ordered public message projections.
 */
export function projectChatMessages(snapshot: Pick<AiChatSnapshot, "messages" | "reviews" | "documentEvents" | "outcome" | "checkpoints">, locale: "zh-CN" | "en",
  offers: ChatMessageOffers = {}): readonly QuireKitChatMessageListItem[] {
  const operations = new Map(snapshot.documentEvents.flatMap(event => event.type === "operation" ? [[event.operation.id, event.operation] as const] : []));
  const reviews = new Map(snapshot.reviews.map(review => [review.preview.id, review]));
  const reviewed = new Set(snapshot.reviews.map(review => review.preview.operationId));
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
    const steps = new Map<string, ProcessStep>();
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
        if (part.kind === "reasoning") {
          const thought = { id: part.id, kind: "reasoning" as const, text: part.content,
            state: part === source.at(-1) && (part.status === "streaming" || interrupted) ? tailState : "complete" as const };
          steps.set(part.id, { part: thought, activity: "think", current: locale === "zh-CN" ? "正在思考" : "Thinking", attention: false,
            startedAt: part.startedAt, endedAt: part.endedAt });
          return [thought];
        }
        if (part.kind === "compaction") return [{ id: part.id, kind: "custom", name: "compaction", data: part.compaction,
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
        const step = projectTool(id, entry, operation, operationId !== undefined && waiting.has(operationId), interrupted, locale,
          entry?.progress ?? (operationId === undefined ? undefined : progress.get(operationId)), offers.tools);
        // The time of a reviewed edit is mostly the person reading it.
        steps.set(id, entry === undefined || (operationId !== undefined && reviewed.has(operationId)) ? step
          : { ...step, startedAt: Date.parse(entry.startedAt), endedAt: entry.finishedAt === undefined ? undefined : Date.parse(entry.finishedAt) });
        return [step.part];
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
    if (offers.resultOperation && seen.has(offers.resultOperation) && message.role === "assistant") {
      parts.push({ id: message.id + ":proposal", kind: "custom", name: "operation-result", data: offers.resultOperation,
        fallback: locale === "zh-CN" ? "待确认的修改" : "Pending changes" });
    } else if (outcome &&
      !snapshot.reviews.some(review => review.messageId === message.id && review.state !== "approved")) parts.push({ id: `${message.id}:outcome`, kind: "custom", name: "document-result",
      data: outcome, fallback: outcome.title });
    // Keep the disclosure out of the streamed text sequence, clipboard and older conversations without usage.
    if (message.role === "assistant" && !message.pending) {
      const task = message.parts?.find(part => part.kind === "trace" && part.entry.kind === "agent" && part.entry.requests?.length);
      if (task?.kind === "trace") parts.push({ id: `${message.id}:usage`, kind: "custom", name: "task-usage", data: task.entry,
        fallback: locale === "zh-CN" ? "本次用量" : "Task usage" });
    }
    // A compaction after the answer covers all of it, including its links and usage.
    const trailing = source.at(-1);
    if (trailing?.kind === "compaction") {
      const at = parts.findIndex(part => part.id === trailing.id);
      if (at >= 0) parts.push(...parts.splice(at, 1));
    }
    const asking = message.pending === true && source.some(part => part.kind === "question" && part.state === "pending");
    // The open or collapsed reasoning header already shows the streaming status.
    const last = parts.at(-1);
    const thinking = last?.kind === "reasoning" && last.state === "streaming";
    const prompt = snapshot.messages[index - 1];
    const actions = messageActions(message, interrupted, prompt?.role === "user" && (prompt.content.length > 0 || !!prompt.attachments?.length), state === "complete", offers, locale);
    return {
      messageId: message.id, author: message.role === "user" ? (locale === "zh-CN" ? "你" : "You") : "Quire AI",
      align: message.role === "user" ? "end" : "start", variant: message.role === "user" ? "soft" : "plain",
      parts: projectProcessSequences(parts, steps, message.id, locale), state, ...(message.content ? { copyText: message.content } : {}),
      ...(thinking ? { statusText: "" } : asking ? { statusText: locale === "zh-CN" ? "等待你的回答" : "Waiting for your answer" } : {}),
      ...(interrupted ? { statusText: message.errorMessage ?? failureLabel(message.errorCode ?? (state === "stopped" ? "cancelled" : undefined), locale) } : {}),
      ...(actions.length ? { actions } : {})
    };
  });
}
