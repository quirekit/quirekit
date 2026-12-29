import { EditorSelection } from "@quirekit/cm-state";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { MdEditorPanel, MdEditorPanelContext, MdEditorPanelLayout } from "./types";

/** @param panels - Installed document panels. @returns Assistant first without changing host order or the default panel. */
export function mdPanelButtons<T extends Pick<MdEditorPanel, "id">>(panels: readonly T[] | undefined): readonly T[] {
  if (!panels?.length) return [];
  return panels.slice().sort((a, b) => Number(b.id === "quirekit.ai") - Number(a.id === "quirekit.ai"));
}

/**
 * @param editor - Source editor whose document can change without a remount.
 * @param panel - Placement options declared by this panel.
 * @param active - Whether this exact presentation still controls the visible frame.
 * @param close - Hide its frame, keeping the panel's draft.
 * @param setLayout - Apply an allowed placement.
 * @returns Actions usable by the mounted panel only within its document and while open.
 */
export function mdPanelActions(editor: MsfeEditor, panel: Pick<MdEditorPanel, "layouts">, active: () => boolean,
  close: () => void, setLayout: (layout: MdEditorPanelLayout) => void): Pick<MdEditorPanelContext, "close" | "setLayout" | "reveal"> {
  const scope = editor.documentScope;
  // An asynchronous callback can arrive between a synchronous document replacement and the view's next render.
  const current = () => !scope.disposed && scope === editor.documentScope && active();
  return {
    close() { if (current()) close(); },
    setLayout(layout) { if (current() && (layout === "side" || panel.layouts?.includes(layout))) setLayout(layout); },
    reveal({ from, to }) {
      if (!current() || !Number.isInteger(from) || !Number.isInteger(to) ||
        Math.min(from, to) < 0 || Math.max(from, to) > editor.state.doc.length) return;
      editor.setSelection(EditorSelection.single(from, to));
      if (current()) editor.scrollTo(from);
    },
  };
}
