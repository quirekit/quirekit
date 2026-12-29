import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createEditorFontCatalog, missingFontSettings, resolveEditorFontPage } from "@quirekit/editor-ui/controls";
import type { EditorFontFamily, EditorFontLibrary, EditorFontSource } from "./types";

const none: readonly string[] = [];

/**
 * @param library - Font and settings authority.
 * @param provider - Active remote provider or the local catalog.
 * @param installed - Limit the local view to the user's collection.
 * @param subsets - Optional provider script filters.
 * @returns Observable results and one draft query that cannot mutate active page requests.
 */
export function useFontCatalog<F extends EditorFontFamily>(library: EditorFontLibrary<F>, provider: EditorFontSource | undefined,
  installed: boolean, subsets: readonly string[] = none) {
  const [catalog] = useState(createEditorFontCatalog<F>);
  const [draft, edit] = useState("");
  const state = useSyncExternalStore(catalog.subscribe, catalog.snapshot, catalog.snapshot);
  const settings = provider && library.getSourceSettings?.(provider.id);
  const blocked = missingFontSettings(provider?.settingFields, settings).length > 0;
  const id = provider?.id;
  const last = useRef({ library, id, installed });
  const query = useRef("");
  useEffect(() => {
    const previous = last.current;
    if (previous.library !== library || previous.id !== id || previous.installed !== installed) {
      edit("");
      query.current = "";
    }
    last.current = { library, id, installed };
    if (blocked) catalog.reset();
    else void catalog.search(library, id, query.current, subsets);
    return catalog.invalidate;
  }, [catalog, library, id, installed, subsets, blocked]);
  /** @param query - Submit the active query to the host. */
  function submit(query: string): void {
    if (!blocked) void catalog.search(library, id, query, subsets);
  }
  /** @param value - Filter mounted results immediately. Network providers require explicit submission. */
  function change(value: string): void {
    edit(value);
    query.current = value;
    if (!provider) submit(value);
  }
  const rows = installed ? library.importedFamilies : library.families;
  const result = resolveEditorFontPage(state, provider ? [] : rows);
  return { ...state, ...result, draft, change, submit, blocked, changePage: catalog.changePage };
}
