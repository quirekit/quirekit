import { v4 as uuidv4 } from "uuid";
import type { WorkbookRange } from "../../model/types";
import { workbookFrequencyChart } from "../../presentation/chart/frequency";
import type { WorkbookChart } from "../../presentation/chart/types";
import type { WorkbookTableOutput } from "./types";

/** @param output - Projected table with series laid out in local coordinates.
 * @param sheetId - Actual result worksheet ID. @returns A native chart when requested by the report. */
export function workbookTableOutputChart(output: WorkbookTableOutput, sheetId: string): WorkbookChart | undefined {
  const { name, forecast, rows } = output.preview;
  if (output.frequencyChart) return workbookFrequencyChart(sheetId, name, rows - 1);
  if (!forecast?.chart) return;
  const { startRow, endRow, categories } = forecast.chart;
  /** @param column - Output column containing the requested vector. @returns Bound region in the result sheet. */
  function vector(column: number): WorkbookRange {
    return { sheetId, startRow, endRow, startColumn: column, endColumn: column };
  }
  const left = output.preview.columns + 1;
  return {
    id: uuidv4(),
    anchor: { sheetId, from: { row: 1, column: left, x: 0, y: 0 }, to: { row: 18, column: left + 8, x: 0, y: 0 } },
    type: "line", grouping: "standard", title: name, legend: "bottom", dataLabels: false, blankPolicy: "gap", showHidden: false,
    binding: {
      categories: vector(categories),
      series: [1, 2, ...(forecast.bounds ?? [])].map(column => ({ nameCell: { sheetId, row: 0, column }, values: vector(column) }))
    }
  };
}
