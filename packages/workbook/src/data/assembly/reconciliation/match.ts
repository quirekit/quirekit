import { addReconciliationMagnitude } from "./amount";
import type {
  WorkbookReconciliationEntry, WorkbookReconciliationEntryStatus, WorkbookReconciliationMatches,
  WorkbookReconciliationRecord, WorkbookReconciliationTotal
} from "./types";

/** @param rows - Rows in source order. @param key - Comparable identity for a valid key.
 * @returns Each key's records in source order. */
function group<Row>(rows: readonly Row[], key: (row: Row) => string | null): Map<string, Row[]> {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const id = key(row);
    if (id === null) continue;
    const known = groups.get(id);
    if (known) known.push(row);
    else groups.set(id, [row]);
  }
  return groups;
}

/** @param record - Source primary record. @param matches - Rows indexed by key.
 * @returns Whether an unambiguous, numeric amount can participate in the report. */
export function isReconciliationPrimary(
  record: WorkbookReconciliationRecord, matches: ReadonlyMap<string, readonly WorkbookReconciliationRecord[]>
): boolean {
  return record.match !== null && matches.get(record.match)?.length === 1 && record.units !== null;
}

/** @param record - Source ledger record. @param primary - Matching primary rows. @param entries - Entries sharing the transaction ID.
 * @returns Exact reason for accepting or flagging the ledger row. */
function entryStatus(record: WorkbookReconciliationRecord, primary: readonly WorkbookReconciliationRecord[] | undefined,
  entries: readonly WorkbookReconciliationRecord[] | undefined): WorkbookReconciliationEntryStatus {
  if (record.match === null) return "invalid-key";
  if (record.transaction === null) return "invalid-id";
  if (entries && entries.length > 1) return "duplicate";
  if (record.units === null) return "invalid-amount";
  if (!primary?.length) return "unmatched";
  if (primary.length > 1) return "ambiguous-primary";
  return primary[0]!.units === null ? "invalid-primary" : "matched";
}

/** @param primaryRows - Expected records in worksheet order. @param ledgerRows - Transaction rows in worksheet order.
 * @param decimals - Selected precision. @returns Typed matches and exactly accumulated report totals. */
export function matchWorkbookReconciliation(primaryRows: readonly WorkbookReconciliationRecord[],
  ledgerRows: readonly WorkbookReconciliationRecord[], decimals: number): WorkbookReconciliationMatches {
  // Establish every duplicate group before assigning a single transaction.
  const primary = group(primaryRows, row => row.match);
  const transactions = group(ledgerRows, row => row.transaction);
  const entries: WorkbookReconciliationEntry[] = ledgerRows.map(record => ({
    record, status: entryStatus(record, record.match === null ? undefined : primary.get(record.match),
      record.transaction === null ? undefined : transactions.get(record.transaction))
  }));

  const totals = new Map<string | null, { expected: number; matched: number; unmatched: number; magnitude: number }>();
  /** @param record - Eligible source record. @param field - Account bucket to accumulate. */
  function add(record: WorkbookReconciliationRecord, field: "expected" | "matched" | "unmatched"): void {
    const units = record.units!;
    const bucket = totals.get(record.code) ?? { expected: 0, matched: 0, unmatched: 0, magnitude: 0 };
    bucket.magnitude = addReconciliationMagnitude(bucket.magnitude, units);
    bucket[field] += units;
    totals.set(record.code, bucket);
  }
  let invalidPrimaryRows = 0, matchedRows = 0, unmatchedRows = 0;
  for (const record of primaryRows) {
    if (isReconciliationPrimary(record, primary)) add(record, "expected");
    else invalidPrimaryRows++;
  }
  for (const { record, status } of entries) {
    if (status === "matched") { matchedRows++; add(record, "matched"); }
    if (status === "unmatched") { unmatchedRows++; add(record, "unmatched"); }
  }
  const scale = 10 ** decimals;
  const values: WorkbookReconciliationTotal[] = [...totals].sort(([a], [b]) => (a ?? "").localeCompare(b ?? "", "en"))
    .map(([currency, { expected, matched, unmatched }]) => Object.freeze({
      currency, expected: expected / scale, matched: matched / scale, difference: (expected - matched) / scale, unmatched: unmatched / scale
    }));
  return { primary, entries, grouped: group(entries, ({ record }) => record.match), summary: Object.freeze({
    primaryRows: primaryRows.length, ledgerRows: ledgerRows.length, matchedRows, unmatchedRows,
    flaggedRows: ledgerRows.length - matchedRows - unmatchedRows, invalidPrimaryRows, totals: Object.freeze(values)
  }) };
}
