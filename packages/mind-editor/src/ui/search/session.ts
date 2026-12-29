import { findMindMapMatches, mindMapAnnotationTopics, replaceMindMapMatches, type MindMapDocument, type MindMapSearchMatch, type MindMapSearchQuery } from "@quirekit/mind-map";
import type { EditorUISearchCommand } from "@quirekit/editor-ui/controls";
import type { MindSearchHost, MindSearchScope, MindSearchState } from "./types";

/** Optional fields in the order the bar lists them. */
export const mindSearchScopes: readonly MindSearchScope[] = Object.freeze(["labels", "note", "link", "relation", "group"]);

/** @returns A closed find bar searching topic text only. */
export function createMindSearchState(): MindSearchState {
  return { open: false, mode: "find", findText: "", replaceText: "", caseSensitive: false, wholeWord: false, ignoreWidth: false, inSelection: false,
    focusRequest: 0, scopes: [], branch: null, query: null, source: null, matches: [], elsewhere: {}, active: -1, generation: 0, outcome: null };
}

/** @param state - Drafts. @returns The query they describe. */
function draftQuery(state: MindSearchState): MindMapSearchQuery {
  return { text: state.findText, caseSensitive: state.caseSensitive, wholeWord: state.wholeWord, fields: ["text", ...state.scopes],
    ...(state.inSelection && state.branch ? { branch: state.branch } : {}) };
}

/** @param state - Drafts and committed search. @returns Whether the shown matches belong to the drafts. */
export function mindSearchCommitted(state: MindSearchState): boolean {
  const query = state.query, draft = draftQuery(state);
  return !!query && query.text === draft.text && query.caseSensitive === draft.caseSensitive && query.wholeWord === draft.wholeWord
    && query.branch === draft.branch && query.fields!.join() === draft.fields!.join();
}

/**
 * Opens the bar, capturing the selected topic as the branch it can be limited to.
 * @param state - Bar state. @param mode - Requested mode; read-only maps only find. @param selected - Selected topic, if exactly one.
 * @param readOnly - Whether replacing is unavailable.
 */
export function openMindSearch(state: MindSearchState, mode: "find" | "replace", selected: string | null, readOnly: boolean): void {
  if (!state.open) { state.branch = selected; if (!selected) state.inSelection = false; }
  state.open = true; state.mode = readOnly ? "find" : mode; state.focusRequest++;
}

/** @param document - Searched map. @param match - One match. @returns Topics that show it on the canvas. */
function matchTopics(document: MindMapDocument, match: MindMapSearchMatch): readonly string[] {
  if (match.field !== "relation" && match.field !== "group") return [match.owner];
  const annotation = document.annotations?.find(item => item.id === match.owner);
  return annotation ? mindMapAnnotationTopics(annotation) : [];
}

/**
 * Find bar operations over the workspace's editor.
 * @param state - Reactive bar state. @param host - Workspace services.
 * @returns Commands for the bar, its shortcuts and source changes.
 */
