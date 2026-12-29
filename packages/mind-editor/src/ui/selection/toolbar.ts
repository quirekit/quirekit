import { mindEditorTranslator } from "../../locale/resolve";
import type { MindEditorTranslate } from "../../locale/types";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { MindMapEditorState } from "@quirekit/mind-map-simple";
import { mindEditorAnnotateEntries } from "../menus";
import { mindEditorStructureItem } from "../structure";

/**
 * Floating toolbar shown beside the selected topics: everything that acts on the selection —
 * relating topics, enriching one topic, its style and folding its branch — without a trip to
 * the main toolbar. Icons only, with names in tooltips; folding appears only when it applies.
 * @param state - Selection state. @param ready - Mount availability. @param t - Scoped translator.
 * @param _panel - Visible workspace panel; the style button opens its own picker.
 * @returns Toolbar entries for the shared Toolbar.
 */
export function mindEditorSelectionToolbar(state: MindMapEditorState, ready: boolean, t: MindEditorTranslate = mindEditorTranslator(),
  _panel: string | null = null): readonly QuireKitToolbarEntry[] {
  const annotate = mindEditorAnnotateEntries(state, ready, t, false);
  const fold = (["expand-selected", "collapse-selected"] as const).map((value): QuireKitToolbarEntry => {
    const item = mindEditorStructureItem(value, state, ready, t);
    return { value, label: item.label, ...(item.icon ? { icon: item.icon } : {}), hidden: !!item.disabled };
  });
  return [
    ...annotate.relations,
    { value: "selection-relations-separator", label: "", kind: "separator" },
    ...annotate.content,
    { value: "selection-content-separator", label: "", kind: "separator" },
    // Not disabled while a style command runs: a disabled entry closes its open picker.
    { value: "format", label: t("formatTopic"), icon: "mindStyle", kind: "disclosure", indicator: false, contentRenderer: "quickStyle", contentPadding: "none",
      overlayProps: { width: "auto" }, disabled: !ready || state.composing || state.readOnly, tooltip: t("quickStyleHint") },
    ...(fold.some(item => !item.hidden) ? [{ value: "selection-fold-separator", label: "", kind: "separator" } as QuireKitToolbarEntry, ...fold] : []),
  ];
}

/**
 * Floating toolbar shown beside a selected relation, summary or boundary: edit its caption in place,
 * open its color and caption settings, or delete it.
 * @param state - Selection and permission state. @param ready - Mount availability. @param t - Scoped translator.
 * @returns Toolbar entries for the shared Toolbar.
 */
export function mindEditorAnnotationSelectionToolbar(state: MindMapEditorState, ready: boolean,
  t: MindEditorTranslate = mindEditorTranslator()): readonly QuireKitToolbarEntry[] {
  const disabled = !ready || state.busy || state.composing || state.readOnly;
  return [
    { value: "annotation-caption", label: t("editCaption"), icon: "textCursor", disabled },
    { value: "annotation-properties", label: t("annotationProperties"), icon: "mindStyle", disabled },
    { value: "annotation-separator", label: "", kind: "separator" },
    { value: "annotation-delete", label: t("removeAnnotation"), icon: "trash", shortcut: ["Delete"], disabled },
  ];
}
