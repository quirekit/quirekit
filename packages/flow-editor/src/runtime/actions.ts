import type { EditorGraphPreview } from "@quirekit/editor-ui/controls";
import { prepareFlowchartSave, type FlowchartEmbed } from "@quirekit/flowchart";
import { flowEditorText } from "../locale/resolve";
import type { FlowchartPreviewUpload } from "../types";
import { storeFlowchartPreview } from "./upload";

/**
 * @param locale - Dialog-local language.
 * @param upload - Optional storage for the PNG preview.
 * @returns Localized revision checks and the flowchart's source and preview binding.
 */
export function flowDialogActions(locale: string, upload?: FlowchartPreviewUpload) {
  /** @param source - Product message. @returns Localized text. */
  const t = (source: string) => flowEditorText(locale,source);
  return {
    text: {title:t("编辑流程图"),save:t("保存图形"),cancel:t("取消"),saving:t("正在保存…"),
      composing:t("请完成文字输入后再保存"),conflict:t("文档内容已更新。当前草稿仍保留，导出后可重新打开编辑。"),
      readonly:t("文档已变为只读，当前草稿未提交。"),missing:t("原图形或文档已被移除，当前草稿未提交。")},
    /** @param original - Host revision. @param raster - Matching source and preview. @param signal - Task lifetime.
     * @returns Next revision, validated before host submission. */
    prepare(original: FlowchartEmbed, raster: EditorGraphPreview, signal: AbortSignal) {
      return storeFlowchartPreview(prepareFlowchartSave(original,raster),upload,signal);
    }
  };
}
