import { editorActivityLabels } from "@quirekit/editor-ui/activity";

/** Activity controls with Markdown source anchor feedback. */
export const activityLabels = {
  "zh-CN": { ...editorActivityLabels["zh-CN"], location: { approximate: "原位置已变化，已定位到相同的内容。", deleted: "原内容已被删除。", unavailable: "无法确定原位置。" } },
  en: { ...editorActivityLabels.en, location: { approximate: "The place moved; showing the same content.", deleted: "The original content was deleted.", unavailable: "The original place cannot be determined." } },
} as const;
