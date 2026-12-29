import type { FlowchartSearchResult } from "@quirekit/flowchart-x6";

/** Search and minimap remain independently visible when opening another task. */
export interface FlowNavigation {
  /** Canvas text search. */
  readonly search?: boolean;
  /** Canvas overview. */
  readonly overview?: boolean;
}

/** Last publication from a query or a semantic graph change. */
export interface FlowSearchState extends FlowchartSearchResult {
  /** The actual user text, including whitespace. */
  readonly query: string;
  /** Latest local lookup or navigation failure. */
  readonly error: string;
}
