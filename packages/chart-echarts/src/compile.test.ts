import { describe, expect, it } from "vitest";
import { assertChartSpec, changeChartGrouping, createChartSpec, type ChartPreview } from "@quirekit/chart";
import { compileChartOption } from "./compile";
import { compileChartPreviewOption } from "./preview/compile";
import * as echarts from "echarts/core";
import { BarChart, BoxplotChart, LineChart, PieChart, ScatterChart } from "echarts/charts";
import { GridComponent, LegendComponent, TitleComponent } from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import { chartPlotInsets } from "./presentation";

describe("static simple-1 compiler", () => {
  it("keeps nulls as gaps and disables animation and legend mutation", () => {
    const spec = structuredClone(createChartSpec("line", "line"));
    (spec.data.rows[1]!.values as Record<string, unknown>)["value-1"] = null;
    const option = compileChartOption(spec, "Arial");
    expect(option.animation).toBe(false);
    expect(option.series).toMatchObject([{ data: [12, null, 15, 24], connectNulls: false, showSymbol: false }, {}]);
    expect(option.legend).toMatchObject({ selectedMode: false });
  });
  it("uses stable pie row colors and omits absent values", () => {
    const spec = structuredClone(createChartSpec("pie", "pie"));
    (spec.data.rows[1]!.values as Record<string, unknown>)["value-1"] = null;
    expect(compileChartOption(spec, "Arial").series).toMatchObject([{ data: [
      { name: "第一季度", value: 12, itemStyle: { color: spec.style.palette[0] } },
      { name: "第三季度", value: 15, itemStyle: { color: spec.style.palette[2] } },
      { name: "第四季度", value: 24, itemStyle: { color: spec.style.palette[3] } }
    ] }]);
  });
  it.each(["column", "bar", "line", "area", "pie", "doughnut"] as const)("renders %s title and raw labels through the actual ECharts SVG renderer", type => {
    echarts.use([BarChart, LineChart, PieChart, GridComponent, LegendComponent, TitleComponent, SVGRenderer]);
    const spec = assertChartSpec({ ...createChartSpec(type, type), presentation: {
      ...createChartSpec(type, type).presentation, title: "Quarterly result", legend: "none", dataLabels: true
    } });
    const renderer = echarts.init(null, undefined, { renderer: "svg", ssr: true, ...spec.extent });
    try {
      renderer.setOption(compileChartOption(spec, "Arial"));
      const svg = renderer.renderToSVGString();
      expect(svg).toContain("Quarterly result"); expect(svg).toContain(">12</text>");
      expect(svg).toContain(spec.style.palette[0]);
    } finally { renderer.dispose(); }
  });
  it("swaps bar axes, derives proportional values, preserves gaps and shows raw labels", () => {
    const source = JSON.parse(JSON.stringify(createChartSpec("bar", "normalized")));
    source.data.rows[0].values["value-1"] = 3; source.data.rows[0].values["value-2"] = 1;
    source.data.rows[1].values["value-1"] = null; source.data.rows[1].values["value-2"] = 0;
    source.presentation.dataLabels = true; source.presentation.gridlines = false;
    const spec = changeChartGrouping(assertChartSpec(source), "percentStacked");
    const option = compileChartOption(spec, "Arial");
    expect(option.xAxis).toMatchObject({ type: "value", min: 0, max: 100, splitLine: { show: false } });
    expect(option.yAxis).toMatchObject({ type: "category" });
    const series = option.series as Array<{ data: Array<number | null>; label: { formatter: (point: { dataIndex: number }) => string } }>;
    expect(series[0]!.data.slice(0, 2)).toEqual([75, null]); expect(series[1]!.data.slice(0, 2)).toEqual([25, 0]);
    expect(series[0]!.label.formatter({ dataIndex: 0 })).toBe("3"); expect(spec.data.rows[0]!.values["value-1"]).toBe(3);
    const area = assertChartSpec({ ...spec, type: "area", blankPolicy: "zero" });
    expect(compileChartOption(area, "Arial").series).toMatchObject([{ data: [75, 0, expect.any(Number), expect.any(Number)], areaStyle: { opacity: 1 } }, {}]);
  });
  it("keeps a positive compact plot and bounds the fixed ring inside its available local frame", () => {
    const spec = createChartSpec("doughnut", "compact");
    const compact = { ...spec, extent: { width: 120, height: 120 }, presentation: { ...spec.presentation, title: "Compact", legend: "top" as const } };
    const insets = chartPlotInsets(compact), option = compileChartOption(compact, "Arial");
    expect(insets.left + insets.right).toBeLessThanOrEqual(72); expect(insets.top + insets.bottom).toBeLessThanOrEqual(72);
    const radius = (option.series as Array<{ radius: number[] }>)[0]!.radius;
    expect(radius[1]).toBeGreaterThan(0); expect(radius[1]).toBeLessThanOrEqual(24); expect(radius[0]! / radius[1]!).toBeCloseTo(0.6);
  });
});

