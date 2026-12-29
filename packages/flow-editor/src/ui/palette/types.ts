/** A session keeps a distinct set of collapsed groups while filtering the catalog. */
export interface FlowPaletteState {
  /** Visible search string in either language. */
  readonly query: string;
  /** Group keys hidden by the user in the unfiltered catalog. */
  readonly folded: readonly string[];
  /** Groups temporarily hidden for this specific query. */
  readonly matchesFolded: readonly string[];
}
