import type { QuireEditor } from "@quirekit/core";
import { getSearchSnapshot } from "./plugin/state";
import type { SearchDraft, SearchOptions, SearchRange, SearchSnapshot } from "./types";

/** East Asian scripts, where whole-word matching has no word boundary to rely on. */
const eastAsianText = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/**
 * @param text - Draft query text.
 * @returns Whether whole-word matching applies to the query.
 */
export function isWholeWordSearchAvailable(text: string): boolean {
  return !eastAsianText.test(text);
}

/**
 * Resolves the engine options for the session drafts.
 *
 * @param state - Session state.
 * @returns Matching options.
 */
function readSearchOptions(state: SearchDraft): SearchOptions {
  return {
    caseSensitive: state.caseSensitive,
    wholeWord: state.wholeWord && isWholeWordSearchAvailable(state.findText),
    ignoreWidth: state.ignoreWidth
  };
}

/**
 * Resolves the range the drafts limit the search to.
 *
 * @param state - Session state.
 * @returns Limiting range, or undefined for the whole scope.
 */
function readSearchLimit(state: SearchDraft): SearchRange | undefined {
  return state.inSelection && state.scopeRange !== null ? state.scopeRange : undefined;
}

/**
 * Checks whether the committed engine query already matches the session drafts.
 *
 * @param snapshot - Engine search snapshot.
 * @param state - Session state.
 * @returns Whether no recommit is needed.
 */
export function isSearchDraftCommitted(
  snapshot: SearchSnapshot,
  state: SearchDraft
): boolean {
  const options = readSearchOptions(state);
  const query = snapshot.query;
  return query !== null
    && snapshot.limited === (readSearchLimit(state) !== undefined)
    && query.text === state.findText
    && query.options.caseSensitive === options.caseSensitive
    && query.options.wholeWord === options.wholeWord
    && query.options.ignoreWidth === options.ignoreWidth;
}

/**
 * Commits the draft query when it differs from the active one.
 *
 * @param editor - Searched editor.
 * @param state - Session state.
 * @returns Whether a non-empty query is active.
 */
export function commitSearchDraft(editor: QuireEditor, state: SearchDraft): boolean {
  if (state.findText.length === 0) {
    editor.commands.clearSearch();
    return false;
  }
  if (!isSearchDraftCommitted(getSearchSnapshot(editor.state.pm), state)) {
    editor.commands.setSearchQuery(state.findText, readSearchOptions(state), readSearchLimit(state));
  }
  return true;
}
