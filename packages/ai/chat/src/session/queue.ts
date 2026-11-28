import { resolveAiChatSelectedModel } from "../model-selection";
import type { AiChatQueuedRequest, AiChatWorkspaceOptions } from "../types";
import { createChatId, publish } from "./state";
import type { ChatState, ChatTurnInput } from "./types";

/** @param state - Current editable conversation. @returns Literal user input and the policy it was accepted under. */
export function readDraftTurn(state: ChatState): ChatTurnInput {
  const { draft, models, selectedModelId, authorizationMode } = state.snapshot;
  const quote = state.selection?.read();
  return { id: createChatId("turn"), prompt: draft, model: resolveAiChatSelectedModel(models, selectedModelId), authorizationMode,
    ...(quote ? { selectionQuote: quote.excerpt } : {}) };
}

/** @param input - Draft and visible quote at acceptance. @param options - Current bound document. @returns Captured SDK handle. */
export function captureDraftTarget(input: ChatTurnInput, options: AiChatWorkspaceOptions): string {
  return input.selectionQuote === undefined && options.document.selectionReference?.read()
    ? options.document.captureRequest({ selection: "on-demand" }).id : options.document.captureRequest().id;
}

/** @param state - Retained conversation. @returns Public queue rows without SDK handles or execution policy. */
export function queueRows(state: ChatState): readonly AiChatQueuedRequest[] {
  return Array.from(state.queue.values(), ({ id, prompt, selectionQuote }) => ({ id, prompt, selectionQuote }));
}

/** @param state - Retained conversation. @param options - Document binding. @returns Whether the draft became a queued request. */
export function enqueueDraft(state: ChatState, options: AiChatWorkspaceOptions): boolean {
  if (state.destroyed || state.resetting || (!state.active && !state.queue.size) || !state.snapshot.draft.trim()) return false;
  const input = readDraftTurn(state);
  let requestId: string;
  try { requestId = captureDraftTarget(input, options); }
  catch { return false; }
  state.queue.set(input.id, { ...input, requestId });
  publish(state, { queued: queueRows(state), draft: "" });
  return true;
}

/** @param state - Retained conversation. @param options - Document binding. @param id - Accepted request.
 * @returns Its text for draft recovery if withdrawal won the race with dispatch.
 */
export function withdrawQueued(state: ChatState, options: AiChatWorkspaceOptions, id: string): string | undefined {
  const item = state.queue.get(id);
  if (!item) return undefined;
  state.queue.delete(id);
  releaseUnsent(options, item.requestId);
  publish(state, { queued: queueRows(state) });
  return item.prompt;
}

/** Release all targets before replacing a conversation or destroying its binding.
 * @param state - Retained conversation. @param options - Original document binding.
 */
export function clearQueued(state: ChatState, options: AiChatWorkspaceOptions): void {
  const items = [...state.queue.values()];
  state.queue.clear();
  for (const item of items) releaseUnsent(options, item.requestId);
}

/** @param options - Original document binding. @param requestId - Target that must never be dispatched. */
function releaseUnsent(options: AiChatWorkspaceOptions, requestId: string): void {
  try { options.document.releaseRequest(requestId); }
  catch { /* A closed binding may reject release. Withdrawal still returns the prompt and teardown owns residual handles. */ }
}
