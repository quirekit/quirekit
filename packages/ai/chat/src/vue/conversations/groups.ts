import type { AiChatConversationSummary } from "../../conversations/types";

/** Conversations shown under one heading of the switcher. */
export interface ConversationGroup {
  /** Group identity. */
  readonly id: "pinned" | "today" | "earlier";
  /** Conversations in display order. */
  readonly items: readonly AiChatConversationSummary[];
}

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
