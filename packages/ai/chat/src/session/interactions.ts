import type { QuireAiQuestion, QuireAiSessionActions } from "@quirekit/ai-runtime";
import type { QuireKitChatQuestionAnswer, QuireKitChatQuestionPart } from "@quirekit/ui";
import type { AiChatQuestionPart, AiChatTaskPart } from "../types";
import type { ChatState } from "./types";
import { updateChatMessage } from "./state";

/**
 * @param part - Stored decisions without any executable continuation.
 * @param locale - Language of the surrounding chat.
 * @returns Public controlled form, including any partial answers after a remount.
 */
export function questionCard(part: AiChatQuestionPart, locale: "zh-CN" | "en"): QuireKitChatQuestionPart {
  const zh = locale === "zh-CN";
  return {
    id: part.id, requestId: part.id, kind: "question", title: zh ? "确认后继续" : "Answer to continue",
    state: part.state, draft: part.answers, answers: part.answers,
    questions: part.questions.map(({ title, options, multiple }, index) => ({
      id: String(index), title, required: true, kind: options?.length ? multiple ? "multiple" : "single" : "text",
      ...(options?.length ? { options: options.map((label, key) => ({ label, value: String(key) })),
        customOption: { value: "other", label: zh ? "其他" : "Other" } } : {})
    }))
  };
}

/**
 * Decode only choices offered by this card. An incomplete or stale event must not unblock execution.
 * @param questions - Original ordered prompts.
 * @param answers - Form submission.
 * @returns Labels and free text, or undefined for an invalid submission.
 */
export function decode(questions: readonly QuireAiQuestion[], answers: readonly QuireKitChatQuestionAnswer[]): string[][] | undefined {
  if (answers.length !== questions.length) return;
  const result: string[][] = [];
  for (const [index, question] of questions.entries()) {
    const answer = answers.find(item => item.questionId === String(index));
    if (!answer) return;
    const values = typeof answer.value === "string" ? [answer.value] : answer.value;
    if (!values.length || (!question.multiple && values.length !== 1) || new Set(values).size !== values.length) return;
    const decoded: string[] = [];
    for (const value of values) {
      const text = !question.options?.length ? value : value === "other" ? answer.custom : /^[0-7]$/u.test(value) ? question.options[Number(value)] : undefined;
      if (!text?.trim()) return;
      decoded.push(text.trim());
    }
    result.push(decoded);
  }
  return result;
}

/**
 * @param state - Conversation owning the in-flight tool.
 * @param active - Captured turn. A replaced turn cannot consume these answers.
 * @param nextId - Part identity generator shared with text and trace parts.
 * @returns Live interaction port, retained even while the panel is closed.
 */
export function turnActions(state: ChatState, active: NonNullable<ChatState["active"]>, nextId: (kind: string) => string): QuireAiSessionActions {
  /** @param part - Latest serializable card state at its original message position. */
  function put(part: AiChatQuestionPart | AiChatTaskPart): void {
    if (state.destroyed || state.active !== active) return;
    const parts = [...(state.snapshot.messages.find(message => message.id === active.messageId)?.parts ?? [])];
    const index = parts.findIndex(item => item.id === part.id);
    parts[index < 0 ? parts.length : index] = part;
    updateChatMessage(state, active.messageId, { parts });
    state.milestone?.();
  }
  return {
    bindHelper(group, index, cancel) {
      const stops = active.helperStops ??= new Map();
      const key = active.messageId + ":" + group + ":" + index;
      stops.set(key, cancel);
      return () => { if (stops.get(key) === cancel) stops.delete(key); };
    },
    progress(group, steps) {
      if (!active.controller.signal.aborted) put({ id: active.messageId + ":" + group, kind: "tasks", parallel: group !== "plan", steps });
    },
    async askUser(questions, signal) {
      const stop = AbortSignal.any([signal, active.controller.signal]);
      stop.throwIfAborted();
      if (active.answer || state.active !== active) throw new Error("A question must belong to the current task.");
      const id = nextId("question");
      return new Promise((resolve, reject) => {
        const part: AiChatQuestionPart = { id, kind: "question", questions, answers: [], state: "pending" };
        /** Stop waiting before publishing expiry so late clicks cannot answer. */
        function expire(): void {
          active.answer = undefined;
          put({ ...part, state: "expired" });
          reject(stop.reason);
        }
        stop.addEventListener("abort", expire, { once: true });
        active.answer = (partId, answers, draft) => {
          if (partId !== id || stop.aborted || state.active !== active) return false;
          if (draft) { put({ ...part, answers }); return true; }
          const result = decode(questions, answers);
          if (!result) return false;
          active.answer = undefined;
          stop.removeEventListener("abort", expire);
          put({ ...part, state: "answered", answers });
          resolve(result);
          return true;
        };
        put(part);
      });
    }
  };
}
