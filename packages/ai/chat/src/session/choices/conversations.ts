import type { AiChatLayout } from "../../mount/types";
import type { AiChatLocale, AiChatSnapshot } from "../../types";

const labels = {
  "zh-CN": {
    fresh: "新对话", phone: "新对话", switch: "切换对话", nav: "对话", search: "搜索对话", list: "对话列表",
    empty: "发送第一条消息后，对话会保存在这里", none: "没有匹配的对话",
    heading: { pinned: "置顶", today: "今天", earlier: "更早" },
    name: "对话名称", confirm: "确认删除", warning: "删除后无法恢复", cancel: "取消", remove: "删除",
    actions: "对话操作", rename: "重命名", pin: "置顶", unpin: "取消置顶", hide: "收起操作", more: "更多操作"
  },
  en: {
    fresh: "New conversation", phone: "New chat", switch: "Switch conversation", nav: "Conversations", search: "Search conversations", list: "Conversations",
    empty: "Conversations are kept here once you send a message", none: "No matching conversations",
    heading: { pinned: "Pinned", today: "Today", earlier: "Earlier" },
    name: "Conversation name", confirm: "Confirm deletion", warning: "This cannot be undone", cancel: "Cancel", remove: "Delete",
    actions: "Conversation actions", rename: "Rename", pin: "Pin", unpin: "Unpin", hide: "Hide actions", more: "More actions"
  }
} as const;

/** @param locale - Product language. @returns Localized labels for one conversation directory. */
export function conversationLabels(locale: AiChatLocale) {
  return labels[locale];
}

/**
 * A phone always uses the switcher. The host's desktop choice survives rotation.
 * @param layout - Layout requested by the document host.
 * @param phone - Whether the phone chat surface is active.
 * @param state - Conversation library and active title from this document.
 * @param locale - Product language.
 * @returns Effective layout and header for the available conversation library.
 */
export function conversationPresentation(layout: AiChatLayout, phone: boolean,
  state: Pick<AiChatSnapshot,"conversations" | "conversationTitle">, locale: AiChatLocale) {
  const effective = phone ? "side" : layout;
  const text = conversationLabels(locale);
  const title = state.conversationTitle || (phone ? text.phone : text.fresh);
  return { layout: effective, listed: effective !== "side" && state.conversations !== undefined, title, switchLabel: text.switch + ": " + title };
}
