import { WorkbookError } from "../../model/error";
import type { WorkbookRange } from "../../model/types";
import { mapWorkbookAddress, mapWorkbookRange } from "../../structure/map";
import { mapWorkbookMovedAddress, mapWorkbookMovedReference, WorkbookAxisMoveConfirmationRequired } from "../../structure/move";
import type { WorkbookAxisMove, WorkbookAxisSplice } from "../../structure/types";
import { relocateWorkbookDrawingAnchor } from "../drawing/anchor";
import { copyWorkbookChart } from "./model";
import type { WorkbookChart } from "./types";

/** @param chart - Existing chart. @param edit - Position edit in draft coordinates.
 * @param replace - Whether the user confirmed replacement of the old destination.
 * @returns Relocated position and surviving data ranges. */
export function relocateWorkbookChart(chart: WorkbookChart, edit: WorkbookAxisSplice | WorkbookAxisMove, replace = false): WorkbookChart {
  /** @param range - Bound category or numeric vector. @returns Reference to the remaining cells. */
  function relocate(range: WorkbookRange): WorkbookRange {
    if (edit.kind === "move") {
      const next = mapWorkbookMovedReference(range, edit);
      if (!next) throw new WorkbookError("command-unavailable", "移动会覆盖图表的整个数据向量，请先更改图表的数据来源。");
      return next;
    }
    const next = mapWorkbookRange(range, edit);
    if (!next) throw new WorkbookError("command-unavailable", "Update or remove the chart that uses the deleted data range first.");
    return next;
  }
  const { anchor, binding } = chart;
  /** @param nameCell - Optional live series label. @returns Its surviving cell if it still exists. */
  function relocateName(nameCell: WorkbookChart["binding"]["series"][number]["nameCell"]) {
    if (!nameCell) return;
    if (edit.kind !== "move") return mapWorkbookAddress(nameCell, edit) ?? undefined;
    const next = mapWorkbookMovedAddress(nameCell, edit);
    if (!next && !replace) {
      throw new WorkbookAxisMoveConfirmationRequired("移动会使图表的系列名称引用失效。请确认后再移动。");
    }
    return next ?? undefined;
  }
  return copyWorkbookChart({ ...chart,
    anchor: relocateWorkbookDrawingAnchor(anchor, edit),
    binding: { categories: binding.categories && relocate(binding.categories), series: binding.series.map(({ values, xValues, nameCell, ...series }) => ({
      ...series, values: relocate(values), xValues: xValues && relocate(xValues), nameCell: relocateName(nameCell)
    })) }
  });
}

/** @param chart - A chart owned by the source worksheet. @param sheetId - New worksheet ID. @param id - New chart ID.
 * @returns Independent chart pointing to duplicated cells for any local references. */
export function duplicateWorkbookChart(chart: WorkbookChart, sheetId: string, id: string): WorkbookChart {
  /** @param source - Data reference. @returns Reference on the duplicated sheet when originally local. */
  function duplicate<Reference extends { readonly sheetId: string }>(source: Reference): Reference {
    return source.sheetId === chart.anchor.sheetId ? { ...source, sheetId } : source;
  }
  const { anchor, binding } = chart;
  return copyWorkbookChart({ ...chart, id, anchor: duplicate(anchor),
    binding: {
      categories: binding.categories && duplicate(binding.categories),
      series: binding.series.map(({ nameCell, values, xValues, ...series }) => ({
        ...series, nameCell: nameCell && duplicate(nameCell), values: duplicate(values), xValues: xValues && duplicate(xValues)
      }))
    } });
}
