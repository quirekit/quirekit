import { createClassicSearchDraft, mapClassicSearchRange, openClassicSearchDraft, resetClassicSearchReveal,
  selectClassicSearchMatch } from "@quirekit/classic-editor/shared";
import { useEffect, useState } from "react";
import { useEditorState, type Editor } from "@quirekit/core-react";
import { commitSearchDraft, getSearchPluginState, getSearchSnapshot, isSearchDraftCommitted,
  isWholeWordSearchAvailable, readSearchMatchSnippet } from "@quirekit/extension-search";
import { documentSearchFeedback, documentSearchLabels, documentSearchText, EditorToolDialog,
  EditorUISearchPanel, resolveEditorUISearchShortcut } from "@quirekit/editor-ui-react";

/** @param editor - Active document. @returns Current search summary only while the panel is mounted. */
function readSearch(editor: Editor) {
  return getSearchSnapshot(editor.state.pm);
}

/**
 * @param props - Mounted document and host permission.
 * @returns Shared find/replace panel with a bottom sheet on narrow displays.
 */
function SearchPanel({editor, state, setState, en, close, disabled}: {
  editor: Editor; state: ReturnType<typeof createClassicSearchDraft>;
  setState: React.Dispatch<React.SetStateAction<ReturnType<typeof createClassicSearchDraft>>>; en: boolean; close: () => void; disabled: boolean;
}) {
  const locale = en ? "en" : "zh-CN";
  const snapshot = useEditorState(editor, readSearch);
  useEffect(() => {
    const mapScope = ({transaction}: {transaction:Parameters<typeof mapClassicSearchRange>[1]}) => {
      if (!transaction.docChanged) return;
      setState(last => last.scopeRange ? {...last,scopeRange:mapClassicSearchRange(last.scopeRange,transaction)} : last);
    };
    editor.on("transaction",mapScope);
    return () => {
      editor.off("transaction",mapScope);
      if (!editor.isDestroyed) editor.commands.clearSearch();
    };
  }, [editor,setState]);
  if (!snapshot) return null;
  const committed = isSearchDraftCommitted(snapshot, state);
  const editable = !disabled && editor.isEditable;
  return <EditorToolDialog show title={documentSearchText.title[locale]} locale={locale} onClose={close} maskClosable>
    <EditorUISearchPanel {...documentSearchFeedback(locale, snapshot, committed)} labels={documentSearchLabels(locale)}
      state={state} inSelectionAvailable={state.scopeRange !== null} committed={committed} editable={editable} wholeWordAvailable={isWholeWordSearchAvailable(state.findText)}
      results={{...snapshot, read:(index, radius) => {
        const match = getSearchPluginState(editor.state.pm).matches[index];
        return match && readSearchMatchSnippet(editor.state.pm.doc, match, radius);
      }}}
      onChange={next => setState(last => ({...last,...next}))} onOptionChange={draft => {
        if (!editor.isDestroyed && snapshot.query) commitSearchDraft(editor, draft);
      }} onSelect={command => {
        if (!editor.isDestroyed && (command.kind !== "replace" || editable)) selectClassicSearchMatch(editor,state,command);
      }} onReplaceAll={() => {
        if (!editor.isDestroyed && editable && editor.isEditable && commitSearchDraft(editor, state)) {
          editor.commands.replaceAllSearchMatches(state.replaceText);
        }
      }}/>
  </EditorToolDialog>;
}

/**
 * @param editor - Shortcut and query owner.
 * @param en - Use English copy.
 * @param disabled - Whether replacement is prohibited.
 * @returns A ribbon action and its optional search surface.
 */
export function useDocumentSearch(editor: Editor, en: boolean, disabled: boolean) {
  const [state,setState] = useState(createClassicSearchDraft);
  const open = (mode:"find" | "replace") => {
    resetClassicSearchReveal(editor);
    setState(last => openClassicSearchDraft(editor,last,disabled ? "find" : mode));
  };
  useEffect(() => {
    const host = editor.mountedView?.elements.root.parentElement;
    if (!host) return;
    const mac = /Mac|iPhone|iPad/u.test(host.ownerDocument.defaultView?.navigator.platform ?? "");
    const shortcut = (event: KeyboardEvent) => {
      if (event.isComposing || event.defaultPrevented) return;
      const action = resolveEditorUISearchShortcut(event, mac);
      if (action !== "find" && action !== "replace") return;
      event.preventDefault();
      open(action);
    };
    host.addEventListener("keydown", shortcut, true);
    return () => host.removeEventListener("keydown", shortcut, true);
  }, [editor, disabled]);
  return { open: () => open("find"), panel:state.open && <SearchPanel {...{editor,en,state,setState,disabled}}
    close={() => setState(last => ({...last,open:false}))}/> };
}
