import type { OmmlToken } from "../tokens/types";
import type { OmmlElement } from "../types";
import type { InheritedFormat } from "./format";

/** Removed content that new content may reuse. */
export interface Donor {
  /** Original token. */
  readonly token: OmmlToken;
  /** Removed structures around it, outermost first. */
  readonly owners: readonly OmmlToken[];
}

/** Bookkeeping of one merge. */
export interface MergeState {
  /** Finds a structure of the original formula by its LaTeX. */
  readonly structure: (key: string) => OmmlToken | undefined;
  /** Merges a structure edited in place; undefined when both do not match. */
  readonly mergeStructure: (before: OmmlElement, after: OmmlElement, format: InheritedFormat | undefined) => OmmlElement | undefined;
  /** Removed tokens that were moved, or whose content was; a second use is a copy. */
  readonly used: Set<OmmlToken>;
}
