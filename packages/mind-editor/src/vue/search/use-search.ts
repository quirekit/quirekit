import { reactive, watch, type Ref } from "vue";
import type { MindMapEditor, MindMapEditorState } from "@quirekit/mind-map-simple";
import { createMindSearch, createMindSearchState, mindSearchInsets, openMindSearch } from "../../ui/search";
import type { MindPanelTarget } from "../../ui/details/types";

/** Workspace services the find bar uses. */
export interface MindSearchWorkspace {
  /** Current editor. */ readonly editor: Readonly<Ref<MindMapEditor | null | undefined>>;
  /** Live editor state. */ readonly state: MindMapEditorState;
  /** Increments with every source change. */ readonly version: Ref<number>;
  /** Topic panel shown beside the canvas. */ readonly panel: Ref<MindPanelTarget | null>;
  /** @param reason - Editor failure. */ report(reason: unknown): void;
  /** Workspace root holding the bar. */ readonly root: Readonly<Ref<HTMLElement | undefined>>;
  /** Canvas the bar floats over. */ readonly canvas: Readonly<Ref<HTMLElement | undefined>>;
}

/**
 * Find bar state and commands for one Vue workspace.
 * @param workspace - Editor, state and topic panel of the workspace.
 * @returns Reactive bar state, its commands and the open action used by the toolbar and shortcuts.
 */
export function useMindEditorSearch(workspace: MindSearchWorkspace) {
  const state = reactive(createMindSearchState());
  const search = createMindSearch(state, {
    editor: () => workspace.editor.value ?? null,
    openNote(topicId, start, end, focus) {
      workspace.panel.value = { name: "details", request: { field: "note", topicId, range: { start, end }, focus } };
    },
    report: workspace.report,
    insets: () => mindSearchInsets(workspace.canvas.value, workspace.root.value),
  });
  watch(workspace.version, () => { void search.refresh(); });
  watch(workspace.editor, () => { if (state.open) void search.close(); });
  return {
    state, search,
    /** @param mode - Find, or replace when the map is editable. */
    open(mode: "find" | "replace" = "find"): void {
      const { selectedId, selectedCount, readOnly } = workspace.state;
      openMindSearch(state, mode, selectedCount === 1 ? selectedId : null, readOnly);
    },
  };
}
