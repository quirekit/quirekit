import type { AiChatWorkspaceOptions } from "../types";
import { createChatId, publish, restoredConversation } from "../session/state";
import { branchFromAnswer } from "../session/extras";
import type { ChatModelPreferences } from "../session/models";
import type { ChatState } from "../session/types";
import { aiChatConversationTitle } from "./memory";
import type { AiChatConversationLibrary, AiChatConversationRecord, AiChatConversationSummary } from "./types";

/** Conversation storage of one controller. */
export interface ChatConversations {
  /** Shows the document's conversations and opens the latest one. */
  start(): Promise<void>;
  /** Saves the displayed conversation after a turn, as its latest change. */
  save(): Promise<void>;
  /** @param id - Conversation to open, or undefined for a new one. */
  open(id: string | undefined): Promise<void>;
  /** @param id - Conversation. @param title - New title. */
  rename(id: string, title: string): Promise<void>;
  /** @param id - Conversation. @param pinned - Whether it stays on top. */
  pin(id: string, pinned: boolean): Promise<void>;
  /** @param id - Conversation to delete with its native transcript. */
  remove(id: string): Promise<void>;
  /** @param messageId - Answer a new conversation continues from; the current one stays as it is. */
  branch(messageId: string): Promise<void>;
}

/**
 * Binds a controller to stored conversations. Displayed messages are restored from the record; the model's memory
 * comes back through the responder's own stored session, never from the displayed messages.
 * @param state - Controller internals.
 * @param options - Workspace options with a library and a document key.
 * @param settle - Stops the running turn and empties the queue, resolving once the turn has settled.
 * @param models - Model choices; a stored conversation brings back the model it used.
 * @returns Conversation storage, or undefined when the host stores none.
 */
export function bindChatConversations(state: ChatState, options: AiChatWorkspaceOptions, settle: () => Promise<void>,
  models?: ChatModelPreferences): ChatConversations | undefined {
  const library: AiChatConversationLibrary | undefined = options.conversations;
  const documentKey = options.documentKey;
  if (library === undefined || documentKey === undefined) return undefined;
  let createdAt = Date.now();
  let pinned = false;
  let title: string | undefined;
  let branchOf: string | undefined;

  /** Publishes the document's conversations, pinned first, then most recently changed. */
  async function refresh(): Promise<readonly AiChatConversationSummary[]> {
    const list = [...await library!.list(documentKey!)].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
    publish(state, { conversations: list });
    return list;
  }

  /** @param record - Conversation to show, or null for a new one. */
  async function load(record: AiChatConversationRecord | null): Promise<void> {
    if (options.responder.open) await options.responder.open(record?.sessionId);
    else await options.responder.reset();
    createdAt = record?.createdAt ?? Date.now();
    pinned = record?.pinned ?? false;
    title = record?.title;
    branchOf = record?.branchOf;
    state.selection?.reset();
    if (record) models?.apply(record.modelId, record.thinkingLevel);
    publish(state, record
      ? { ...restoredConversation(record.conversation), conversationTitle: record.title, sessionId: record.sessionId, context: record.context, errorCode: undefined }
      : { conversationId: createChatId("conversation"), messages: [], reviews: [], documentEvents: [], operationMessageIds: {},
        conversationTitle: undefined, sessionId: undefined, context: undefined, errorCode: undefined });
  }

  /**
   * Saves the displayed conversation, naming it after its first request.
   * @param touch - Whether this is a new change; saving on the way to another conversation keeps the last change time.
   */
  async function save(touch = true): Promise<void> {
    const snapshot = state.snapshot;
    if (snapshot.messages.length === 0) return;
    const previous = touch ? null : await library!.get(snapshot.conversationId);
    const first = snapshot.messages.find(message => message.role === "user");
    title ??= aiChatConversationTitle(first?.content ?? "");
    await library!.put({
      id: snapshot.conversationId, documentKey: documentKey!, title, pinned, createdAt, updatedAt: previous?.updatedAt ?? Date.now(), sessionId: snapshot.sessionId, context: snapshot.context,
      modelId: snapshot.selectedModelId, thinkingLevel: snapshot.thinkingLevel, ...(branchOf ? { branchOf } : {}),
      conversation: { conversationId: snapshot.conversationId, messages: snapshot.messages, reviews: snapshot.reviews,
        documentEvents: snapshot.documentEvents, operationMessageIds: snapshot.operationMessageIds }
    });
    publish(state, { conversationTitle: title });
    await refresh();
  }

  /** @param id - Stored conversation. @param patch - Title or pin to keep. */
  async function update(id: string, patch: Pick<Partial<AiChatConversationRecord>, "title" | "pinned">): Promise<void> {
    if (id === state.snapshot.conversationId) {
      title = patch.title ?? title;
      pinned = patch.pinned ?? pinned;
      if (patch.title !== undefined) publish(state, { conversationTitle: patch.title });
    }
    const record = await library!.get(id);
    if (record !== null) await library!.put({ ...record, ...patch });
    await refresh();
  }

  return {
    async start() {
      const list = await refresh();
      const latest = [...list].sort((a, b) => b.updatedAt - a.updatedAt)[0];
      if (latest !== undefined) await load(await library.get(latest.id));
    },
    save: () => save(),
    async open(id) {
      await settle();
      await save(false);
      await load(id === undefined ? null : await library.get(id));
      await refresh();
    },
    async branch(messageId) {
      await save(false);
      const copy = await branchFromAnswer(state, options, messageId);
      if (copy === undefined) return;
      const now = Date.now();
      const id = createChatId("conversation");
      const record: AiChatConversationRecord = {
        id, documentKey: documentKey!, title: title ?? aiChatConversationTitle(copy.messages.find(item => item.role === "user")?.content ?? ""),
        branchOf: state.snapshot.conversationId, pinned: false, createdAt: now, updatedAt: now, sessionId: copy.sessionId,
        modelId: state.snapshot.selectedModelId, thinkingLevel: state.snapshot.thinkingLevel,
        conversation: { conversationId: id, messages: copy.messages, reviews: copy.reviews, documentEvents: copy.documentEvents, operationMessageIds: copy.operationMessageIds }
      };
      await library.put(record);
      await load(record);
      await refresh();
    },
    rename: (id, value) => update(id, { title: value.trim() }),
    pin: (id, value) => update(id, { pinned: value }),
    async remove(id) {
      const displayed = id === state.snapshot.conversationId;
      if (displayed) await settle();
      const record = await library.get(id);
      await library.remove(id);
      if (record?.sessionId !== undefined) await options.responder.remove?.(record.sessionId);
      const list = await refresh();
      if (displayed) await load(list[0] === undefined ? null : await library.get(list[0].id));
    }
  };
}
