import type { WorkbookAddress } from "../../../model/types";
import type { WorkbookTableSource, WorkbookTableValue } from "../types";

/** Exact source mapping for a primary amount table and its transaction ledger. */
export interface WorkbookReconciliationOptions {
  /** Secondary range in this workbook. The command target supplies the primary range. */
  readonly ledger: WorkbookTableSource;
  /** Primary record key column in absolute A1 letters. */
  readonly primaryKey: string;
  /** Primary expected amount column. */
  readonly primaryAmount: string;
  /** Ledger column identifying unique transactions. */
  readonly ledgerId: string;
  /** Ledger key column that matches the primary record key. */
  readonly ledgerKey: string;
  /** Ledger column containing the actual amount. Negative amounts denote adjustments. */
  readonly ledgerAmount: string;
  /** Both currency columns when the data contains multiple currencies. */
  readonly currencies?: { readonly primary: string; readonly ledger: string } | undefined;
  /** Leading title rows in both sources. Defaults to one. */
  readonly headers?: number | undefined;
  /** Whether filtered and hidden records count. Defaults to true. */
  readonly includeHidden?: boolean | undefined;
  /** Decimal places for each amount and the totals. Defaults to two. */
  readonly decimals?: number | undefined;
  /** Requested result sheet name. */
  readonly name?: string | undefined;
  /** Requested transaction detail sheet name. */
  readonly detailName?: string | undefined;
}

/** Reuse an approved rule with two newly selected source ranges. */
export interface WorkbookReconciliationReuseOptions extends Pick<WorkbookReconciliationOptions, "ledger" | "name" | "detailName"> {
  /** ID of the report worksheet that carries the rule. */
  readonly ruleSheetId: string;
}

/** Source field stored independently of an individual period's worksheet coordinates. */
export interface WorkbookReconciliationField {
  /** Zero-based position within the source rectangle, used for a field without a title. */
  readonly offset: number;
  /** Complete visible field title from the last header row, when one exists. */
  readonly title?: string | undefined;
}

/** Approved matching and amount settings that accompany a reconciliation report. */
export interface WorkbookReconciliationRule {
  /** Primary key field. */
  readonly primaryKey: WorkbookReconciliationField;
  /** Primary expected amount field. */
  readonly primaryAmount: WorkbookReconciliationField;
  /** Unique transaction ID in the ledger. */
  readonly ledgerId: WorkbookReconciliationField;
  /** Ledger key matched against the primary key. */
  readonly ledgerKey: WorkbookReconciliationField;
  /** Actual amount field in the ledger. */
  readonly ledgerAmount: WorkbookReconciliationField;
  /** Both currency fields when the approved rule separates currencies. */
  readonly currencies?: {
    /** Primary currency field. */
    readonly primary: WorkbookReconciliationField;
    /** Ledger currency field. */
    readonly ledger: WorkbookReconciliationField;
  } | undefined;
  /** Number of leading header rows on both sources. */
  readonly headers: number;
  /** Amount precision applied before matching totals. */
  readonly decimals: number;
  /** Whether hidden and filtered source rows participate. */
  readonly includeHidden: boolean;
}

/** Accepted amounts and independent unmatched transactions for one currency. */
export interface WorkbookReconciliationTotal {
  /** Uppercase source code or null if the scope uses one implicit currency. */
  readonly currency: string | null;
  /** Sum of expected amounts with a valid unique primary key. */
  readonly expected: number;
  /** Sum of accepted matched ledger amounts. */
  readonly matched: number;
  /** Expected less matched at the chosen precision. */
  readonly difference: number;
  /** Sum of valid unique ledger amounts with no primary key match. */
  readonly unmatched: number;
}

/** Bounded-scope report quantities before the new worksheets are written. */
export interface WorkbookReconciliationSummary {
  /** Participating primary records. */
  readonly primaryRows: number;
  /** Participating ledger records. */
  readonly ledgerRows: number;
  /** Unique valid ledger records accepted against a primary record. */
  readonly matchedRows: number;
  /** Valid unique ledger records with no primary record. */
  readonly unmatchedRows: number;
  /** Remaining ledger records that need review. */
  readonly flaggedRows: number;
  /** Primary records excluded from the amount totals. */
  readonly invalidPrimaryRows: number;
  /** Independent totals in currency order. */
  readonly totals: readonly WorkbookReconciliationTotal[];
}

/** Ordered input columns bound to one side of a reconciliation. */
export interface WorkbookReconciliationColumns {
  /** Source key column. */
  readonly key: string;
  /** Source amount column. */
  readonly amount: string;
  /** Source currency, if enabled. */
  readonly currency?: string | undefined;
  /** Source transaction ID for ledger records. */
  readonly id?: string | undefined;
}

/** Source record at the approved workbook revision. */
export interface WorkbookReconciliationRecord {
  /** Primary key or ledger ID cell for source navigation. */
  readonly source: WorkbookAddress;
  /** Source key without formatted coercion. */
  readonly key: WorkbookTableValue;
  /** Exact comparison key including currency, when both fields are valid. */
  readonly match: string | null;
  /** Displayed currency. */
  readonly currency: WorkbookTableValue;
  /** Canonical currency for grouping. */
  readonly code: string | null;
  /** Transaction ID in its source type. */
  readonly id: WorkbookTableValue;
  /** Exact normalized transaction identity, when present and valid. */
  readonly transaction: string | null;
  /** Source amount with errors retained for review. */
  readonly amount: WorkbookTableValue;
  /** Quantized amount in integer units. Null represents an invalid amount. */
  readonly units: number | null;
}

/** Exclusive result flag. A matched entry is the only one that contributes to an order's actual amount. */
export type WorkbookReconciliationEntryStatus = "matched" | "unmatched" | "invalid-key" | "invalid-id" | "duplicate"
  | "invalid-amount" | "ambiguous-primary" | "invalid-primary";

/** An individually reviewed ledger row with its accepted or exceptional status. */
export interface WorkbookReconciliationEntry {
  /** Authored or calculated source fields at this revision. */
  readonly record: WorkbookReconciliationRecord;
  /** The outcome of applying the key, transaction and amount checks in order. */
  readonly status: WorkbookReconciliationEntryStatus;
}

/** Indexed source records and independently calculated totals for the planned report. */
export interface WorkbookReconciliationMatches {
  /** Primary rows by type-preserving composite key. */
  readonly primary: ReadonlyMap<string, readonly WorkbookReconciliationRecord[]>;
  /** All ledger entries in their original order. */
  readonly entries: readonly WorkbookReconciliationEntry[];
  /** Ledger entries grouped by the same exact key. */
  readonly grouped: ReadonlyMap<string, readonly WorkbookReconciliationEntry[]>;
  /** Reviewed counts and amount totals. */
  readonly summary: WorkbookReconciliationSummary;
}
