import type { ChartPreviewLayoutValue, ChartPreviewPlotLayout } from "@quirekit/chart";
import type { Element } from "@xmldom/xmldom";
import { child } from "../../opc/xml";
import { chartNamespace } from "../namespaces";

const measurements = [["x", "x"], ["y", "y"], ["w", "width"], ["h", "height"]] as const;
const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu;

/** @param area - Circular plot area. @returns Known manual coordinates in chart-relative units. */
export function readChartPlotLayout(area: Element): ChartPreviewPlotLayout | undefined {
  const layout = child(area, "layout");
  const manual = layout && child(layout, "manualLayout");
  if (manual?.namespaceURI !== chartNamespace) return;
  const target = child(manual, "layoutTarget")?.getAttribute("val");
  if (target && target !== "inner" && target !== "outer") return;
  const result: Partial<Record<keyof ChartPreviewPlotLayout, ChartPreviewLayoutValue>> = {};
  for (const [name, property] of measurements) {
    const node = child(manual, name);
    if (!node) continue;
    const mode = child(manual, name + "Mode")?.getAttribute("val") || "factor";
    const raw = node.getAttribute("val")?.trim() ?? "";
    const fraction = decimal.test(raw) ? Number(raw) : NaN;
    const size = property === "width" || property === "height";
    if ((mode !== "factor" && mode !== "edge") || !Number.isFinite(fraction) || fraction > 1
      || (size ? fraction <= 0 : fraction < (mode === "edge" ? 0 : -1))) return;
    result[property] = { mode, fraction };
  }
  return Object.keys(result).length ? result : undefined;
}
