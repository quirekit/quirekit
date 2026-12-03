import { formatWorkbookRange } from "../../../model/range";
import type { WorkbookAddress, WorkbookValue } from "../../../model/types";
import type { WorkbookCellFormat } from "../../../presentation/types";
import type { WorkbookTableDatum, WorkbookTableReader } from "../types";
import { isReconciliationPrimary } from "./match";
import type { WorkbookReconciliationEntry, WorkbookReconciliationEntryStatus, WorkbookReconciliationMatches, WorkbookReconciliationRecord } from "./types";

const statusLabels: Readonly<Record<WorkbookReconciliationEntryStatus, string>> = {
  matched: "已匹配", unmatched: "无主表记录", "invalid-key": "键或币种无效", "invalid-id": "流水号无效",
  duplicate: "流水号重复", "invalid-amount": "金额无效", "ambiguous-primary": "主表键重复", "invalid-primary": "主表金额无效"
};
const headerFormat = Object.freeze({ bold: true, background: "#EAF3F0" });
const mainWidth = 9, detailWidth = 6;

/** @param rows - Report rows in source order. @param currency - Canonical currency of a row.
 * @returns Currency groups preserving source order within each group. */
function groupByCurrency<Row>(rows: readonly Row[], currency: (row: Row) => string | null): Map<string | null, Row[]> {
  const groups = new Map<string | null, Row[]>();
  for (const row of rows) {
    const code = currency(row);
    const group = groups.get(code) ?? [];
    group.push(row);
    groups.set(code, group);
  }
  return groups;
}

/** @param range - Contiguous worksheet amounts. @param scale - Integer units per displayed amount.
 * @returns A native formula that accumulates exactly representable integer units. */
function sumAmounts(range: string, scale: number): string {
  return scale === 1 ? "=SUM(" + range + ")" : "=SUMPRODUCT(ROUND(" + range + "*" + scale + ",0))/" + scale;
}

/** @param row - One-based result row. @param scale - Integer units per displayed amount.
 * @returns Arithmetic over integer units before the final conversion to a cell value. */
function differenceAmount(row: number, scale: number): string {
  return scale === 1 ? "=C" + row + "-D" + row
    : "=(ROUND(C" + row + "*" + scale + ",0)-ROUND(D" + row + "*" + scale + ",0))/" + scale;
}

/** @param value - Generated scalar. @param formula - Optional exact worksheet formula.
 * @param format - Report styling. @returns Previewed value and native authored representation. */
function cell(value: WorkbookValue | null, formula?: string, format?: WorkbookCellFormat): WorkbookTableDatum {
  return { value: { status: "value", value }, ...(formula && { formula }), ...(format && { format }) };
}

/** @param labels - Visible column names. @returns Styled header row. */
function headings(labels: readonly string[]): WorkbookTableDatum[] {
  return labels.map(label => cell(label, undefined, headerFormat));
}

/** @param address - Source row's key or ledger identifier. @param reader - Current source names.
 * @returns A native internal worksheet hyperlink. */
function sourceCell(address: WorkbookAddress, reader: WorkbookTableReader): WorkbookTableDatum {
  const { sheetId, row, column } = address;
  const link = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
  return { ...cell(reader.sheetName(sheetId) + "!" + formatWorkbookRange(link)), link };
}

