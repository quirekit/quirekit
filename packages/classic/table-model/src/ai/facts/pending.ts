import { WORD_TABLE_FORMER_HOLDERS } from "@quirekit/classic-revision-contract";
import type { Node } from "@quirekit/pm";
import { listPendingWordTableMerges } from "./merges";

/** Tracked insertions and deletions of a table, with rows, columns and cells counted from 1. */
interface PendingTableChanges {
  /** Rows, by the kind of their change. */
  readonly rows: Readonly<Record<PendingKind, readonly number[]>>;
  /** Grid columns changed as a whole. */
  readonly columns: Readonly<Record<PendingKind, readonly number[]>>;
  /** Captions of changed cells that make up no whole column. */
  readonly cells: Readonly<Record<PendingKind, readonly string[]>>;
}

/** Kind of a tracked structure change of a row or cell. */
type PendingKind = "node-insertion" | "node-deletion";

/** Verbs of the change kinds, in the order they are listed. */
const verbs: Readonly<Record<PendingKind, string>> = { "node-insertion": "新增", "node-deletion": "删除" };

/** Names of other tracked table changes, which the view does not place. */
const otherNames: Readonly<Record<string, string>> = {
  "table-grid": "列宽", "table-properties": "表格格式", "row-properties": "表格行格式",
  "row-table-property-exceptions": "表格行格式", "cell-properties": "单元格格式"
};

/** Cells listed one by one before the rest are only counted. */
const listedCells = 6;

/** @param node - Table row or cell. @returns The kind of its own insertion or deletion, if it has one. */
export function pendingWordTableChange(node: Node): PendingKind | null {
  const kind = (node.attrs.wordNodeRevision as { kind?: unknown } | null | undefined)?.kind;
  return kind === "node-insertion" || kind === "node-deletion" ? kind : null;
}

/** @param table - Table. @param kind - Change kind. @returns Whether every row of the table has that change. */
export function isWholeWordTablePending(table: Node, kind: PendingKind): boolean {
  return table.childCount > 0 && table.children.every(row => pendingWordTableChange(row) === kind);
}

/**
 * Describes the tracked structure changes of a table with the rows and columns they are in, so the model neither makes
 * them again nor takes a row pending deletion for current content.
 * @param table - Table node.
 * @returns Changes joined with 、; empty when none.
 */
export function describePendingWordTable(table: Node): string {
  // A table inserted as a tracked change is one pending insertion, not a list of new rows.
  if (isWholeWordTablePending(table, "node-insertion")) return "整表新增";
  const { rows, columns, cells } = readPendingWordTable(table);
  const parts: string[] = [];
  for (const kind of Object.keys(verbs) as PendingKind[]) {
    if (rows[kind].length > 0) parts.push(`${verbs[kind]}第 ${joinRanges(rows[kind])} 行`);
    if (columns[kind].length > 0) parts.push(`${verbs[kind]}第 ${joinRanges(columns[kind])} 列`);
    const listed = cells[kind];
    if (listed.length > 0) parts.push(`${verbs[kind]}单元格 ${listed.slice(0, listedCells).join("")}${listed.length > listedCells ? ` 等 ${listed.length} 个` : ""}`);
  }
  const merges = listPendingWordTableMerges(table);
  if (merges.length > 0) parts.push(`合并单元格 ${merges.join("、")}`);
  return [...parts, ...readOtherChanges(table)].join("、");
}

/**
 * Marks a cell whose row or itself is pending, for listings that show the cell without its table line.
 * @param table - Table node.
 * @param row - Row of the cell.
 * @param cell - Cell node.
 * @returns Note for the caption; empty when nothing is pending there or the whole table is, which its own line says.
 */
export function notePendingWordTableCell(table: Node, row: Node, cell: Node): string {
  if (isWholeWordTablePending(table, "node-insertion") || isWholeWordTablePending(table, "node-deletion")) return "";
  const ofRow = pendingWordTableChange(row), ofCell = pendingWordTableChange(cell);
  // The same notation as a deleted block: the cell stays visible and needs no more editing.
  if (ofRow === "node-deletion" || ofCell === "node-deletion") return ` {deleted:"pending review"}`;
  if (ofRow === "node-insertion") return row.firstChild === cell ? "（新增行，待审阅）" : "";
  return ofCell === "node-insertion" ? "（新增单元格，待审阅）" : "";
}

