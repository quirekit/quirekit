import type { AiChatStartPage } from "./types";

/**
 * @param locale - Product language.
 * @returns General document tasks, for hosts that name none of their own.
 */
export function defaultStartPage(locale: "zh-CN" | "en"): AiChatStartPage {
  return locale === "zh-CN"
    ? { tasks: [
      { id: "summarize", label: "梳理文档要点", icon: "listBullet", prompt: "请阅读当前文档，梳理主要内容并提炼关键要点。" },
      { id: "refine", label: "润色文字表达", icon: "edit", prompt: "请润色当前文档的表达，保留原意，让文字更清晰、流畅。" },
      { id: "draft", label: "起草新的内容", icon: "fileText", prompt: "请帮我起草一段内容，主题是：" }
    ] }
    : { tasks: [
      { id: "summarize", label: "Find the key points", icon: "listBullet", prompt: "Read the current document and summarize its key points." },
      { id: "refine", label: "Refine the writing", icon: "edit", prompt: "Refine the wording of the current document for clarity and flow, preserving its meaning." },
      { id: "draft", label: "Draft something new", icon: "fileText", prompt: "Help me draft a passage about: " }
    ] };
}

/**
 * @param locale - Product language.
 * @returns Standalone greeting and the same editable drafts as the general start page.
 */
export function chatWelcome(locale: "zh-CN" | "en") {
  const zh = locale === "zh-CN";
  return {
    title: zh ? "想从哪里开始？" : "Where would you like to start?",
    intro: zh ? "选一条建议作为草稿，或直接提问。" : "Pick a prompt to edit, or ask a question.",
    label: zh ? "试试这些文档任务" : "Try a document task",
    tasks: defaultStartPage(locale).tasks
  };
}

/**
 * @param input - Optional host-specific tasks and templates.
 * @param locale - Workspace language.
 * @param selected - Last selected group in this layout.
 * @returns Visible tasks and templates with the current group reconciled by value.
 */
export function chatStartView(input: AiChatStartPage | undefined, locale: "zh-CN" | "en", selected?: string | null) {
  const page = input ?? defaultStartPage(locale);
  const zh = locale === "zh-CN";
  const templates = page.templates ?? [];
  const groups = [...new Set(templates.map(item => item.group ?? ""))];
  const group = selected != null && groups.includes(selected) ? selected : groups[0] ?? null;
  return {
    title: page.title ?? (zh ? "今天想写什么？" : "What would you like to write today?"),
    common: zh ? "常用任务" : "Common tasks", tasks: page.tasks,
    label: page.templatesTitle ?? (zh ? "模板" : "Templates"),
    grouping: zh ? "模板分组" : "Template groups",
    groups: groups.map(value => ({ value, label:value })), group,
    shown: templates.filter(template => groups.length < 2 || (template.group ?? "") === group)
      .map(item => ({ ...item, ratio: String(item.aspect ?? 16 / 9) }))
  };
}