export function createMindSearch(state: MindSearchState, host: MindSearchHost) {
  /** @param source - Current map. @param keep - Match position to keep. @returns Whether a query was found in it. */
  function run(source: MindMapDocument, keep = -1): void {
    const query = draftQuery(state), result = findMindMapMatches(source, query);
    Object.assign(state, { query, source, matches: result.matches, elsewhere: result.elsewhere, active: Math.min(keep, result.matches.length - 1), generation: state.generation + 1 });
  }
  /** @returns Whether the drafts are committed against the current map. */
  function commit(): boolean {
    if (mindSearchCommitted(state)) return true;
    const source = host.editor()?.captureDraft();
    if (!source) return false;
    state.outcome = null; run(source); return true;
  }
  /** @param focus - Whether a note match takes focus. @param reveal - Whether the current match moves into view. @returns Presentation completion. */
  async function present(focus = false, reveal = true): Promise<void> {
    const editor = host.editor(), source = state.source;
    if (!editor || !source) return;
    const ids = [...new Set(state.matches.flatMap(match => matchTopics(source, match)))], match = state.matches[state.active];
    const topic = match && match.field !== "relation" && match.field !== "group" ? match.owner : null;
    await editor.showMatches(ids, topic, reveal, host.insets?.());
    if (!match || !reveal) return;
    if (!topic) editor.selectAnnotation(match.owner);
    else if (match.field === "note" && !editor.getState().readOnly) host.openNote(match.owner, match.start, match.end, focus);
  }
  /** @param next - New map from the replacement. @param keep - Match position to keep. @returns Completion of the one undo step. */
  async function publish(next: MindMapDocument, keep: number): Promise<void> {
    const editor = host.editor();
    if (!editor) return;
    await editor.replaceDocument(next);
    run(editor.captureDraft() ?? next, keep);
  }
  /** @returns Completion of re-running a committed search after an option or scope changed. */
  async function recommit(): Promise<void> {
    if (!state.query) return;
    const source = host.editor()?.captureDraft();
    if (!source) return;
    state.outcome = null; run(source); await present(false, false).catch(host.report);
  }
  return {
    /** @param command - Navigation, a result row or replacing the current match. @returns Completion, with failures reported. */
    async select(command: EditorUISearchCommand): Promise<void> {
      try {
        const fresh = !mindSearchCommitted(state);
        if (!commit() || !state.matches.length) return;
        const count = state.matches.length;
        if (command.kind === "replace") {
          if (fresh || state.active < 0) { state.active = 0; return present(); }
          const result = replaceMindMapMatches(state.source!, state.query!, state.replaceText, state.active);
          state.outcome = { replaced: result.replaced, skipped: result.skipped };
          if (result.replaced) await publish(result.document, state.active); else state.active = (state.active + 1) % count;
          if (state.active < 0 && state.matches.length) state.active = 0;
          return present();
        }
        state.outcome = null;
        state.active = command.kind === "index" ? command.index : command.kind === "next"
          ? (state.active + 1) % count : state.active < 0 ? count - 1 : (state.active - 1 + count) % count;
        await present(command.kind === "index");
      } catch (reason) { host.report(reason); }
    },
    /** @returns Completion of replacing every match as one undo step. */
    async replaceAll(): Promise<void> {
      try {
        if (!commit() || !state.matches.length) return;
        const result = replaceMindMapMatches(state.source!, state.query!, state.replaceText);
        if (result.replaced) await publish(result.document, -1);
        state.outcome = { replaced: result.replaced, skipped: result.skipped };
        await present(false, false);
      } catch (reason) { host.report(reason); }
    },
    recommit,
    /** @param scope - Optional field. @param checked - Include the field.
     * @returns Refreshed matches in canonical field order. */
    setScope(scope: MindSearchScope, checked: boolean): Promise<void> {
      state.scopes = mindSearchScopes.filter(field => field === scope ? checked : state.scopes.includes(field));
      return recommit();
    },
    /** @returns Completion of refreshing matches after the map changed elsewhere, without moving the view. */
    async refresh(): Promise<void> {
      if (!state.open || !state.query || !mindSearchCommitted(state)) return;
      // A change reported while its edit is still settling, such as undo, has no capturable source yet.
      let source = host.editor()?.captureDraft();
      for (let tries = 0; !source && tries < 50 && state.open && host.editor()?.getState().composing === false; tries++) {
        await new Promise(resolve => setTimeout(resolve, 20));
        source = host.editor()?.captureDraft();
      }
      // The change the bar made itself, such as replace all, keeps its outcome on the bar.
      if (!source || !state.open || (state.source && JSON.stringify(source) === JSON.stringify(state.source))) return;
      state.outcome = null; run(source, state.active); await present(false, false).catch(host.report);
    },
    /** @returns Completion of closing the bar, folding opened branches and returning focus to the canvas. */
    async close(): Promise<void> {
      state.open = false; state.outcome = null; state.query = null; state.matches = []; state.active = -1;
      const editor = host.editor();
      try { await editor?.clearMatches(); if (editor && !editor.getState().composing) editor.focus(); } catch (reason) { host.report(reason); }
    },
  };
}
