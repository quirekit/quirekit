import type { AiChatWorkspaceOptions } from "../types";
import { hydrateFiles, storedMessages } from "../attachments/library";
import { createChatId, publish, restoredConversation } from "../session/state";
import { branchFromAnswer } from "../session/extras";
import { followReviews } from "../session/reviews";
import type { ChatModelPreferences } from "../session/models";
import type { ChatState } from "../session/types";
import { aiChatConversationTitle } from "./memory";
import type { AiChatConversationLibrary, AiChatConversationRecord, AiChatConversationSummary } from "./types";

/** Conversation storage of one controller. */
export interface ChatConversations {
  /** @param record - Already opened native checkpoint branch, or the start of a new conversation. */
  display(record: AiChatConversationRecord | null): void;
  /** Save the latest in-flight request and its progress without updating the sidebar. */
  checkpoint(): void;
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
  let writes = Promise.resolve();
  let scheduled = false;
  /** A single writer keeps slow progress writes from replacing a settled reply.
   * @param touch - Update list order on a real turn.
   * @param progress - Avoid reloading all conversation records while streaming.
   * @returns Settlement after preceding writes.
   */
  function save(touch = true, progress = false): Promise<void> {
    const snapshot = state.snapshot;
    const pending = writes.then(() => write(snapshot, touch, progress));
    writes = pending.catch(() => undefined);
    return pending;
  }

  /** Coalesce progress changes in one dispatch. A finished turn always gets a final write. */
  function checkpoint(): void {
    if (scheduled || state.destroyed || !state.active) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      if (!state.destroyed && state.active) void save(true, true).catch(() => publish(state, { errorCode: "session-failed" }));
    });
  }

  /** Publishes the document's conversations, pinned first, then most recently changed. */
  async function refresh(): Promise<readonly AiChatConversationSummary[]> {
    const list = [...await library!.list(documentKey!)].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
    publish(state, { conversations: list });
    return list;
  }

  /** @param record - Conversation to show, or null for a new one. */
  async function load(record: AiChatConversationRecord | null): Promise<void> {
    if (record && record.documentKey !== documentKey) throw new Error("Conversation belongs to another document.");
    if (options.responder.open) await options.responder.open(record?.sessionId);
    else await options.responder.reset();
    display(record);
  }

  /** @param record - Chat whose native session is already active. */
  function display(record: AiChatConversationRecord | null): void {
    createdAt = record?.createdAt ?? Date.now();
    pinned = record?.pinned ?? false;
    title = record?.title;
    branchOf = record?.branchOf;
    state.selection?.reset();
    if (record) models?.apply(record.modelId, record.thinkingLevel);
    publish(state, { checkpoints: [] });
    publish(state, record
      ? { ...restoredConversation({ ...record.conversation, messages: hydrateFiles(record.conversation.messages, options) }), outcome: undefined, draftAttachments: [], conversationTitle: record.title, sessionId: record.sessionId, context: record.context, errorCode: undefined }
      : { conversationId: createChatId("conversation"), outcome: undefined, draftAttachments: [], messages: [], reviews: [], documentEvents: [], operationMessageIds: {},
        conversationTitle: undefined, sessionId: undefined, context: undefined, errorCode: undefined });
    followReviews(state, options.document);
  }

  /**
   * Saves the displayed conversation, naming it after its first request.
   * @param snapshot - Immutable message state captured when the write was requested.
   * @param progress - Skip list refresh for in-flight messages.
   * @param touch - Whether this is a new change; saving on the way to another conversation keeps the last change time.
   */
  async function write(snapshot: ChatState["snapshot"], touch: boolean, progress: boolean): Promise<void> {
    if (snapshot.conversationId !== state.snapshot.conversationId) return;
    if (snapshot.messages.length === 0) return;
    const previous = touch ? null : await library!.get(snapshot.conversationId);
    const first = snapshot.messages.find(message => message.role === "user");
    title ??= aiChatConversationTitle(first?.content ?? "");
    await library!.put({
      id: snapshot.conversationId, documentKey: documentKey!, title, pinned, createdAt, updatedAt: previous?.updatedAt ?? Date.now(), sessionId: snapshot.sessionId, context: snapshot.context,
      modelId: snapshot.selectedModelId, thinkingLevel: snapshot.thinkingLevel, ...(branchOf ? { branchOf } : {}),
      conversation: { conversationId: snapshot.conversationId, messages: storedMessages(snapshot.messages), reviews: snapshot.reviews,
        documentEvents: snapshot.documentEvents, operationMessageIds: snapshot.operationMessageIds }
    });
    if (progress || state.destroyed || snapshot.conversationId !== state.snapshot.conversationId) return;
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
    await writes;
    const record = await library!.get(id);
    if (record && record.documentKey === documentKey) await library!.put({ ...record, ...patch });
    await refresh();
  }

  return {
    checkpoint,
    async start() {
      const list = await refresh();
      const latest = [...list].sort((a, b) => b.updatedAt - a.updatedAt)[0];
      if (latest !== undefined) await load(await library.get(latest.id));
    },
    save: () => save(),
    display(record) { display(record); void refresh().catch(() => undefined); },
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
      await writes;
      const record = await library.get(id);
      if (!record || record.documentKey !== documentKey) return;
      await library.remove(id);
      if (record?.sessionId !== undefined) await options.responder.remove?.(record.sessionId);
      const list = await refresh();
      if (displayed) await load(list[0] === undefined ? null : await library.get(list[0].id));
    }
  };
}
