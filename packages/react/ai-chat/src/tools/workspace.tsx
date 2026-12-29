import { lazy, Suspense, useEffect, useMemo, useReducer, useState } from "react";
import { compactChat, createChatDraftFiles, openChatFile, type AiChatAttachment } from "@quirekit/ai-chat/session";
import { useChatDraft } from "./draft";
import type { ChatDialog, ChatToolScope } from "./types";

const Tools = lazy(() => import("./panel"));

/**
 * @param scope - Current conversation, document and language.
 * @returns The only draft file controller plus actions common to the composer, header and transcript.
 */
export function useChatTools(scope: ChatToolScope) {
  const { controller, state, locale } = scope;
  const [active, show] = useState<{ owner: ReturnType<typeof createChatDraftFiles>; dialog: ChatDialog }>();
  const [notice, report] = useState<string>();
  const [, refresh] = useReducer(n => n + 1, 0);
  const files = useMemo(() => createChatDraftFiles(controller, refresh), [controller, state.conversationId]);
  const draft = useChatDraft(scope, files, compact);
  const open = (dialog?: ChatDialog) => show(dialog ? {owner:files,dialog} : undefined);
  useEffect(() => files.cancel, [files]);
  useEffect(() => {
    show(previous => previous?.owner === files ? previous : undefined);
    report(undefined);
  }, [files]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => report(undefined), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  /** @param id - Local file. @param page - Source section. @param line - Cited line. @param picture - Show the original page image. */
  function preview(id: string, page?: number, line?: number, picture?: boolean): void {
    const cursor = openChatFile(state, id, page, line, picture);
    if (cursor) open(cursor);
  }
  /** @param file - Existing file whose original need not be read again. */
  function attach(file: AiChatAttachment): void {
    open(undefined);
    if (files.restore([file])) draft.focus();
  }
  /** @param note - Optional instructions about what to preserve. @param draft - Slash command to clear on success. */
  async function compact(note?: string, draft?: string) {
    report(undefined);
    report(await compactChat(controller,locale,note,draft));
  }

  const dialog = active?.owner === files && <Suspense fallback={null}>
    <Tools {...scope} dialog={active.dialog} close={() => show(current => active === current ? undefined : current)}
      move={open} compact={compact} attach={attach} preview={preview}/>
  </Suspense>;
  return { open, dialog, notice, compact, files, preview, ...draft };
}
