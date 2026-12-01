import type { AiChatConversationLibrary, AiChatConversationRecord } from "./types";

/**
 * Keeps conversations in memory: for tests, and hosts that keep nothing between page loads.
 * @returns Conversation library.
 */
export function createAiChatMemoryConversationLibrary(): AiChatConversationLibrary {
  const records = new Map<string, AiChatConversationRecord>();
  return {
    async list(documentKey) {
      return [...records.values()].filter(record => record.documentKey === documentKey)
        .map(({ conversation: _conversation, sessionId: _sessionId, ...summary }) => summary);
    },
    async get(id) { return records.get(id) ?? null; },
    async put(record) { records.set(record.id, record); },
    async remove(id) { records.delete(id); }
  };
}

/**
 * Derives a conversation title from its first request.
 * @param prompt - First request.
 * @returns The request's first line, shortened.
 */
export function aiChatConversationTitle(prompt: string): string {
  const line = prompt.trim().split("\n")[0]?.trim() ?? "";
  return line.length > 24 ? `${line.slice(0, 24)}…` : line;
}
