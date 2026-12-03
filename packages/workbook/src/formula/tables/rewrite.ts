import type { WorkbookStructuredTable } from "../../data/structured-table/types";
import { WorkbookError } from "../../model/error";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { mapWorkbookNameReferences } from "../names/references";
import { scanWorkbookFormula } from "../tokens";
import { formatWorkbookTableColumn, readWorkbookTableSelectors } from "./syntax";

/** @param range - Referenced table area. @param cell - Formula position. @returns Whether the formula is inside the table. */
function contains(range: WorkbookRange, cell: WorkbookAddress): boolean {
  return range.sheetId === cell.sheetId && cell.row >= range.startRow && cell.row <= range.endRow
    && cell.column >= range.startColumn && cell.column <= range.endColumn;
}

/** @param before - Old binding. @param after - Proposed binding.
 * @returns A formula rewriter sharing the same column and name index across the edit. */
export function createWorkbookStructuredTableRewrite(before: WorkbookStructuredTable, after: WorkbookStructuredTable) {
  const oldKey = before.name.toUpperCase();
  const columns = new Map<string, string | null>();
  for (const [offset, title] of before.columns.entries()) {
    const next = after.columns[before.range.startColumn + offset - after.range.startColumn];
    if (title !== next) columns.set(title.toUpperCase(), next ?? null);
  }

  /** @param token - Bracketed portion bound to this table. @returns The same column positions with their current titles. */
  function rewriteColumns(token: string): string {
    if (!columns.size) return token;
    const selection = readWorkbookTableSelectors(token);
    if (!selection) throw new WorkbookError("command-unavailable", "请先调整无法解析的结构化引用。");
    let next = token;
    // Resolve both endpoints against the original columns before replacing text from right to left.
    for (const column of [selection.last, selection.first]) {
      if (!column) continue;
      const title = columns.get(column.name.toUpperCase());
      if (title === null) throw new WorkbookError("command-unavailable", "缩小表格前，请先更新引用待移除列的公式。");
      if (title !== undefined) {
        next = next.slice(0, column.start) + formatWorkbookTableColumn(title, column) + next.slice(column.end);
      }
    }
    return next;
  }

  /** @param formula - Original input. @param address - Its physical position.
   * @param hiddenOwner - Table owning an unmounted totals cell. @returns The same binding at the proposed table. */
  return function rewrite(formula: string, address: WorkbookAddress, hiddenOwner?: string): string {
    const inside = hiddenOwner === undefined ? contains(before.range, address) : hiddenOwner === before.id;
    if (!inside && !formula.toUpperCase().includes(oldKey)) return formula;
    const tokens = [...scanWorkbookFormula(formula)];
    let result = "", cursor = 0;
    for (const [index, token] of tokens.entries()) {
      if (token.kind !== "opaque" || !token.text.startsWith("[")) continue;
      const prior = tokens[index - 1];
      const qualified = prior?.kind === "word" && prior.end === token.start;
      if (tokens[index - 2]?.text === "!" || tokens[index + 1]?.text === "!" || tokens[index + 2]?.text === "!"
        || (qualified ? prior.text.toUpperCase() !== oldKey : !inside)) continue;
      const next = rewriteColumns(token.text);
      const qualify = qualified ? before.name !== after.name : hiddenOwner === undefined ? !contains(after.range, address) : hiddenOwner !== after.id;
      if (qualify || next !== token.text) {
        result += formula.slice(cursor, qualify && qualified ? prior.start : token.start) + (qualify ? after.name : "") + next;
        cursor = token.end;
      }
    }
    const rewritten = cursor ? result + formula.slice(cursor) : formula;
    if (before.name === after.name) return rewritten;
    return mapWorkbookNameReferences(rewritten, ref => {
      if (ref.qualifier || ref.name.toUpperCase() !== oldKey) return;
      if (ref.locals?.has(after.name.toUpperCase())) throw new WorkbookError("invalid-input", "新表名与公式内的局部名称冲突。");
      return after.name;
    });
  };
}
