import type { AiChatStartPage } from "../../start/types";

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
