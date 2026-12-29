import type { QuireKitComboboxItem } from "@quirekit/ui/shared";

/** Browser metadata used for lookup. File contents are deliberately outside the contract. */
export interface LocalFace {
  /** CSS family, shared by regular, bold and italic faces. */
  readonly family: string;
  /** Localized full name when exposed by the operating system. */
  readonly fullName?: string;
  /** Device-specific PostScript name. */
  readonly postscriptName?: string;
}

/** Local family offered once in a picker. */
export interface LocalFamily {
  /** Name accepted by the browser and saved by the existing formatting commands. */
  readonly family: string;
  /** Optional Chinese spelling for the same family. */
  readonly chinese?: string;
  /** Family, alias and searchable face names. */
  readonly keywords: readonly string[];
}

/** Per-document snapshot of the names actually exposed to this site. */
export interface LocalCatalog {
  /** Permission, read or recovery state for the list. */
  readonly phase: "unsupported" | "prompt" | "loading" | "ready" | "denied" | "error";
  /** Sorted families without per-style duplicates. */
  readonly families: readonly LocalFamily[];
  /** Normalized CSS names and unambiguous alternate spellings. */
  readonly names: ReadonlyMap<string, LocalFamily>;
}

/** A presentation row shared by the direct and document-level font fields. */
export interface FontChoice extends QuireKitComboboxItem {
  /** Preview family, empty for an action or symbol-only face. */
  readonly family: string;
  /** Whether the row represents the selected value. */
  readonly current: boolean;
  /** Substitution notice, if any. */
  readonly availabilityMessage: string;
  /** Busy or non-actionable status. */
  readonly disabled: boolean;
}
