import { v4 as uuidv4 } from "uuid";
import { maximumWorkbookChartPoints } from "./model";
import type { WorkbookChart } from "./types";

/** @param sheetId - New worksheet containing labels in A and counts in B.
 * @param name - Output worksheet title. @param groups - Number of rows after the header.
 * @returns Native column chart bound to the frequency data. */
export function workbookFrequencyChart(sheetId: string, name: string, groups: number): WorkbookChart {
  const limit = Math.min(groups, maximumWorkbookChartPoints);
  return {
    id: uuidv4(),
    anchor: { sheetId, from: { row: 1, column: 3, x: 0, y: 0 }, to: { row: 17, column: 11, x: 0, y: 0 } },
    type: "column", grouping: "standard", title: name, legend: "none", dataLabels: groups <= 20, blankPolicy: "gap", showHidden: false,
    binding: {
      categories: { sheetId, startRow: 1, endRow: limit, startColumn: 0, endColumn: 0 },
      series: [{ nameCell: { sheetId, row: 0, column: 1 }, values: { sheetId, startRow: 1, endRow: limit, startColumn: 1, endColumn: 1 } }]
    }
  };
}
