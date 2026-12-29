/** Find-only or find-and-replace panel mode. */
export type EditorUISearchMode = "find" | "replace";

/** Editable drafts and options owned by the host session; the panel writes user input into it. */
export interface EditorUISearchDraft {
  /** Active panel mode. */
  mode: EditorUISearchMode;
  /** Draft find text; the host commits it on Enter or an explicit action. */
  findText: string;
  /** Draft replacement text. */
  replaceText: string;
  /** Whether matching respects letter case. */
  caseSensitive: boolean;
  /** Whether matches must be whole words. */
  wholeWord: boolean;
  /** Whether full-width and half-width forms match each other. */
  ignoreWidth: boolean;
  /** Whether the search is limited to a captured range. */
  inSelection: boolean;
  /** Incremented whenever a trigger asks the panel to focus its query input. */
  focusRequest: number;
}

/** Search command that moves the current match. */
export type EditorUISearchCommand =
  | { readonly kind: "next" }
  | { readonly kind: "previous" }
  | { readonly kind: "replace" }
  | { readonly kind: "index"; readonly index: number };

/** Context around one match for the results list. */
export interface EditorUISearchSnippet {
  /** Optional page or section label, shown before the matched excerpt. */
  readonly location?: string;
  /** Text before the match. */
  readonly before: string;
  /** Matched text. */
  readonly text: string;
  /** Text after the match. */
  readonly after: string;
  /** Whether text before was cut. */
  readonly truncatedBefore: boolean;
  /** Whether text after was cut. */
  readonly truncatedAfter: boolean;
}

/** Host-provided results; rows are read lazily for the visible window only. */
export interface EditorUISearchResults {
  /** Number of matches. */
  readonly count: number;
  /** Zero-based current match, or -1. */
  readonly activeIndex: number;
  /** Changes whenever rows must be re-read. */
  readonly version: number;
  /** Reads one row. @param index - Zero-based match. @param radius - Context characters per side. @returns Snippet. */
  readonly read: (index: number, radius: number) => EditorUISearchSnippet | undefined;
}

/** Localized panel copy. */
export interface EditorUISearchLabels {
  /** Find mode and query input name. */ readonly find: string;
  /** Replace mode name. */ readonly replace: string;
  /** Query placeholder. */ readonly findPlaceholder: string;
  /** Replacement placeholder. */ readonly replacePlaceholder: string;
  /** Replacement input name. */ readonly replaceWith: string;
  /** Mode switch name. */ readonly mode: string;
  /** Match case option. */ readonly caseSensitive: string;
  /** Whole word option. */ readonly wholeWord: string;
  /** Full/half width option. */ readonly ignoreWidth: string;
  /** Within selection option. */ readonly inSelection: string;
  /** Options group name. */ readonly options: string;
  /** Results list name. */ readonly results: string;
  /** Previous match. */ readonly previous: string;
  /** Next match. */ readonly next: string;
  /** Replace current match. */ readonly replaceOne: string;
  /** Replace every match. */ readonly replaceAll: string;
}

/** Inputs of the shared find and replace panel body. */
export interface EditorUISearchPanelProps {
  /** Focus the query on mount. Disable for persistent, embedded panels. Explicit focus requests still work. */
  autoFocus?: boolean;
  /** Localized copy. */
  readonly labels: EditorUISearchLabels;
  /** Host session drafts and options. */
  readonly state: EditorUISearchDraft;
  /** Whether replacement is available. */
  readonly editable: boolean;
  /** Status line, such as the match position. */
  readonly status: string;
  /** Optional secondary notice. */
  readonly notice?: string | undefined;
  /** Whether the drafts are the committed query, so results are shown. */
  readonly committed: boolean;
  /** Whether whole-word matching applies to the current query. */
  readonly wholeWordAvailable: boolean;
  /** Whether the search provider supports comparing full-width and half-width characters. */
  readonly ignoreWidthAvailable?: boolean;
  /** Whether a captured range allows limiting the search. */
  readonly inSelectionAvailable?: boolean;
  /** Native input variant for the query, when the host uses a search field. */
  readonly findInputType?: "search";
  /** Maximum query length accepted by the host. */
  readonly findMaxLength?: number;
  /** Whether previous and next are unavailable for the current result set. */
  readonly navigationDisabled?: boolean;
  /** Whether the currently addressed result can be replaced. */
  readonly replaceDisabled?: boolean;
  /** Whether replacing all is currently unavailable, for example during a scan. */
  readonly replaceAllDisabled?: boolean;
  /** Committed results. */
  readonly results: EditorUISearchResults;
  /** Product class prefix added beside the shared classes, such as `qk-classic-search`; also prefixes result row ids. */
  readonly legacyClassPrefix?: string | undefined;
}

/** Result counts sufficient for status text without exposing the full matches. */
export interface EditorUISearchSummary extends Pick<EditorUISearchResults, "count" | "activeIndex"> {
  /** Unsearchable matches excluded by the host. */
  readonly excludedCount: number;
  /** Latest batch outcome, cleared when the query changes. */
  readonly lastReplaceAll: { readonly replaced: number; readonly skipped: number } | null;
}
