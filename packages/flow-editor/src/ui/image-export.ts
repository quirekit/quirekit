import type { FlowchartSnapshot } from "@quirekit/flowchart";
import { flowchartImageSize } from "@quirekit/flowchart-x6";
import { normalizeHexColor } from "@quirekit/ui";
import { flowEditorText } from "../locale/resolve";

/**
 * @param locale - Display language.
 * @param selected - Whether the frozen opening selection can be exported.
 * @returns Identical format, area and background choices for each native dialog.
 */
export function flowImageControls(locale: string, selected: boolean) {
  const t = flowEditorText.bind(null, locale);
  return {
    formats: [{ value: "png", label: "PNG" }, { value: "svg", label: "SVG" }],
    areas: [{ value: "all", label: t("整张图") }, { value: "selection", label: t("当前选区"), disabled: !selected }],
    backgrounds: [{ value: "transparent", label: t("透明") }, { value: "solid", label: t("指定颜色") }]
  };
}

/**
 * @param mode - Background mode.
 * @param color - Committed picker value, independent of the transient preview.
 * @returns Optional opaque background for preview and download.
 */
export function flowImageBackground(mode: string, color: string): string | undefined {
  return mode === "solid" ? normalizeHexColor(color) ?? "#FFFFFF" : undefined;
}

/**
 * @param snapshot - Isolated vector projection if ready.
 * @param format - Chosen output format.
 * @param scale - Raw scale field while editing.
 * @param locale - Display language.
 * @returns Dimensions and eligibility using the same raster bounds as the encoder.
 */
export function flowImageOutput(snapshot: FlowchartSnapshot | undefined, format: string, scale: string, locale: string) {
  const t = flowEditorText.bind(null, locale);
  const vector = format === "svg", ratio = Number(scale);
  const valid = vector || (ratio > 0 && ratio <= 8);
  const raster = snapshot && !vector && valid ? flowchartImageSize(snapshot.width, snapshot.height, ratio) : undefined;
  const size = vector && snapshot ? `${Math.ceil(snapshot.width)} × ${Math.ceil(snapshot.height)}`
    : raster ? `${raster.width} × ${raster.height}` : "—";
  const description = raster?.limited
    ? t("图片较大，已调整为 {scale} 倍，以保持图片可正常导出。", { scale: raster.scale.toFixed(2) })
    : t(vector ? "矢量图片，可放大而不失真。" : "倍率越高，图片越清晰，文件也更大。");
  return { valid, size: `${size} px`, limited: !!raster?.limited, description };
}
