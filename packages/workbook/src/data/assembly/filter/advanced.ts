import { Check } from "typebox/value";
import type { WorkbookFormulaPlan } from "../../../formula/types";
import { planWorkbookAdvancedFilter, workbookAdvancedHeading } from "../../filter/advanced/plan";
import { workbookAdvancedFilterSettings } from "../../filter/advanced/settings";
import type { WorkbookAdvancedFilterCopyOptions, WorkbookAdvancedFilterSelection } from "../../filter/advanced/types";
import { WorkbookError } from "../../../model/error";
import { parseWorkbookRange, validateWorkbookRange, workbookRangesOverlap, workbookRangeSize, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { countWorkbookMergeCollisions } from "../merge/refresh";
import { workbookTableOutput } from "../output";
import { workbookTableAssemblyParameters } from "../schema";
import type { WorkbookTableDatum, WorkbookTablePlan, WorkbookTableReader } from "../types";

/** @param list - Listed records including the field headings. @param options - Criteria and output reference.
 * @param reader - Values, styles and occupied cells at this revision. @returns A plan that materializes the selected rows after calculation. */
export function prepareWorkbookAdvancedFilterCopy(list: WorkbookRange, options: WorkbookAdvancedFilterCopyOptions,
  reader: WorkbookTableReader): WorkbookFormulaPlan<WorkbookTablePlan> {
  if (!Check(workbookTableAssemblyParameters.copyAdvancedFilterResults, options)) {
    throw new WorkbookError("invalid-input", "请选择有效的高级筛选复制选项。");
  }
  reader.sheetName(list.sheetId);
  const advanced = workbookAdvancedFilterSettings(list, options);
  const sources = advanced.criteria ? [list, advanced.criteria] : [list];
  const plan = planWorkbookAdvancedFilter(list, advanced, {
    dateSystem: reader.dateSystem, input: reader.input, result: reader.result,
    /** @param area - Source or criterion range. @returns Whether it contains or crosses any merged cell. */
    intersectsMerge: area => reader.mergedRanges(area).length > 0
  });
  return {
    probes: plan.probes,
    /** @param matches - Computed row predicates. @returns Matching cell values and the actual copy aperture. */
    complete: matches => buildAdvancedFilterCopy(list, options, reader, sources, plan.complete(matches))
  };
}

/** @param list - Original list. @param options - Destination options. @param reader - Source and output at one revision.
 * @param sources - List and criteria rectangles. @param selection - Computed matches.
 * @returns Detached matched results and their exact destination. */
function buildAdvancedFilterCopy(list: WorkbookRange, options: WorkbookAdvancedFilterCopyOptions, reader: WorkbookTableReader,
  sources: readonly WorkbookRange[], { headings, rows }: WorkbookAdvancedFilterSelection): WorkbookTablePlan {
  const { sheetId, startRow, startColumn, endColumn } = list;
  if (options.expectedDataRows !== undefined && options.expectedDataRows !== rows.length) {
    throw new WorkbookError("stale-revision", "公式匹配的行数已变化，请重新预览复制结果。");
  }
  const destination = options.destination;
  if ((destination.start === undefined) === (destination.headers === undefined)) {
    throw new WorkbookError("invalid-input", "请选择一个复制起点或一行已有的表头。");
  }
  const name = reader.sheetName(destination.sheetId);
  const anchor = parseWorkbookRange(destination.sheetId, destination.start ?? destination.headers!);
  if (anchor.startRow !== anchor.endRow || destination.start && anchor.startColumn !== anchor.endColumn) {
    throw new WorkbookError("invalid-input", "请选择一个复制起点或一行已有的表头。");
  }
  const fields: number[] = [];
  if (destination.headers) {
    for (let column = anchor.startColumn; column <= anchor.endColumn; column++) {
      const title = workbookAdvancedHeading(reader.result({ sheetId: anchor.sheetId, row: anchor.startRow, column }));
      const field = title === undefined ? undefined : headings.get(title);
      if (field === undefined) throw new WorkbookError("invalid-input", "目标表头中的每个名称都需对应一个源字段。");
      fields.push(field);
    }
  } else for (let column = startColumn; column <= endColumn; column++) fields.push(column);
  const target = { ...anchor, endRow: anchor.startRow + rows.length, endColumn: anchor.startColumn + fields.length - 1 };
  validateWorkbookRange(target);
  if (workbookRangeSize(target) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "结果范围过大，请缩小源列表或选择更少字段。");
  }
  if (sources.some(area => workbookRangesOverlap(area, target)) || reader.mergedRanges(target).length) {
    throw new WorkbookError("invalid-input", "请选择列表和条件区域以外且没有合并单元格的位置。");
  }
  const changed = destination.headers ? { ...target, startRow: target.startRow + 1 } : target;
  const collisions = changed.startRow <= changed.endRow ? countWorkbookMergeCollisions(changed, reader) : 0;

  // Materialize computed scalars from the list before writing or changing visibility anywhere.
  const outputRows = [startRow, ...rows].map(row => fields.map((column): WorkbookTableDatum => {
    const source = { sheetId, row, column };
    const value = reader.result(source);
    if (value.status !== "value" && value.status !== "error") throw new WorkbookError("calculation-unavailable", "请先计算列表中的公式，再复制匹配结果。");
    return { source, value };
  }));
  const output = workbookTableOutput({ name, target }, outputRows, fields.length, 1);
  const errorValues = outputRows.reduce((sum, row) => sum + row.filter(({ value }) => value.status === "error").length, 0);
  return { outputs: [output], preview: Object.freeze({
    kind: "copyAdvancedFilterResults", sources: Object.freeze(sources), outputs: Object.freeze([output.preview]),
    dataRows: rows.length, skippedRows: list.endRow - list.startRow - rows.length, collisions, errorValues
  }) };
}
