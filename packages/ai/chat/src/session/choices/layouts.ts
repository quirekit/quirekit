import type { AiChatLayout } from "../../mount/types";

/** @param locale - Active workspace language. @returns Labels and icons of the three supported panel layouts. */
export function chatLayoutChoices(locale: "zh-CN" | "en") {
  const icons: Readonly<Record<AiChatLayout, string>> = { side: "panelRight", wide: "columns2", page: "maximize" };
  const names = locale === "zh-CN"
  ? { side: ["侧边栏", "边写边问"], wide: ["宽屏", "加宽面板，常驻对话列表"], page: ["整页", "对话占主区，文档在右侧预览"] } as const
  : { side: ["Side panel", "Ask while you write"], wide: ["Wide", "A wider panel with the conversation list"], page: ["Full page", "The conversation in front, the document previewed beside it"] } as const;
  return { icons, names };
}
