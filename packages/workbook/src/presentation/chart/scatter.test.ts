import { expect, it } from "vitest";
import { parseWorkbookRange } from "../../model/range";
import { readWorkbookChartData } from "./data";
import { copyWorkbookChart, defaultWorkbookChartAnchor, workbookChartDataRanges } from "./model";

it("keeps independent numeric X vectors, sparse pairs and horizontal source scopes", () => {
  const x = parseWorkbookRange("log", "A2:A5");
  const y = parseWorkbookRange("series", "B2:B5");
  const otherY = parseWorkbookRange("series", "C2:C3");
  const chart = copyWorkbookChart({
    id: "233fb0ef-efd1-4dca-89f7-e7b9f53adafe", anchor: defaultWorkbookChartAnchor(y),
    type: "scatter", scatterStyle: "smoothMarker", title: "Measurements", grouping: "standard",
    legend: "bottom", dataLabels: false, blankPolicy: "gap", showHidden: false,
    valueAxes: { horizontal: { min: -5, max: 30 } },
    binding: { series: [{ xValues: x, values: y }, { values: otherY }] }
  });
  const data = readWorkbookChartData(chart, {
    read: ({ sheetId, row }) => sheetId === "log"
      ? { result: { status: "value", value: [-2, 3, 9, 25][row - 1]! }, formula: row === 4 }
      : { result: { status: "value", value: [4, 7, null, 5][row - 1]! } },
    hidden: ({ sheetId, row }) => sheetId === "log" && row === 2
  });
  expect(workbookChartDataRanges(chart)).toEqual([x, y, otherY]);
  expect(chart.valueAxes?.horizontal).toEqual({ min: -5, max: 30 });
  expect(data.hasFormula).toBe(true);
  expect(data.series).toEqual([
    { name: "Series 1", xValues: [-2, null, 9, 25], values: [4, null, null, 5] },
    { name: "Series 2", xValues: [1, 2], values: [4, 7] }
  ]);
});
