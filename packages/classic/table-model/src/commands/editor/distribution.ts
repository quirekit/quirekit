import type { CommandSpec } from "@quirekit/core";
import { distributeWordTableColumns, distributeWordTableRows, setWordTableColumnWidth } from "../formatting";
import { distributeMeasuredColumns } from "../derive/distribution/columns";
import { distributeMeasuredRows } from "../derive/distribution/rows";
import { autoFitMeasuredTable } from "../derive/distribution/autofit";
import { distributionRange } from "../derive/distribution/sizing";
import { createWordTableMap } from "../../map";
import { isObjectRecord, locateWordTable } from "../derive/editor/table";
import { createTableTransformCommand } from "../derive/editor/transform";
import { resolveWordTableSelectionOptions, withSelectedColumnRange, withSelectedRowRange } from "../derive/editor/selection/options";
import type { AutoFitWordTableCommandOptions, DistributeWordTableColumnsCommandOptions, DistributeWordTableRowsCommandOptions, SetWordTableColumnWidthCommandOptions } from "../types";

/**
 * Resolves measured sizing in the Word owner, shared by every UI command entry.
 * @param axis - Source axis to equalize.
 * @returns Canonical command with explicit-total/headless compatibility.
 */
export function createWordTableDistributionCommand(axis: "row" | "column"): CommandSpec {
  return options => context => {
    const resolver = axis === "row" ? withSelectedRowRange : withSelectedColumnRange;
    const resolved = resolveWordTableSelectionOptions(context, isObjectRecord(options) ? options : {}, resolver);
    if (!resolved) return false;
    const commandOptions = resolved as unknown as DistributeWordTableColumnsCommandOptions & DistributeWordTableRowsCommandOptions;
    const located = locateWordTable(context, commandOptions.tablePos);
    if (!located) return false;
    const hasTotal = axis === "row" ? commandOptions.totalHeight !== undefined : commandOptions.totalWidth !== undefined;
    const readChrome = context.editor.view.getTableChrome;
    if (!hasTotal && readChrome !== undefined) {
      const map = createWordTableMap(located.node);
      if (map.diagnostics.length || !distributionRange(commandOptions.from, commandOptions.to, axis === "row" ? map.height : map.width)) return false;
    }
    const chrome = !hasTotal && readChrome !== undefined
      ? readChrome.call(context.editor.view, located.pos, context.tr.selection.head) : null;
    // Never turn stale mounted layout into a guess from direct attrs. A chain
    // which already changed the document must provide an explicit total instead.
    if (!hasTotal && readChrome !== undefined
      && (chrome?.sourceDocument !== context.tr.doc || !chrome.sizing)) return false;
    const sizing = chrome?.sizing;
    const behavior = { preserveSelectionWithinTable: true, scrollIntoView: false, granularity: "minimal" } as const;
    if (axis === "row") {
      return createTableTransformCommand<DistributeWordTableRowsCommandOptions>(
        (node, value) => sizing ? distributeMeasuredRows(node, value, sizing) : distributeWordTableRows(node, value),
        undefined, behavior
      )(commandOptions)(context);
    }
    return createTableTransformCommand<DistributeWordTableColumnsCommandOptions>(
      (node, value) => sizing ? distributeMeasuredColumns(node, value, sizing) : distributeWordTableColumns(node, value),
      undefined, behavior
    )(commandOptions)(context);
  };
}

/**
 * Applies a Word AutoFit preset; fixing and fitting the window read the mounted track widths.
 * @returns Canonical command refusing unknown presets and stale or missing layout.
 */
export function createWordTableAutoFitCommand(): CommandSpec {
  return options => context => {
    const behavior = isObjectRecord(options) ? options.behavior : undefined;
    if (behavior !== "content" && behavior !== "window" && behavior !== "fixed") return false;
    const located = locateWordTable(context, isObjectRecord(options) && typeof options.tablePos === "number" ? options.tablePos : undefined);
    if (!located) return false;
    let sizing = null;
    if (behavior !== "content") {
      const chrome = context.editor.view.getTableChrome?.call(context.editor.view, located.pos, context.tr.selection.head);
      // Current widths must come from the layout of this exact document.
      if (chrome?.sourceDocument !== context.tr.doc || !chrome.sizing) return false;
      sizing = chrome.sizing;
    }
    return createTableTransformCommand<AutoFitWordTableCommandOptions>(
      (node, value) => autoFitMeasuredTable(node, value.behavior, sizing),
      undefined, { preserveSelectionWithinTable: true, scrollIntoView: false, granularity: "minimal" }
    )({ tablePos: located.pos, behavior })(context);
  };
}

/**
 * Sets a column's width; every other column keeps the width the mounted table shows.
 * Later steps of a chain, and editors without a mounted table, change only the requested column.
 * @returns Canonical column-width command.
 */
export function createWordTableColumnWidthCommand(): CommandSpec {
  return options => context => {
    const tablePos = isObjectRecord(options) && typeof options.tablePos === "number" ? options.tablePos : undefined;
    const located = locateWordTable(context, tablePos);
    const chrome = located && context.editor.view.getTableChrome?.call(context.editor.view, located.pos, context.tr.selection.head);
    const sizing = chrome?.sourceDocument === context.tr.doc ? chrome.sizing ?? null : null;
    return createTableTransformCommand<SetWordTableColumnWidthCommandOptions>(
      (node, value) => setWordTableColumnWidth(node, value, sizing),
      undefined, { preserveSelectionWithinTable: true, scrollIntoView: false, granularity: "minimal" }
    )(options)(context);
  };
}
