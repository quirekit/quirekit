export { commitSearchDraft, isSearchDraftCommitted, isWholeWordSearchAvailable } from "./draft";
export { Search } from "./extension";
export { readSearchMatchSnippet } from "./match/snippet";
export {
  getSearchPluginState,
  getSearchSnapshot,
  searchPluginKey
} from "./plugin/state";
export type {
  SearchCommandMethods,
  SearchDraft,
  SearchExtensionOptions,
  SearchHighlightStyle,
  SearchHost,
  SearchMatch,
  SearchMatchSnippet,
  SearchOptions,
  SearchPluginState,
  SearchQuery,
  SearchRange,
  SearchReplaceAllResult,
  SearchReplaceVerdict,
  SearchScopeSegment,
  SearchSnapshot
} from "./types";
