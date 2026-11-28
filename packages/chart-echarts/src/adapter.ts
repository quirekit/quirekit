import { assertChartSpec, type ChartPreview, type ChartSpec, type ChartSnapshot, type ChartSnapshotAdapter, type ChartSnapshotRequest } from "@quirekit/chart";
import { compileChartOption } from "./compile";
import { compileChartPreviewOption } from "./preview/compile";

/**
 * Creates a browser-local static snapshot adapter. No live ECharts instance escapes.
 * @param ownerDocument - Canvas/font owner; never inferred from an unrelated window.
 * @returns Replaceable PNG snapshot adapter.
 */
export function createEChartsSnapshotAdapter(ownerDocument: Document): ChartSnapshotAdapter {
  const version = "echarts-6.1.0/simple-1/1";
  /**
   * Creates and releases one raster surface for a chart or an imported preview.
   * @param input - Validated chart or transient source projection.
   * @param request - Font, size and cancellation authority.
   * @returns Static chart image with the exact input signature.
   */
  async function render(input: ChartSpec | ChartPreview, request: ChartSnapshotRequest): Promise<ChartSnapshot> {
      request.signal.throwIfAborted();
      if (![request.width, request.height, request.density].every((number) => Number.isFinite(number) && number > 0)
        || request.width * request.height * request.density ** 2 > 16_000_000) {
        throw new RangeError("Chart snapshot dimensions exceed the raster budget.");
      }
      // Font readiness belongs to the host document. Cancellation is rechecked after
      // both lazy loading and font loading before allocating any renderer instance.
      const [echarts, charts, components, renderers] = await Promise.all([
        import("echarts/core"), import("echarts/charts"), import("echarts/components"), import("echarts/renderers")
      ]);
      await ownerDocument.fonts?.load(`13px ${request.fontFamily}`);
      request.signal.throwIfAborted();
      echarts.use([charts.BarChart, charts.LineChart, charts.PieChart, components.GridComponent,
        components.LegendComponent, components.TitleComponent, renderers.CanvasRenderer]);
      if ("plot" in input) {
        echarts.use([charts.ScatterChart, charts.RadarChart, charts.CandlestickChart, charts.HeatmapChart,
          charts.BoxplotChart, charts.CustomChart, charts.SunburstChart, charts.TreemapChart,
          components.RadarComponent, components.VisualMapComponent]);
      }
      const canvas = ownerDocument.createElement("canvas");
      const instance = echarts.init(canvas, undefined, {
        renderer: "canvas", ssr: true, width: request.width, height: request.height, devicePixelRatio: request.density
      });
      try {
        instance.setOption("plot" in input ? compileChartPreviewOption(input, request.fontFamily) : compileChartOption(input, request.fontFamily));
        const dataUrl = instance.getDataURL({ type: "png", pixelRatio: request.density, backgroundColor: "rgba(0,0,0,0)" });
        request.signal.throwIfAborted();
        const binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
        return {
          signature: JSON.stringify([version, input, request.width, request.height, request.density,
            request.fontFamily, request.fontRevision]),
          revision: input.revision, dataUrl, bytes: Uint8Array.from(binary, (char) => char.charCodeAt(0)),
          width: Math.round(request.width * request.density), height: Math.round(request.height * request.density)
        };
      } finally {
        instance.dispose();
      }
  }
  return {
    version,
    async render(value, request) { return render(assertChartSpec(value), request); },
    renderPreview: render
  };
}
