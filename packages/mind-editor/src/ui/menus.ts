import { mindEditorTranslator } from "../locale/resolve";
import type { MindEditorTranslate } from "../locale/types";
import type { QuireKitMenuEntry, QuireKitToolbarEntry } from "@quirekit/ui";
import type { MindMapEditorState } from "@quirekit/mind-map-simple";
import { mindEditorActionIcons } from "./icons";
import { mindEditorBranchItems, mindEditorStructureItem } from "./structure";

/** @param state - Small command state. @param ready - Mount availability. @param t - Scoped translator. @returns Why authoring is unavailable, if it is. */
function unavailableReason(state: MindMapEditorState, ready: boolean, t: MindEditorTranslate): string | undefined {
  return !ready || state.busy ? t("processing") : state.composing ? t("finishInput") : state.readOnly ? t("readOnlyReason") : undefined;
}

/** @param state - Selection state. @param ready - Mount availability. @param t - Scoped translator. @returns Less frequent topic kinds behind the subtopic button. */
export function mindEditorMoreTopicItems(state: MindMapEditorState, ready: boolean, t: MindEditorTranslate = mindEditorTranslator()): readonly QuireKitMenuEntry[] {
  const disabled = !ready || state.busy || state.composing || state.readOnly;
  return [
    mindEditorStructureItem("add-parent", state, ready, t),
    { value: "add-free", label: t("floatingTopic"), icon: mindEditorActionIcons["add-free"], disabled },
  ];
}

/**
 * Toolbar buttons that relate topics and enrich one topic. They stay visible without a selection
 * so users can see what the map supports; the disabled reason says what to select first.
 * @param state - Selection state. @param ready - Mount availability. @param t - Scoped translator. @param labels - Whether buttons show text.
 * @returns Relationship, summary and boundary, then image, link, note, markers, labels and the whole content panel.
 */
export function mindEditorAnnotateEntries(state: MindMapEditorState, ready: boolean, t: MindEditorTranslate = mindEditorTranslator(), labels = true): {
  readonly relations: readonly QuireKitToolbarEntry[]; readonly content: readonly QuireKitToolbarEntry[];
} {
  const disabled = !ready || state.busy || state.composing || state.readOnly;
  const blocked = unavailableReason(state, ready, t);
  const single = disabled || state.selectedCount !== 1, any = disabled || !state.selectedCount, pair = disabled || state.selectedCount < 1 || state.selectedCount > 2;
  /** @param value - Intent. @param label - Accessible name. @param text - Visible label. @param icon - Glyph. @param off - Unavailable. @param reason - Why unavailable. @returns Entry. */
  const button = (value: string, label: string, text: string, icon: string, off: boolean, reason: string): QuireKitToolbarEntry => ({
    value, label, icon, disabled: off, ...(labels ? { text } : {}), ...(off ? { disabledReason: blocked ?? reason } : {}),
  });
  return {
    relations: [
      { ...button("annotation:relation", t("relationship"), t("relationship"), "mindRelation", pair, t("selectTwo")), tooltip: t("relationHint") },
      button("annotation:summary", t("summary"), t("summary"), "mindSummary", any, t("selectTopics")),
      button("annotation:boundary", t("boundary"), t("boundary"), "mindBoundary", any, t("selectTopics")),
    ],
    content: [
      button("detail:image", t("imageMenu"), t("imageShort"), "image", single, t("selectOne")),
      button("detail:link", t("linkMenu"), t("linkShort"), "link", single, t("selectOne")),
      button("detail:note", t("noteMenu"), t("noteShort"), "stickyNote", single, t("selectOne")),
      button("detail:marker", t("markerMenu"), t("markerShort"), "flag", any, t("selectTopics")),
      button("detail:labels", t("labelsMenu"), t("labelsShort"), "tag", single, t("selectOne")),
      button("details", t("details"), t("detailsShort"), "panelRightOpen", !ready, t("processing")),
    ],
  };
}

/** @param state - Selection and permission state. @param ready - Mount availability. @param t - Scoped workspace translator. @param overviewOpen - Visible navigation overview. @returns Viewing actions separated from layout mutations. */
export function mindEditorViewItems(state: MindMapEditorState, ready: boolean, t: MindEditorTranslate = mindEditorTranslator(), overviewOpen = false): readonly QuireKitMenuEntry[] {
  const unavailable = !ready || state.busy || state.composing;
  return [
    { value: "overview", label: t("overview"), icon: "network", checked: overviewOpen, closeOnSelect: true, disabled: unavailable },
    { value: "fit-selection", label: t("fitSelection"), icon: "scan", disabled: unavailable || !state.selectedCount },
    { value: "focus-branch", label: t("focusBranch"), icon: "listFilter", disabled: unavailable || state.readOnly || state.selectedCount !== 1,
      reason: state.readOnly ? t("readOnlyReason") : state.selectedCount !== 1 ? t("selectOne") : undefined },
    { value: "view-annotations", label: "", kind: "separator" },
    { value: "annotations", label: t("annotationsMenu"), icon: "mindRelation", disabled: unavailable },
    { value: "view-branches", label: "", kind: "separator" },
    ...mindEditorBranchItems(state, ready, t),
  ];
}
