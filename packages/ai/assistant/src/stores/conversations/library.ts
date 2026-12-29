import type { AiChatConversationLibrary, AiChatConversationRecord, AiChatConversationSummary } from "@quirekit/ai-chat/session";
import { conversationStore, type QuireAiConversationDatabase } from "./database";

/**
 * Keeps displayed conversations in the browser, one record per conversation.
 * @param database - Conversation database.
 * @returns Conversation library.
 */
export function createQuireAiIndexedDbConversationLibrary(database: QuireAiConversationDatabase): AiChatConversationLibrary {
  return {
    async list(documentKey) {
      const records = await database.run<AiChatConversationRecord[]>(conversationStore, "readonly", store => store.index("documentKey").getAll(documentKey));
      return records.map(({ conversation: _conversation, sessionId: _sessionId, context: _context, ...summary }): AiChatConversationSummary => summary);
    },
    async get(id) {
      return (await database.run<AiChatConversationRecord | undefined>(conversationStore, "readonly", store => store.get(id))) ?? null;
    },
    async put(record) {
      // Records are plain data; cloning drops anything a structured clone would refuse, such as frozen proxies.
      const copy: AiChatConversationRecord = JSON.parse(JSON.stringify(record));
      // IndexedDB preserves File bytes. The JSON cleanup above deliberately drops all other capabilities.
      copy.conversation.messages.forEach((message, index) => message.attachments?.forEach((file, position) => {
        const item = record.conversation.messages[index]?.attachments?.[position];
        if (file.retained && item?.original) Object.assign(file, { original: item.original });
        else Reflect.deleteProperty(file, "original");
      }));
      await database.run(conversationStore, "readwrite", store => store.put(copy));
    },
    async remove(id) {
      await database.run(conversationStore, "readwrite", store => store.delete(id));
    }
  };
}
