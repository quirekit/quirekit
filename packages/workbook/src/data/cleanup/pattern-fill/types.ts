import type { WorkbookRange, WorkbookValue } from "../../../model/types";

/** Maximum source columns per inference. */
export const workbookPatternFillColumnLimit = 16;
/** Maximum distinct outcomes presented for review. */
export const workbookPatternFillCandidateLimit = 4;

/** Training and output restricted to the original row bands of a dragged selection. */
export interface WorkbookPatternFillBands {
  /** Rows supplying the typed examples. */
  readonly source: WorkbookRange;
  /** Rows where a result can be written in the output column. */
  readonly destination: WorkbookRange;
}

/** Sources and approval for filling the blank cells of one result column. */
export interface WorkbookPatternFillOptions {
  /** Worksheet column letters for the examples and results. */
  readonly column: string;
  /** Distinct source columns within the input scope. Defaults to all other columns. */
  readonly sourceColumns?: readonly string[] | undefined;
  /** Exclude the first row from examples and writes. */
  readonly header?: boolean | undefined;
  /** Include manually hidden and shared-filtered rows. */
  readonly includeHidden?: boolean | undefined;
  /** Candidate ID from the preview with these settings at the current revision. */
  readonly pattern?: number | undefined;
}

/** One segment taken from source text, with a zero-based index measured from either end. */
export type WorkbookFillToken =
  | { readonly kind: "separator"; readonly separator: string; readonly index: number }
  | { readonly kind: "whitespace" | "letters" | "digits"; readonly index: number };

/** A Unicode slice expressed as, from, or through positions relative to the fragment. */
export interface WorkbookFillSlice {
  /** Zero-based character offset. A negative offset is measured from the end. */
  readonly start: number;
  /** Exclusive end offset. Omission includes the rest of the fragment. */
  readonly end?: number;
}

/** One source-derived fragment in a result, disclosed in workbook and AI previews. */
export interface WorkbookFillSourcePart {
  /** Indicates the fragment depends on another cell in the row. */
  readonly kind: "source";
  /** Source worksheet column letters. */
  readonly column: string;
  /** Remove leading and trailing space first. */
  readonly trim?: true;
  /** Split by a separator or character class and start with the specified token. */
  readonly token?: WorkbookFillToken;
  /** Keep a substring of the selected text. */
  readonly slice?: WorkbookFillSlice;
  /** Convert the remaining letters to the chosen case. */
  readonly letterCase?: "upper" | "lower";
  /** Pad a digit fragment with zeros to at least this character width. */
  readonly pad?: number;
}

/** Ordered text fragments that make up a result. */
export type WorkbookFillPart = WorkbookFillSourcePart | { readonly kind: "literal"; readonly value: string };

/** An inferred rule and the result of applying it to currently blank positions. */
export interface WorkbookFillPattern {
  /** One-based candidate ID stable for one range, revision and options. */
  readonly id: number;
  /** Source fragments and literals in output order. */
  readonly parts: readonly WorkbookFillPart[];
  /** Number of cells to receive a result. */
  readonly filled: number;
  /** Rows with source data for which this rule could not produce a result. */
  readonly unmatched: number;
  /** Bounded sample of zero-based positions and produced values. */
  readonly sample: readonly { readonly row: number; readonly value: WorkbookValue }[];
}

/** The example-based fill review at a single worksheet revision. */
export interface WorkbookPatternFillPreview {
  /** Cleanup operation producing this preview. */
  readonly kind: "fillFromExamples";
  /** Rectangle containing the example column and its source columns. */
  readonly source: WorkbookRange;
  /** Result column excluding the header, when requested. */
  readonly output: WorkbookRange;
  /** Non-empty authored examples used to verify candidates. */
  readonly examples: number;
  /** Rows skipped because of shared filters or manual visibility. */
  readonly skippedRows: number;
  /** Highest-ranked verified rules with distinct outcomes, in stable order. */
  readonly patterns: readonly WorkbookFillPattern[];
  /** Whether choosing a candidate is necessary before writing. */
  readonly requiresChoice: boolean;
  /** Selected candidate, either unique or explicitly requested. */
  readonly selectedPattern?: number;
}

/** Source values converted to text once for inference and evaluation. */
export type WorkbookFillRow = ReadonlyMap<string, string>;

/** One authored output with its same-row sources. */
export interface WorkbookFillExample {
  /** Source fields keyed by their worksheet column letters. */
  readonly source: WorkbookFillRow;
  /** The example's exact spelling for comparison. */
  readonly value: string;
}

/** Bounded hypothesis used while processing the example output. */
export interface WorkbookFillHypothesis {
  /** Consumed offset in each representative sample result. */
  readonly offsets: readonly number[];
  /** Ordered expression inferred so far. */
  readonly parts: readonly WorkbookFillPart[];
  /** Cost of the expression, preferring direct source use over fixed text or offsets. */
  readonly cost: number;
  /** Whether the current expression already uses a source column. */
  readonly usesSource: boolean;
}
