import type { AiChatLocale, AiChatText, AiChatWorkspaceOptions } from "../../types";
import type { DocumentToolText, ToolView } from "./types";

/** Tool labels shared between the activity timeline and per-request accounting. */
export const documentTools: Readonly<Record<string, DocumentToolText>> = {
  ask_user: { zh: "确认需求", en: "Ask user", running: "Asking a question", icon: "messageSquare", activity: "other" },
  update_plan: { zh: "更新计划", en: "Update plan", running: "Updating the plan", icon: "listTree", activity: "other" },
  attachment_list: { zh: "查看参考文件", en: "List references", running: "Listing references", icon: "fileText", activity: "attachment" },
  attachment_search: { zh: "搜索附件", en: "Search attachments", running: "Searching attachments", icon: "fileText", activity: "attachment" },
  attachment_analyze: { zh: "计算附件数据", en: "Calculate range", running: "Calculating attachment data", icon: "fileText", activity: "attachment" },
  attachment_read: { zh: "读取附件", en: "Read reference", running: "Reading an attachment", icon: "fileText", activity: "attachment" },
  attachment_look: { zh: "查看附件页面", en: "View attachment pages", running: "Viewing attachment pages", icon: "fileText", activity: "attachment" },
  document_read: { zh: "读取文档", en: "Read document", running: "Reading the document", icon: "fileText", activity: "read" },
  document_edit: { zh: "修改文档", en: "Edit document", running: "Editing the document", icon: "edit", activity: "edit" },
  document_transform: { zh: "逐段处理文档", en: "Process document block by block", running: "Processing the document block by block", icon: "textQuote", activity: "edit" },
  document_help: { zh: "查看编辑参数", en: "Look up edit parameters", running: "Looking up edit parameters", icon: "bookOpen", activity: "guide" },
  skill_read: { zh: "读取技能", en: "Read skill", running: "Reading a skill", icon: "bookOpen", activity: "guide" },
  page_look: { zh: "查看页面", en: "View page", running: "Viewing the page", icon: "fileText", activity: "page" },
  slide_look: { zh: "查看幻灯片", en: "View slide", running: "Viewing the slide", icon: "fileText", activity: "page" },
  delegate: { zh: "分组同时处理", en: "Work on parts in parallel", running: "Working on parts in parallel", icon: "users", activity: "other" }
};

/** @param value - Host wording. @param locale - Product language. @returns The wording in this language. */
function wording(value: AiChatText, locale: AiChatLocale): string {
  return typeof value === "string" ? value : value[locale];
}

/**
 * Names a tool from the host's description, then the built-in ones. Unknown names are internal and stay hidden.
 * @param name - Model-visible tool name.
 * @param tools - The host's own tools.
 * @param locale - Product language.
 * @returns How it reads, or undefined for an unknown tool.
 */
export function describeTool(name: string | undefined, tools: AiChatWorkspaceOptions["tools"], locale: AiChatLocale): ToolView | undefined {
  if (name === undefined) return undefined;
  const zh = locale === "zh-CN";
  const own = tools && Object.hasOwn(tools, name) ? tools[name] : undefined;
  if (own) {
    const title = wording(own.label, locale);
    return { title, current: own.running === undefined ? zh ? `正在${title}` : title : wording(own.running, locale), icon: own.icon, activity: "other", own: true };
  }
  const known = Object.hasOwn(documentTools, name) ? documentTools[name] : undefined;
  return known && { title: zh ? known.zh : known.en, current: zh ? `正在${known.zh}` : known.running, icon: known.icon, activity: known.activity, own: false };
}
