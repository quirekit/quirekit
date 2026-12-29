/** Provider identity and optional catalog metadata, independent of rendering and font loading. */
export interface EditorFontRecord {
  /** Logical family name used for document editing. */ readonly family: string;
  /** Provider-specific family identity when available. */ readonly familyId?: string | undefined;
  /** Catalog publishing this record. */ readonly sourceId: string;
  /** Localized or preferred name. */ readonly displayName?: string | undefined;
  /** Source attribution. */ readonly sourceLabel?: string | undefined;
  /** Provider-defined category. */ readonly category?: string | undefined;
  /** Provider-defined script coverage. */ readonly subsets?: readonly string[] | undefined;
}

/** Paged providers may omit the total until the final page. */
export interface EditorFontCatalogPage<F> {
  /** Matching families on this page. */ readonly items: readonly F[];
  /** Known count across pages, if available. */ readonly total?: number | undefined;
  /** Opaque provider-issued cursor, absent on the last page. */ readonly nextCursor?: string | undefined;
}

/** Catalog capabilities supplied by the editor's active font library. */
export interface EditorFontProvider<F> {
  /** @param source - Provider. @param query - Submitted text. @param subsets - Language filters. @returns Complete matching families. */
  search(source: string, query: string, subsets?: readonly string[]): Promise<readonly F[]>;
  /** @param source - Provider. @param query - Submitted text. @param limit - Page size. @param cursor - Next page. @param subsets - Language filters. @returns One result page. */
  browse?(source: string, query: string, limit: number, cursor?: string, subsets?: readonly string[]): Promise<EditorFontCatalogPage<F>>;
}

/** Immutable query snapshot shared by Vue and React. */
export interface EditorFontCatalogState<F> {
  /** Query submitted for the current result set. */ readonly query: string;
  /** Script tokens submitted with the query. */ readonly subsets: readonly string[];
  /** Whether the host has submitted a query. */ readonly searched: boolean;
  /** Whether a provider request is pending. */ readonly pending: boolean;
  /** Last provider failure, preserving the previous successful page. */ readonly error: string;
  /** One-based page number. */ readonly page: number;
  /** Whether results belong to a remote provider. */ readonly remote: boolean;
  /** Whether results contain one provider page rather than all matches. */ readonly paged: boolean;
  /** Provider rows for the active query. */ readonly results: readonly F[];
  /** Exact or lower-bound provider result count. */ readonly total: number;
  /** Whether the displayed result count is exact. */ readonly exact: boolean;
}
