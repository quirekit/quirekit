import { WorkbookError } from "../../model/error";
import type { WorkbookRange } from "../../model/types";
import { mapWorkbookAddress, mapWorkbookRange } from "../../structure/map";
import type { WorkbookAxisSplice } from "../../structure/types";
import { relocateWorkbookDrawingAnchor } from "../drawing/anchor";
import { copyWorkbookChart } from "./model";
import type { WorkbookChart } from "./types";

/** @param chart - Existing chart. @param splice - Committed position edit in draft coordinates.
 * @returns Relocated position and surviving data ranges. */
export function relocateWorkbookChart(chart: WorkbookChart, splice: WorkbookAxisSplice): WorkbookChart {
  /** @param range - Bound category or numeric vector. @returns Reference to the remaining cells. */
  function relocate(range: WorkbookRange): WorkbookRange {
    const next = mapWorkbookRange(range, splice);
    if (!next) throw new WorkbookError("command-unavailable", "Update or remove the chart that uses the deleted data range first.");
    return next;
  }
  const { anchor, binding } = chart;
  const categories = binding.categories && relocate(binding.categories);
  return copyWorkbookChart({ ...chart,
    anchor: relocateWorkbookDrawingAnchor(anchor, splice),
    binding: { categories, series: binding.series.map(({ values, nameCell, ...series }) => ({
      ...series, values: relocate(values), nameCell: nameCell && mapWorkbookAddress(nameCell, splice) || undefined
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
      series: binding.series.map(({ nameCell, values, ...series }) => ({
        ...series, nameCell: nameCell && duplicate(nameCell), values: duplicate(values)
      }))
    } });
}