it("resolves manual chart edges and offsets, with automatic geometry for an invalid rectangle", () => {
  const spec = createChartSpec("doughnut", "native");
  const plot = {
    kind: "doughnut", firstSliceAngle: 135, holeRatio: 0.65,
    layout: { x: { mode: "factor", fraction: 0.05 }, y: { mode: "edge", fraction: 0.1 },
      width: { mode: "edge", fraction: 0.8 }, height: { mode: "factor", fraction: 0.6 } },
    series: [{ name: "Q", values: [1, null, 3], categories: ["One", "Gap", "Three"],
      paint: { fill: "#111111", outline: { color: "#FFFFFF", width: 0 } },
      points: { 2: { fill: "#224466", outline: null } } }]
  } satisfies ChartPreview["plot"];
  const preview: ChartPreview = { ...spec, extent: { width: 400, height: 200 },
    presentation: { ...spec.presentation, title: "", legend: "none" }, frame: { fill: "#EEEEEE" }, plot };
  expect(compileChartPreviewOption(preview, "Arial", 2)).toMatchObject({
    backgroundColor: "#EEEEEE",
    series: [{ center: [196, 80], radius: [39, 60], startAngle: -45, data: [
      { name: "One", itemStyle: { color: "#111111", borderColor: "#FFFFFF", borderWidth: 0.5 } },
      { name: "Three", itemStyle: { color: "#224466" } }
    ] }]
  });
  const invalid: ChartPreview = { ...preview, plot: { ...plot, layout: { ...plot.layout, x: { mode: "edge", fraction: 0.95 } } } };
  expect(compileChartPreviewOption(invalid, "Arial", 1).series).toMatchObject([{ center: [214, 100] }]);
});

it("renders each combination series on its own scale and formats the fractional axis without changing the points", () => {
  echarts.use([BarChart, LineChart, GridComponent, LegendComponent, TitleComponent, SVGRenderer]);
  const spec = createChartSpec("column", "combo");
  const preview: ChartPreview = {
    ...spec, extent: { width: 440, height: 260 },
    presentation: { ...spec.presentation, title: "Revenue and margin", legend: "bottom" },
    plot: {
      kind: "cartesian",
      xAxes: [
        { categories: ["Jan", "Feb", "Mar"], visible: true, gridlines: false, position: "bottom", atEdge: true },
        { categories: ["Jan", "Feb", "Mar"], visible: false, gridlines: false, position: "top", atEdge: true }
      ],
      yAxes: [
        { visible: true, gridlines: true, min: 0, max: 6000, interval: 2000, position: "left", atEdge: true,
          numberFormat: { decimals: 0, useGrouping: true } },
        { visible: true, gridlines: false, min: 0, max: 0.4, interval: 0.1, position: "right", atEdge: true,
          numberFormat: { decimals: 0, useGrouping: false, percent: true } }
      ],
      series: [
        { name: "Revenue", kind: "bar", group: 0, xAxis: 0, yAxis: 0, values: [2000, 4000, 3000],
          grouping: "standard", horizontal: false, connectNulls: false, markers: false, smooth: false },
        { name: "Margin", kind: "line", group: 1, xAxis: 1, yAxis: 1, values: [0.1, 0.3, 0.2],
          grouping: "standard", horizontal: false, connectNulls: false, markers: true, smooth: false }
      ]
    }
  };
  const renderer = echarts.init(null, undefined, { renderer: "svg", ssr: true, ...preview.extent });
  try {
    const option = compileChartPreviewOption(preview, "Arial", 1);
    expect(option.series).toMatchObject([{ yAxisIndex: 0 }, { yAxisIndex: 1, data: [0.1, 0.3, 0.2] }]);
    renderer.setOption(option);
    const svg = renderer.renderToSVGString();
    expect(svg).toContain(">6,000</text>");
    expect(svg).toContain(">40%</text>");
    const [columnX, columnY] = renderer.convertToPixel({ seriesIndex: 0 }, [1, 4000]) as number[];
    const [lineX, lineY] = renderer.convertToPixel({ seriesIndex: 1 }, [1, 0.3]) as number[];
    expect(lineX).toBeCloseTo(columnX!, 4);
    expect(lineY).toBeLessThan(columnY! - 5);
  } finally { renderer.dispose(); }
});

