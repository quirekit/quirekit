/** Metrics supported by the workbook's native summary report. */
export const workbookSummaryMetrics = ["sum", "average", "count", "min", "max"] as const;

/** Labels shared by report rows and the workbench settings. */
export const workbookSummaryMetricLabels: Readonly<Record<typeof workbookSummaryMetrics[number], string>> = {
  sum: "合计", average: "平均值", count: "数值计数", min: "最小值", max: "最大值"
};
