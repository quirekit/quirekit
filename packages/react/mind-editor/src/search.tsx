import { useEffect, useLayoutEffect, useMemo, useReducer } from "react";
import { EditorUIFloatingPanel, EditorUISearchPanel } from "@quirekit/editor-ui-react";
import { QuireButton, QuireCheckbox } from "@quirekit/ui-react";
import type { MindMapEditor, MindMapEditorState } from "@quirekit/mind-map-simple";
import { createMindSearch, createMindSearchState, mindSearchFeedback, mindSearchFieldName, mindSearchLabels, mindSearchResults, mindSearchScopes,
  mindSearchShortcut, mindSearchInsets, openMindSearch, type MindEditorTranslate, type MindPanelTarget, type MindSearchScope } from "@quirekit/mind-editor/controls";

/** Inputs of the find bar in one React workspace. */
export interface MindSearchBarProps {
  /** @param open - Whether the bar owns focus after a toolbar command. */ onOpenChange: (open: boolean) => void;
  /** Current engine, or null while loading. */ engine: MindMapEditor | null | undefined;
  /** Live editor state. */ state: MindMapEditorState | null | undefined;
  /** Source revision; a change refreshes committed matches. */ revision: number;
  /** Workspace language. */ locale: string;
  /** Workspace translator. */ t: MindEditorTranslate;
  /** Positioned workspace root owning the card. */ root: HTMLElement | null;
  /** Canvas the card stays inside. */ viewport: HTMLElement | null;
  /** Increments whenever the toolbar or a shortcut opens the bar. */ request: { readonly ticket: number; readonly mode: "find" | "replace" };
  /** @param target - Topic panel request, such as a note match. */ showPanel: (target: MindPanelTarget) => void;
  /** @param reason - Editor failure. */ report: (reason: unknown) => void;
}

/** @param props - Workspace editor and services. @returns The floating find and replace bar, mounted while open. */
export function MindSearchBar(props: MindSearchBarProps) {
  const { engine, state: editorState, t, locale } = props;
  const state = useMemo(createMindSearchState, [engine]);
  useLayoutEffect(() => props.onOpenChange(state.open), [props.onOpenChange, state.open]);
  const [, refresh] = useReducer((value: number) => value + 1, 0);
  const search = useMemo(() => createMindSearch(state, {
    editor: () => engine ?? null,
    openNote: (topicId, start, end, focus) => props.showPanel({ name: "details", request: { field: "note", topicId, range: { start, end }, focus } }),
    report: props.report,
    insets: () => mindSearchInsets(props.viewport, props.root),
  }), [state, engine, props.root, props.viewport, props.report, props.showPanel]);
  /** @param work - Bar command. @returns Its completion, followed by a render of the new state. */
  const run = (work: Promise<void>) => void work.finally(refresh);
  useLayoutEffect(() => {
    if (!props.request.ticket || !engine || !editorState) return;
    const { selectedId, selectedCount, readOnly } = editorState;
    openMindSearch(state, props.request.mode, selectedCount === 1 ? selectedId : null, readOnly);
    refresh();
  }, [props.request]);
  useEffect(() => { run(search.refresh()); }, [props.revision, search]);
  // A menu that opened the bar restores its own focus after the bar mounts.
  useEffect(() => {
    if (!state.open) return;
    const frame = requestAnimationFrame(() => {
      const input = props.root?.querySelector<HTMLInputElement>(".qk-mind-search input[type=text]");
      if (input && document.activeElement !== input) { input.focus({ preventScroll: true }); input.select(); }
    });
    return () => cancelAnimationFrame(frame);
  }, [state.focusRequest, state.open, props.root]);
  useLayoutEffect(() => {
    const root = props.root;
    if (!root || !engine) return;
    /** @param event - Key press anywhere in the workspace, including the bar. */
    function keydown(event: KeyboardEvent) {
      const live = engine!.getState(), intent = mindSearchShortcut(event, live.composing);
      if (!intent) return;
      event.preventDefault(); event.stopPropagation();
      if (intent === "find" || intent === "replace" || !state.open) {
        openMindSearch(state, intent === "replace" ? "replace" : "find", live.selectedCount === 1 ? live.selectedId : null, live.readOnly);
        refresh();
      } else if (state.findText) run(search.select({ kind: intent }));
    }
    root.addEventListener("keydown", keydown, true);
    return () => root.removeEventListener("keydown", keydown, true);
  }, [props.root, engine, search]);
  useEffect(() => () => { void engine?.clearMatches().catch(() => undefined); }, [engine]);
  if (!state.open || !engine || !editorState || !props.root) return null;
  const feedback = mindSearchFeedback(state, locale, t);
  /** @param scope - Optional field. @param checked - Whether it is searched. */
  function setScope(scope: MindSearchScope, checked: boolean) {
    run(search.setScope(scope, checked));
  }
  const locked = editorState.busy || editorState.composing;
  return <EditorUIFloatingPanel root={props.root} viewport={props.viewport} open title={t("findReplace")} closeLabel={t("closeFindReplace")}
    className="qk-mind-search-card" onClose={() => run(search.close())}>
      <EditorUISearchPanel labels={mindSearchLabels(locale, t)} state={state} editable={!editorState.readOnly} status={feedback.status} notice={feedback.notice}
        committed={feedback.committed} wholeWordAvailable={feedback.wholeWordAvailable} ignoreWidthAvailable={false} inSelectionAvailable={!!state.branch}
        replaceDisabled={locked} replaceAllDisabled={locked} results={mindSearchResults(state, t)} legacyClassPrefix="qk-mind-search"
        onChange={draft => { Object.assign(state, draft); refresh(); }} onOptionChange={() => run(search.recommit())}
        onSelect={command => run(search.select(command))} onReplaceAll={() => run(search.replaceAll())}
        extraOptions={<>
          <div className="qk-mind-search__scopes" role="group" aria-label={t("searchScope")}>
            <span className="qk-mind-search__scope-title">{t("searchScope")}</span>
            {mindSearchScopes.map(scope => <QuireCheckbox key={scope} size="sm" label={mindSearchFieldName(scope, t)}
              checked={state.scopes.includes(scope)} onCheckedChange={checked => setScope(scope, checked === true)}/>)}
          </div>
          {feedback.elsewhere.length > 0 && <div className="qk-mind-search__elsewhere">
            {feedback.elsewhere.map(hint => <QuireButton key={hint.scope} size="xs" variant="soft" color="neutral" onClick={() => setScope(hint.scope, true)}>{hint.label}</QuireButton>)}
          </div>}
        </>}/>
  </EditorUIFloatingPanel>;
}