describe("Word series appearance", () => {
  const spec = createChartSpec("line", "appearance");
  const base = { ...spec, extent: { width: 440, height: 260 }, presentation: { ...spec.presentation, title: "", legend: "bottom" as const } };

  it("draws authored line colors, dashes, filled markers and axis titles", () => {
    const preview: ChartPreview = { ...base, plot: { kind: "cartesian",
      xAxes: [{ categories: ["A", "B"], visible: true, gridlines: false }],
      yAxes: [{ visible: true, gridlines: true, min: 0, max: 0.16, interval: 0.02, title: "Rate", numberFormat: { decimals: 0, useGrouping: false, percent: true } }],
      series: [
        { kind: "line", name: "Dashed", values: [1, 2], grouping: "standard", group: 0, horizontal: false, connectNulls: false, smooth: false,
          markers: true, xAxis: 0, yAxis: 0, color: "#ED7D31", stroke: { color: "#ED7D31", width: 3, dash: "dashed" },
          marker: { symbol: "square", size: 8, fill: "#ED7D31" } },
        { kind: "line", name: "Plain", values: [2, 1], grouping: "standard", group: 0, horizontal: false, connectNulls: false, smooth: false,
          markers: false, xAxis: 0, yAxis: 0, color: "#4472C4" }
      ] } };
    const option = compileChartPreviewOption(preview, "Arial", 1) as { series: Record<string, unknown>[]; yAxis: Record<string, unknown>[] };
    expect(option.series[0]).toMatchObject({ symbol: "rect", symbolSize: 8, itemStyle: { color: "#ED7D31" },
      lineStyle: { color: "#ED7D31", width: 3, type: "dashed" } });
    expect(option.series[1]).toMatchObject({ symbol: "none", lineStyle: { color: "#4472C4" } });
    expect(option.yAxis[0]).toMatchObject({ name: "Rate", nameLocation: "middle", nameRotate: 90 });
    expect((option.yAxis[0]!.axisLabel as { formatter: (value: number) => string }).formatter(0.08)).toBe("8%");
  });

  it("centers a single pie in a plot wider than it is tall", () => {
    const preview: ChartPreview = { ...base, presentation: { ...base.presentation, legend: "none" as const }, plot: { kind: "pie",
      series: [{ name: "Sales", values: [42, 26, 18, 14], categories: ["甲", "乙", "丙", "丁"] }] } };
    const option = compileChartPreviewOption(preview, "Arial", 1) as { series: { center: number[]; radius: number }[] };
    const [x] = option.series[0]!.center;
    expect(x).toBeGreaterThan(440 * 0.4);
    expect(x).toBeLessThan(440 * 0.6);
  });

  it("composes slice labels from category and share with the authored separator", () => {
    const preview: ChartPreview = { ...base, plot: { kind: "pie",
      dataLabels: { series: false, category: true, value: false, percent: true, separator: "：", numberFormat: { decimals: 0, useGrouping: false, percent: true } },
      series: [{ name: "Sales", values: [42, 26, 18, 14], categories: ["甲", "乙", "丙", "丁"] }] } };
    const option = compileChartPreviewOption(preview, "Arial", 1) as { series: { label: { formatter: (point: object) => string; position: string } }[] };
    const label = option.series[0]!.label;
    expect(label.position).toBe("inside");
    expect(label.formatter({ dataIndex: 2, name: "丙", value: 18 })).toBe("丙：18%");
  });
});

it("centers medians, means and outliers on the boxes of their own series", () => {
  echarts.use([BoxplotChart, ScatterChart, GridComponent, SVGRenderer]);
  const spec = createChartSpec("column", "box");
  const box = { extent: [1, 2, 3, 4, 5] as const, mean: 3.2, outliers: [9] };
  for (const count of [1, 2, 3]) {
    const preview = { ...spec, extent: { width: 900, height: 300 }, presentation: { ...spec.presentation, title: "", legend: "none" },
      plot: { kind: "boxplot", categories: ["A", "B"], series: Array.from({ length: count }, (_, index) => ({ name: `S${index}`, boxes: [box, box] })) } } as unknown as ChartPreview;
    const option = compileChartPreviewOption(preview, "Arial", 1) as { series: { type: string; symbolOffset: [number, number]; symbolSize: unknown }[] };
    const renderer = echarts.init(null, undefined, { renderer: "svg", ssr: true, ...preview.extent });
    try {
      renderer.setOption(option as never);
      const model = (renderer as unknown as { getModel(): { getSeriesByIndex(index: number): { getData(): { getItemLayout(index: number): { ends: number[][] } } } } }).getModel();
      const centers = option.series.flatMap((series, index) => {
        if (series.type !== "boxplot") return [];
        const xs = model.getSeriesByIndex(index).getData().getItemLayout(0).ends.map(point => point[0]!);
        return [(Math.min(...xs) + Math.max(...xs)) / 2];
      });
      const category = (renderer.convertToPixel({ seriesIndex: 0 }, [0, 3]) as number[])[0]!;
      option.series.filter(series => series.type === "scatter").forEach((series, index) => {
        expect(category + series.symbolOffset[0]).toBeCloseTo(centers[Math.floor(index / 3)]!, 0);
      });
      expect(centers).toHaveLength(count);
    } finally { renderer.dispose(); }
  }
});
