// Only ship modules consumed by the snapshot adapter. Their registration and raster allocation stay demand-driven.
export { init, use } from "echarts/core";
export { BarChart, LineChart, PieChart, ScatterChart, RadarChart, CandlestickChart, HeatmapChart, BoxplotChart,
  CustomChart, SunburstChart, TreemapChart } from "echarts/charts";
export { GridComponent, LegendComponent, TitleComponent, RadarComponent, VisualMapComponent } from "echarts/components";
export { CanvasRenderer } from "echarts/renderers";
