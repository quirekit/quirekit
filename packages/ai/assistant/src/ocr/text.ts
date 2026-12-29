import type { OcrScope } from "@quirekit/ocr";

/** @param scope - Maximum scope of a single approval. @param locale - Active interface language.
 * @returns Provider chooser text, including the origin and page count shown before any transmission. */
export function quireAiOcrText(scope: OcrScope, locale: string) {
  const english = locale.startsWith("en");
  const pages = scope.page
    ? english ? `page ${scope.page}` : `第 ${scope.page} 页`
    : english ? `up to ${scope.pageCount} pages` : `整份文档中需要识别的页面（最多 ${scope.pageCount} 页）`;
  return {
    title: english ? "Text recognition" : "文字识别",
    model: english ? "Vision model" : "视觉模型",
    local: english ? "Local recognition keeps images on this device." : "本地识别在此设备上完成，不上传页面。",
    cancel: english ? "Cancel" : "取消",
    useLocal: english ? "Use local OCR" : "本地识别",
    useAi: english ? "Use AI" : "AI 识别",
    /** @param origin - Origin of the selected model. @returns Transmission and cost notice. */
    notice(origin: string) {
      return english ? `AI sends images of ${pages} to ${origin}. Charges may apply. Check the result against the original.`
        : `AI 会把${pages}的图像发送到 ${origin}，可能产生费用。请对照原文核实结果。`;
    }
  };
}