/** @param name - Validated worksheet name. @returns Formula-safe worksheet qualifier. */
function quoted(name: string): string {
  return "'" + name.replace(/'/gu, "''") + "'!";
}

/** @param primary - Primary records in source order. @param found - Exact groups and totals.
 * @param detailName - Worksheet name assigned to the detail table. @param decimals - Selected precision.
 * @param reader - Source sheet resolution. @returns Auditable main and ledger report rows. */
export function buildReconciliationReport(primary: readonly WorkbookReconciliationRecord[], found: WorkbookReconciliationMatches,
  detailName: string, decimals: number, reader: WorkbookTableReader
) {
  const scale = 10 ** decimals;
  const amountFormat = Object.freeze({ numberFormat: decimals === 0 ? "0" : "0." + "0".repeat(decimals) });
  const results = [headings(["匹配键", "币种", "应收金额", "已匹配金额", "差额", "核对状态", "匹配笔数", "主表来源", "流水明细"])];
  const details = [headings(["流水号", "匹配键", "币种", "流水金额", "核对状态", "流水来源"])];
  const emitted = new Set<WorkbookReconciliationEntry>();
  const primaryStarts = new Map<string | null, number>(), primaryEnds = new Map<string | null, number>();
  const unassignedAreas = new Map<string | null, string>();
  const sheet = quoted(detailName);

  /** @param value - Number at the approved precision. @param formula - Optional derived native formula.
   * @returns An ordinary numeric report cell. */
  function amount(value: number | null, formula?: string): WorkbookTableDatum { return cell(value, formula, amountFormat); }

  /** @param entry - Ledger record already assigned an exact status. */
  function appendEntry(entry: WorkbookReconciliationEntry): void {
    const { record, status } = entry;
    details.push([{ value: record.id }, { value: record.key }, { value: record.code ? cell(record.code).value : record.currency },
      record.units === null ? { value: record.amount } : amount(record.units / scale), cell(statusLabels[status]), sourceCell(record.source, reader)]);
    emitted.add(entry);
  }

  // Currency groups use contiguous totals. Matched ledger rows occupy a separate interval for each primary row.
  const primaryOrder = [...groupByCurrency(primary, record => record.code).values()].flat();
  for (const record of primaryOrder) {
    const eligible = isReconciliationPrimary(record, found.primary);
    const group = eligible ? found.grouped.get(record.match!) ?? [] : [];
    const accepted = group.filter(entry => entry.status === "matched");
    const first = details.length;
    for (const entry of accepted) appendEntry(entry);
    for (const entry of group) if (entry.status !== "matched") appendEntry(entry);
    const matched = accepted.reduce((total, entry) => total + entry.record.units!, 0);
    const delta = eligible ? record.units! - matched : null;
    const row = results.length + 1;
    const sum = accepted.length ? sumAmounts(sheet + "$D$" + (first + 1) + ":$D$" + (first + accepted.length), scale) : undefined;
    const formula = eligible ? differenceAmount(row, scale) : undefined;
    if (!primaryStarts.has(record.code)) primaryStarts.set(record.code, row);
    primaryEnds.set(record.code, row);
    let status: WorkbookTableDatum;
    if (record.match === null) status = cell("键或币种无效");
    else if (found.primary.get(record.match)!.length > 1) status = cell("主表键重复");
    else if (!eligible) status = cell("金额无效");
    else if (accepted.length < group.length) status = cell("待核对");
    else if (!accepted.length) status = cell("无匹配流水");
    else status = cell(delta === 0 ? "一致" : delta! < 0 ? "超额" : "有差额",
      '=IF(E' + row + '=0,"一致",IF(E' + row + '<0,"超额","有差额"))');
    const detail = group.length ? { ...cell("查看 " + group.length + " 笔"), link: { output: detailName, startRow: first,
      endRow: details.length - 1, startColumn: 0, endColumn: detailWidth - 1 } } : cell(null);
    results.push([{ value: record.key }, { value: record.code ? cell(record.code).value : record.currency },
      amount(eligible ? record.units! / scale : null), amount(eligible ? matched / scale : null, sum),
      amount(delta === null ? null : delta / scale, formula), status, cell(accepted.length), sourceCell(record.source, reader), detail]);
  }
  const unassigned = groupByCurrency(found.entries.filter(entry => entry.status === "unmatched"), entry => entry.record.code);
  for (const [code, entries] of unassigned) {
    const first = details.length + 1;
    for (const entry of entries) appendEntry(entry);
    unassignedAreas.set(code, sheet + "$D$" + first + ":$D$" + details.length);
  }
  for (const entry of found.entries) if (!emitted.has(entry)) appendEntry(entry);

  if (found.summary.totals.length) {
    results.push([], headings(["币种汇总", "", "应收合计", "匹配合计", "差额合计", "未匹配金额"]));
    for (const { currency, expected, matched, difference, unmatched } of found.summary.totals) {
      const row = results.length + 1;
      const start = primaryStarts.get(currency), end = primaryEnds.get(currency), area = unassignedAreas.get(currency);
      const totalDue = start === undefined ? undefined : sumAmounts("C" + start + ":C" + end, scale);
      const totalMatched = start === undefined ? undefined : sumAmounts("D" + start + ":D" + end, scale);
      results.push([cell(currency ?? "同币种"), cell(null), amount(expected, totalDue), amount(matched, totalMatched),
        amount(difference, differenceAmount(row, scale)), amount(unmatched, area ? sumAmounts(area, scale) : undefined)]);
    }
  }
  return [{ rows: results, columns: mainWidth }, { rows: details, columns: detailWidth }] as const;
}
