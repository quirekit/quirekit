import { createQuireAiStoredSessions } from "@quirekit/ai-orchestrator-pi";
import { openQuireAiConversationDatabase } from "./database";
import { createQuireAiIndexedDbConversationLibrary } from "./library";
import { createQuireAiIndexedDbSessionFiles } from "./session-files";

/** Bind the displayed conversation and the native session to the same local store.
 * @param documentKey - Stable, host-scoped identity. An unnamed file stays in memory.
 * @returns Chat options and matching responder sessions, if storage is available.
 */
export function createQuireAiHistory(documentKey: string | undefined) {
  if (!documentKey || typeof indexedDB === "undefined") return;
  const database = openQuireAiConversationDatabase();
  return {
    workspace: { documentKey, conversations: createQuireAiIndexedDbConversationLibrary(database) },
    sessions: createQuireAiStoredSessions(createQuireAiIndexedDbSessionFiles(database))
  };
}
