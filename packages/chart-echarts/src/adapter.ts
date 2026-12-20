import { assertChartSpec, type ChartPreview, type ChartPreviewOutline, type ChartSpec, type ChartSnapshot, type ChartSnapshotAdapter, type ChartSnapshotRequest } from "@quirekit/chart";
import { compileChartOption } from "./compile";
import { compileChartPreviewOption } from "./preview/compile";

/** Load the browser modules before going offline without allocating any chart instances. */
export async function preloadEChartsSnapshots(): Promise<void> {
  await import("./runtime");
}

/** @param canvas - Snapshot after the chart rendered. @param outline - Outer border as authored.
 * @param density - Backing pixels per layout pixel. */
function paintFrameOutline(canvas: HTMLCanvasElement, outline: ChartPreviewOutline, density: number): void {
  const context = canvas.getContext("2d");
  const width = Math.min(outline.width === 0 ? 1 : outline.width * density, canvas.width, canvas.height);
  if (!context || !Number.isFinite(width) || width <= 0) return;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.strokeStyle = outline.color;
  context.lineWidth = width;
  context.strokeRect(width / 2, width / 2, canvas.width - width, canvas.height - width);
  context.restore();
}

/**
 * Creates a browser-local static snapshot adapter. No live ECharts instance escapes.
 * @param ownerDocument - Canvas/font owner; never inferred from an unrelated window.
 * @returns Replaceable PNG snapshot adapter.
 */
export function createEChartsSnapshotAdapter(ownerDocument: Document): ChartSnapshotAdapter {
  const version = "echarts-6.1.0/simple-1/2";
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
      const echarts = await import("./runtime");
      await ownerDocument.fonts?.load(`13px ${request.fontFamily}`);
      request.signal.throwIfAborted();
      echarts.use([echarts.BarChart, echarts.LineChart, echarts.PieChart, echarts.GridComponent,
        echarts.LegendComponent, echarts.TitleComponent, echarts.CanvasRenderer]);
      if ("plot" in input) {
        echarts.use([echarts.ScatterChart, echarts.RadarChart, echarts.CandlestickChart, echarts.HeatmapChart,
          echarts.BoxplotChart, echarts.CustomChart, echarts.SunburstChart, echarts.TreemapChart,
          echarts.RadarComponent, echarts.VisualMapComponent]);
      }
      const canvas = ownerDocument.createElement("canvas");
      const instance = echarts.init(canvas, undefined, {
        renderer: "canvas", ssr: true, width: request.width, height: request.height, devicePixelRatio: request.density
      });
      try {
        instance.setOption("plot" in input
          ? compileChartPreviewOption(input, request.fontFamily, request.density) : compileChartOption(input, request.fontFamily));
        const frame = "plot" in input ? input.frame : undefined;
        const bitmap = instance.renderToCanvas({ pixelRatio: request.density, backgroundColor: frame?.fill ?? "rgba(0,0,0,0)" });
        if (frame?.outline) paintFrameOutline(bitmap, frame.outline, request.density);
        const dataUrl = bitmap.toDataURL("image/png");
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
