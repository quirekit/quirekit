import { formatWorkbookColumn, type WorkbookDataCleanupEffect, type WorkbookDataCleanupPreview } from "@quirekit/workbook";
import { boundWorkbookPage, presentWorkbookRange } from "./view";

/** @param effects - Exact operations with computed output locations. @returns Protocol-sized effect summaries. */
export function presentWorkbookCleanupEffects(effects: readonly WorkbookDataCleanupEffect[] = []) {
  return effects.map(({ kind, source, output, affected, collisions, fieldNames, extractedField }) => ({
    kind, source: presentWorkbookRange(source), output: presentWorkbookRange(output), affected, ...(collisions && { collisions }),
    ...(extractedField && { extractedField }),
    ...(fieldNames && { fields: fieldNames.map((name, index) => ({ name, column: formatWorkbookColumn(output.startColumn + index) })) })
  }));
}

/** @param effect - One planned mutation. @param names - Visible worksheet labels. @returns An actionable review line. */
export function describeWorkbookCleanup(effect: ReturnType<typeof presentWorkbookCleanupEffects>[number], names: ReadonlyMap<string, string>): string {
  const { output, kind, affected, collisions, fields, extractedField } = effect;
  const target = `"${names.get(output.sheetId) ?? output.sheetId}" ${output.range}`;
  if (kind === "deduplicateRows") return `Remove ${affected} duplicate ${affected === 1 ? "row" : "rows"} inside ${target}.`;
  if (kind === "highlightDuplicateRows") return `Apply group backgrounds to ${affected} ${affected === 1 ? "cell" : "cells"} in duplicate rows inside ${target}.`;
  if (kind === "convertTextToNumbers") return `Convert ${affected} text ${affected === 1 ? "value" : "values"} to numbers in ${target}.`;
  if (kind === "removeCellSpaces") return `Remove ordinary spaces from literal text in ${affected} ${affected === 1 ? "cell" : "cells"} in ${target}.`;
  if (kind === "convertFormulasToValues") return `Store calculated results as values in ${affected} ${affected === 1 ? "cell" : "cells"} in ${target}.`;
  if (kind === "highlightInvalidMobileNumbers" || kind === "highlightInvalidCitizenIds") {
    const numberType = kind === "highlightInvalidMobileNumbers" ? "mobile number" : "citizen ID";
    return `Highlight ${affected} invalid ${numberType} ${affected === 1 ? "cell" : "cells"} inside ${target}.`;
  }
  if (kind === "extractCitizenIdInfo") {
    return `Insert a column and write ${affected} citizen ID ${extractedField ?? "field"} ${affected === 1 ? "value" : "values"} into ${target}.`;
  }
  if (kind === "fillFromExamples") return `Fill ${affected} blank ${affected === 1 ? "cell" : "cells"} from examples in ${target}.`;
  const summary = fields
    ? `Extract fields from ${affected} text ${affected === 1 ? "row" : "rows"} into ${target}. Output columns are ${fields.map(field => field.column + " " + field.name).join(", ")}.`
    : `Split ${affected} text ${affected === 1 ? "row" : "rows"} into ${target}.`;
  return summary + (collisions ? ` Replace ${collisions} existing destination ${collisions === 1 ? "input" : "inputs"}.` : "");
}

/** @param preview - Plan computed from the current workbook. @returns Bounded sample in user-visible coordinates. */
export function presentWorkbookCleanupPreview(preview: WorkbookDataCleanupPreview) {
  const { source, output, ...details } = preview;
  const scope = { source: presentWorkbookRange(source), output: presentWorkbookRange(output) };
  switch (details.kind) {
    case "deduplicateRows": return { ...scope, ...details,
      sample: details.sample.map(({ row, retainedRow }) => ({ row: row + 1, retainedRow: retainedRow + 1 })) };
    case "highlightDuplicateRows": return { ...scope, ...details,
      sample: details.sample.map(({ row, group, background }) => ({ row: row + 1, group, background })) };
    case "convertTextToNumbers": return { ...scope, ...details,
      sample: details.sample.map(({ address, before, after }) => ({ cell: formatWorkbookColumn(address.column) + (address.row + 1), before, after })) };
    case "removeCellSpaces":
    case "convertFormulasToValues": return { ...scope, ...details,
      sample: boundWorkbookPage(details.sample.map(({ address, before, after }) => ({
        cell: formatWorkbookColumn(address.column) + (address.row + 1), before, after
      })), 0, null).entries };
    case "highlightInvalidMobileNumbers":
    case "highlightInvalidCitizenIds": return { ...scope, ...details,
      sample: details.sample.map(({ row, column }) => formatWorkbookColumn(column) + (row + 1)) };
    case "extractCitizenIdInfo": return { ...scope, ...details,
      sample: boundWorkbookPage(details.sample.map(({ row, value }) =>
        ({ cell: formatWorkbookColumn(output.startColumn) + (row + 1), value })), 0, null).entries };
    case "fillFromExamples": return { ...scope, ...details, patterns: details.patterns.map(({ sample, ...pattern }) => ({
      ...pattern, sample: boundWorkbookPage(sample.map(({ row, value }) => ({ cell: formatWorkbookColumn(output.startColumn) + (row + 1), value })), 0, null).entries
    })) };
    case "splitTextToColumns": {
      const { columns, occupied, sample, ...summary } = details;
      const rows = sample.map(({ row, values }) => ({ row: row + 1, values }));
      return { ...scope, ...summary, outputColumns: columns.length, shownFields: columns.slice(0, 32),
        occupied: occupied.map(({ row, column }) => formatWorkbookColumn(column) + (row + 1)),
        sample: boundWorkbookPage(rows, 0, null).entries };
    }
  }
}
