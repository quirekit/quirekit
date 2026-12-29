import type { QuireKitChatInputToken } from "@quirekit/ui";
import type { AiChatController, AiChatSnapshot, AiChatSubmitInput, AiChatWorkspaceOptions } from "../types";
import { chosenReferences } from "./mentions";
import { expandSlashCommands } from "./slash";

/**
 * @param options - Host command providers.
 * @param snapshot - Current draft and its own attachments.
 * @param tokens - Explicitly chosen mentions and commands.
 * @returns The model input derived from that draft. Free text cannot introduce a command.
 */
export function chatSubmission(options: AiChatWorkspaceOptions, snapshot: AiChatSnapshot, tokens: readonly QuireKitChatInputToken[]): AiChatSubmitInput {
  const { draft, draftAttachments } = snapshot;
  const modelPrompt = expandSlashCommands(draft, tokens, options.slashCommands?.() ?? []);
  const references = chosenReferences(draft, tokens);
  return {
    ...(references.length ? { references } : {}),
    ...(modelPrompt !== undefined ? { modelPrompt } : {}),
    ...(draftAttachments?.length ? { attachments: draftAttachments } : {}),
  };
}

/**
 * @param controller - Owner of the currently visible conversation.
 * @param snapshot - State at the time of the gesture.
 * @param tokens - References and slash commands in that draft.
 * @param consume - Clear transferred files only after the controller accepts the draft.
 * @param interrupt - Whether to try giving a plain-text draft to the active turn first.
 * @returns How the request was handled. Never enqueue files or text against a different draft.
 */
export async function queueChatDraft(controller: AiChatController, snapshot: AiChatSnapshot, tokens: readonly QuireKitChatInputToken[], consume: () => void, interrupt = false) {
  /** @returns Whether the controller still owns the draft displayed at the time of the gesture. */
  function currentDraft(): boolean {
    const current = controller.getSnapshot();
    return current.conversationId === snapshot.conversationId && current.draft === snapshot.draft &&
      current.draftAttachments === snapshot.draftAttachments;
  }
  if (!currentDraft()) return "stale";
  const request = chatSubmission(controller.options, snapshot, tokens);
  if (interrupt && !request.attachments && !request.references && request.modelPrompt === undefined) {
    if (await controller.steer()) return "steered";
    // A declined steer can arrive after a new prompt or a conversation switch.
    if (!currentDraft()) return "stale";
  }
  if (!controller.enqueue(request)) return "failed";
  consume();
  return "queued";
}
