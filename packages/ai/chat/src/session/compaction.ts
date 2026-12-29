import { resolveAiChatSelectedModel } from "../model-selection";
import type { AiChatCompaction, AiChatContextUsage } from "../conversations/types";
import type { AiChatWorkspaceOptions } from "../types";
import { usableContextTokens } from "./models";
import { createChatId, publish, readableCompaction, showCompaction, updateChatMessage } from "./state";
import { offerReviews, type OfferedReviews } from "./reviews";
import { submitChatTurn } from "./turn";
import type { ChatState } from "./types";

/**
 * Runs the compaction the person asked for. The draft stays editable and new requests join the queue. They are sent
 * after a success; otherwise they wait, because the conversation may still be too large for them.
 * @param state - Controller internals.
 * @param options - Workspace options with the responder.
 * @param focus - Optional guidance for the summary.
 * @returns Whether the conversation was compacted.
 */
export async function compactConversation(state: ChatState, options: AiChatWorkspaceOptions, focus?: string): Promise<boolean> {
  const { responder } = options;
  if (state.destroyed || state.snapshot.pending || responder.compact === undefined) return false;
  const { models, selectedModelId, thinkingLevel, contextLimit } = state.snapshot;
  const model = resolveAiChatSelectedModel(models, selectedModelId);
  const answer = [...state.snapshot.messages].reverse().find(message => message.role === "assistant");
  const controller = new AbortController();
  let estimate: AiChatContextUsage | undefined;
  let reported: AiChatCompaction | undefined;
  let reviews: OfferedReviews | undefined;
  const running = Promise.resolve().then(() => responder.compact!(model, {
    focus, thinkingLevel, contextTokens: usableContextTokens(model, contextLimit), signal: controller.signal,
    reviews: () => (reviews = offerReviews(state, false)).facts,
    measured: context => { estimate = context; },
    onCompaction(compaction) {
      reported = compaction;
      if (!state.destroyed && answer) showCompaction(state, answer.id, readableCompaction(options.document, compaction));
    }
  }));
  let failed = false;
  const settled = running.catch(() => { failed = true; return false; });
  state.compacting = { controller, settled };
  publish(state, { pending: true, compacting: true, errorCode: undefined });
  const compacted = await settled;
  state.compacting = undefined;
  if (state.destroyed) return compacted;
  if (compacted && answer) reviews?.accept(answer.id);
  // A responder that only returns the outcome still leaves a plain marker.
  if (compacted && !reported && answer) {
    const parts = state.snapshot.messages.find(message => message.id === answer.id)?.parts ?? [];
    updateChatMessage(state, answer.id, { parts: [...parts, { id: createChatId("compaction"), kind: "compaction" }] });
  }
  // The marker already explains a reported failure.
  publish(state, { compacting: false, pending: state.resetting, ...(compacted ? { context: estimate } : {}), ...(failed && !reported ? { errorCode: "session-failed" } : {}) });
  if (compacted || reported) state.onTurnSettled?.();
  const next = state.queue.values().next().value;
  if (compacted && next && !state.resetting && !state.active) void submitChatTurn(state, options, next);
  return compacted;
}
