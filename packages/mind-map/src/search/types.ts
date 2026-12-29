import type { MindMapDocument } from "../model/types";

/**
 * Searchable text of a map. `text` is topic text; `labels`, `note` and `link` are topic content;
 * `relation` is relationship captions; `group` is summary and boundary captions.
 */
export type MindMapSearchField = "text" | "labels" | "note" | "link" | "relation" | "group";

/**
 * Literal query. Matching folds case per code point with `toLowerCase`, never per locale.
 * A match starts and ends on extended grapheme cluster boundaries, so a search never splits an
 * emoji, a flag or a letter from its combining marks. Whole-word matching requires that the code
 * points around a match are not letters or digits, and does not apply to a query containing Han,
 * Hiragana, Katakana or Hangul. Matches within one value never overlap and are found left to right.
 */
export interface MindMapSearchQuery {
  /** Literal text, never trimmed; empty finds nothing. */ readonly text: string;
  /** Whether letter case must match. */ readonly caseSensitive?: boolean;
  /** Whether matches must be whole words, where the query allows it. */ readonly wholeWord?: boolean;
  /** Searched fields; absence searches topic text only. */ readonly fields?: readonly MindMapSearchField[];
  /**
   * Topic whose branch limits the search: its own topic, every descendant, relationships with an
   * end in the branch and groups with a member in the branch. Absence searches the whole map.
   */
  readonly branch?: string;
}

/**
 * One match, in reading order: trees from the main root, then free topics in document order, each
 * in preorder with text, labels, note and link per topic; then annotations in document order.
 */
export interface MindMapSearchMatch {
  /** Field holding the match. */ readonly field: MindMapSearchField;
  /** Topic identity, or annotation identity for `relation` and `group`. */ readonly owner: string;
  /** Position of the label in its topic, for `labels` only. */ readonly label?: number;
  /** UTF-16 start offset in the field value. */ readonly start: number;
  /** UTF-16 end offset in the field value. */ readonly end: number;
}

/** Matches in the searched fields and counts in the others. */
export interface MindMapSearchResult {
  /** Matches of the searched fields in reading order. */ readonly matches: readonly MindMapSearchMatch[];
  /** Matches in fields not searched, under the same options and branch; fields without any are omitted. */
  readonly elsewhere: Readonly<Partial<Record<MindMapSearchField, number>>>;
}

/** Why a match was left unchanged. */
export type MindMapReplaceSkipReason =
  /** The changed address is not an absolute http, https or mailto URL. */ | "invalid-link"
  /** The changed value is over its length budget or contains a control character. */ | "invalid-text"
  /** The changed label is empty, not trimmed, multi-line or over 64 characters. */ | "invalid-label"
  /** The changed label equals another label of the same topic. */ | "duplicate-label";

/** A match the replacement did not apply to. */
export interface MindMapReplaceSkip {
  /** The unchanged match. */ readonly match: MindMapSearchMatch;
  /** Reason it was kept. */ readonly reason: MindMapReplaceSkipReason;
}

/**
 * Result of one replacement. Matches of one value change together or not at all; a value that
 * would become invalid keeps its original text and reports each of its matches as skipped.
 */
export interface MindMapReplaceResult {
  /** New validated map, or the given one when nothing changed. */ readonly document: MindMapDocument;
  /** Matches replaced. */ readonly replaced: number;
  /** Matches kept, in reading order. */ readonly skipped: readonly MindMapReplaceSkip[];
}
