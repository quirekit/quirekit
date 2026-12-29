import type { EditorUISearchDraft } from "@quirekit/editor-ui/controls";
import type { MindMapDocument, MindMapReplaceSkip, MindMapSearchField, MindMapSearchMatch, MindMapSearchQuery } from "@quirekit/mind-map";
import type { MindMapEditor } from "@quirekit/mind-map-simple";

/** Optional fields searched beside topic text. */
export type MindSearchScope = Exclude<MindMapSearchField, "text">;

/** Find bar drafts and the committed search, owned by the workspace and made reactive by its framework. */
export interface MindSearchState extends EditorUISearchDraft {
  /** Whether the find bar is shown. */ open: boolean;
  /** Optional fields searched beside topic text. */ scopes: MindSearchScope[];
  /** Topic whose branch limits the search, captured when the bar opened. */ branch: string | null;
  /** Committed query, or null before Enter. */ query: MindMapSearchQuery | null;
  /** Source the committed matches were found in. */ source: MindMapDocument | null;
  /** Committed matches in reading order. */ matches: readonly MindMapSearchMatch[];
  /** Matches in unsearched fields. */ elsewhere: Readonly<Partial<Record<MindMapSearchField, number>>>;
  /** Zero-based current match, or -1. */ active: number;
  /** Changes whenever the matches are found again. */ generation: number;
  /** Latest replacement outcome, cleared by the next search or navigation. */ outcome: { readonly replaced: number; readonly skipped: readonly MindMapReplaceSkip[] } | null;
}

/** What the find bar needs from its workspace. */
export interface MindSearchHost {
  /** @returns Current editor, or null while loading. */
  editor(): Pick<MindMapEditor, "captureDraft" | "replaceDocument" | "showMatches" | "clearMatches" | "selectAnnotation" | "getState" | "focus"> | null;
  /**
   * Shows a note match in the topic panel.
   * @param topicId - Topic holding the note. @param start - UTF-16 match start. @param end - Match end.
   * @param focus - Whether the note field takes focus, which a result click asks for and Enter does not.
   */
  openNote(topicId: string, start: number, end: number, focus: boolean): void;
  /** @param reason - Failure of an editor operation. */
  report(reason: unknown): void;
  /** @returns Canvas edges covered by the bar, kept clear of the current match. */
  insets?(): import("@quirekit/mind-map-simple").MindMapViewInsets;
}
