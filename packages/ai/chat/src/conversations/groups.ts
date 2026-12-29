import type { AiChatConversationSummary, ConversationGroup } from "./types";

/**
 * Groups the switcher's list: pinned first, then changed today, then earlier; each keeps the library's order.
 * @param conversations - Conversations, pinned first and most recent first.
 * @param query - Search text matched against titles, ignoring case.
 * @param now - Current time in milliseconds.
 * @returns Non-empty groups.
 */
export function groupConversations(conversations: readonly AiChatConversationSummary[], query: string, now = Date.now()): ConversationGroup[] {
  const needle = query.trim().toLocaleLowerCase();
  const matching = needle ? conversations.filter(item => item.title.toLocaleLowerCase().includes(needle)) : conversations;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const groups: ConversationGroup[] = [
    { id: "pinned", items: matching.filter(item => item.pinned) },
    { id: "today", items: matching.filter(item => !item.pinned && item.updatedAt >= today.getTime()) },
    { id: "earlier", items: matching.filter(item => !item.pinned && item.updatedAt < today.getTime()) }
  ];
  return groups.filter(group => group.items.length > 0);
}

/**
 * @param time - Milliseconds since the Unix epoch.
 * @param locale - Product language.
 * @param now - Current time in milliseconds.
 * @returns Clock time for today, otherwise the date.
 */
export function conversationTime(time: number, locale: "zh-CN" | "en", now = Date.now()): string {
  const date = new Date(time);
  const sameDay = new Date(now).toDateString() === date.toDateString();
  return sameDay
    ? date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false })
    : date.toLocaleDateString(locale, { month: "short", day: "numeric" });
}

/**
 * Resolve a submitted title against the active document's library.
 * @param items - Conversation summaries still present in this workspace.
 * @param id - The row that entered rename mode.
 * @param draft - Text submitted by Enter or blur.
 * @returns A changed title only if this row still belongs to this workspace.
 */
export function conversationRename(items: readonly AiChatConversationSummary[], id: string, draft: string): string | undefined {
  const title = draft.trim();
  const row = items.find(item => item.id === id);
  return row && title && row.title !== title ? title : undefined;
}

/**
 * Cancel the nested row action before dismissing the history popover.
 * @param event - Escape reported during the popover's document capture phase.
 */
export function reserveConversationEscape(event: KeyboardEvent): void {
  const target = event.target as Element | null;
  if (target?.closest?.(".qk-ai-conversations__rename, .qk-ai-conversations__actions, .qk-ai-conversations__confirm")) event.preventDefault();
}