/**
 * Finds the pending rows and cells, and gathers cells into grid columns that every other row changes alike.
 * @param table - Table node.
 * @returns Pending changes.
 */
function readPendingWordTable(table: Node): PendingTableChanges {
  const rows: Record<PendingKind, number[]> = { "node-insertion": [], "node-deletion": [] };
  const columns: Record<PendingKind, number[]> = { "node-insertion": [], "node-deletion": [] };
  const cells: Record<PendingKind, string[]> = { "node-insertion": [], "node-deletion": [] };
  const found: { readonly kind: PendingKind; readonly caption: string; readonly from: number; readonly to: number }[] = [];
  let compared = 0;
  table.forEach((row, _offset, rowIndex) => {
    const ofRow = pendingWordTableChange(row);
    if (ofRow !== null) rows[ofRow].push(rowIndex + 1);
    // A row put in or taken out whole says nothing about columns: its cells carry no change of their own.
    const own = row.children.map(pendingWordTableChange);
    if (ofRow === null || own.some(kind => kind !== null)) compared += 1;
    let column = Math.max(0, Number(row.attrs.gridBefore) || 0);
    row.forEach((cell, _cellOffset, cellIndex) => {
      const from = column + 1;
      column += Math.max(1, Number(cell.attrs.gridSpan) || 1);
      const kind = own[cellIndex];
      if (kind != null) found.push({ kind, caption: `(${rowIndex + 1},${cellIndex + 1})`, from, to: column });
    });
  });
  for (const kind of Object.keys(verbs) as PendingKind[]) {
    const counts = new Map<number, number>();
    for (const cell of found) if (cell.kind === kind) for (let at = cell.from; at <= cell.to; at += 1) counts.set(at, (counts.get(at) ?? 0) + 1);
    columns[kind].push(...[...counts].filter(([, count]) => count === compared).map(([at]) => at).sort((a, b) => a - b));
    const whole = new Set(columns[kind]);
    for (const cell of found) if (cell.kind === kind && !whole.has(cell.from)) cells[kind].push(cell.caption);
  }
  return { rows, columns, cells };
}

/**
 * @param table - Table node.
 * @returns Names of tracked merges, column widths and formatting; what a tracked insertion or deletion of rows or cells
 *   changed of the others goes with it and is not named.
 */
function readOtherChanges(table: Node): readonly string[] {
  const parts = [table, ...table.children, ...table.children.flatMap(row => row.children)];
  const structural = new Set(parts.flatMap(node => recordOf(node, "wordNodeRevision")?.changeId ?? []));
  const kinds = new Set(parts.flatMap(node => Object.values(WORD_TABLE_FORMER_HOLDERS).flatMap(holder => {
    const record = recordOf(node, holder);
    return record === null || structural.has(record.changeId) ? [] : record.kind;
  })));
  return [...new Set(Object.keys(otherNames).filter(kind => kinds.has(kind)).map(kind => otherNames[kind]!))];
}

/** @param node - Table, row or cell. @param holder - Attribute of a record. @returns The kind and change of the record, or null. */
function recordOf(node: Node, holder: string): { readonly kind: string; readonly changeId: string } | null {
  const record: unknown = node.attrs[holder];
  return record !== null && typeof record === "object" ? record as { readonly kind: string; readonly changeId: string } : null;
}

/** @param numbers - Ascending numbers. @returns Them with runs joined, such as "2、4–6". */
function joinRanges(numbers: readonly number[]): string {
  const runs: [number, number][] = [];
  for (const number of numbers) {
    const last = runs.at(-1);
    if (last !== undefined && last[1] === number - 1) last[1] = number;
    else runs.push([number, number]);
  }
  return runs.map(([from, to]) => from === to ? String(from) : `${from}–${to}`).join("、");
}
