import { useEffect, useRef, useState } from "react";
import { prepareChatTask, restoreChatDraft, runChatMessageAction, type AiChatAttachment, type AiChatReference,
  type createChatDraftFiles } from "@quirekit/ai-chat/session";
import type { ChatToolScope } from "./types";

/**
 * @param scope - Current document and conversation.
 * @param files - Draft-file owner, replaced on document and conversation switches.
 * @param compact - Explicit request to summarize the conversation.
 * @returns The native composer and its history recovery callbacks.
 */
export function useChatDraft({controller, state, locale}: ChatToolScope, files: ReturnType<typeof createChatDraftFiles>, compact: () => void) {
  const composer = useRef<{focus(options?: FocusOptions): void}>(null);
  const modelMenu = useRef<{open(): void}>(null);
  const [selection, select] = useState<{owner: typeof files; tokens:ReturnType<typeof restoreChatDraft>}>();
  const tokens = selection?.owner === files && state.draft ? selection.tokens : [];
  useEffect(() => {
    if (!state.draft || (selection && selection.owner !== files)) select(undefined);
  }, [files, state.draft, selection]);
  const update = (items: ReturnType<typeof restoreChatDraft>) => select({owner:files, tokens:items});
  const focus = () => composer.current?.focus({preventScroll:true});

  /** @param text - Suggestion or original request. @param attached - Saved files. @param references - Explicit mentions. */
  function addToDraft(text: string, attached?: readonly AiChatAttachment[], references?: readonly AiChatReference[]): void {
    if (attached && !files.restore(attached)) return;
    update(restoreChatDraft(controller, text, tokens, references));
    focus();
  }

  /** @param action - Visible action under an answer. @param step - One selected task, if any. */
  function onAction(action: Parameters<typeof runChatMessageAction>[2], step?: string): void {
    runChatMessageAction(controller, locale, action, {addToDraft, compact, openModelMenu:() => modelMenu.current?.open()}, step);
  }
  /** @param task - Template, suggestion or skill on the welcome screen. */
  function place(task: Parameters<typeof prepareChatTask>[1]): void {
    update(prepareChatTask(controller, task, tokens));
    focus();
  }

  return { tokens, update, composer, modelMenu, focus, addToDraft, onAction, place };
}
