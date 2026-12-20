import { mindEditorTranslator } from "../locale/resolve";
import type { MindEditorTranslate } from "../locale/types";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { MindMapEditorState, MindMapPointerMode } from "@quirekit/mind-map-simple";
import { mindEditorActionIcons } from "./icons";
import { mindEditorAnnotateEntries, mindEditorMoreTopicItems, mindEditorViewItems } from "./menus";

/** Presentation inputs that are not part of the editor state. */
export interface MindEditorToolbarOptions {
  /** Visible workspace panel. */ readonly panel?: string | null;
  /** Whether the navigation overview is shown. */ readonly overviewOpen?: boolean;
  /** What dragging empty canvas does. */ readonly pointerMode?: MindMapPointerMode;
  /** Whether buttons show text beside their icons; narrow toolbars keep icons only. */ readonly labels?: boolean;
}

/**
 * Builds the main toolbar in the order users work: add topics, relate them, enrich one topic,
 * then shape the whole map and move around it. Frequent actions are visible buttons; only file
 * tasks, rarer topic kinds, the map structure and view options sit behind menus.
 * @param state - Relevant selection/history state. @param ready - Mount availability.
 * @param t - Scoped workspace translator. @param options - Panel, overview, pointer mode and label presentation.
 * @returns Toolbar entries for the shared Toolbar.
 */
export function mindEditorToolbar(state: MindMapEditorState, ready: boolean, t: MindEditorTranslate = mindEditorTranslator(),
  options: MindEditorToolbarOptions = {}): readonly QuireKitToolbarEntry[] {
  const { panel = null, overviewOpen = false, pointerMode = "pan", labels = true } = options;
  const unavailable = !ready || state.busy || state.composing, disabled = unavailable || state.readOnly;
  const selected = disabled || state.selectedCount !== 1;
  const blocked = !ready || state.busy ? t("processing") : state.composing ? t("finishInput") : state.readOnly ? t("readOnlyReason") : undefined;
  const layouts = { "mind-map": t("mindMap"), "logical-right": t("logicalRight"), "logical-left": t("logicalLeft"), organization: t("organization"), timeline: t("timeline") } as const;
  const overlayProps = { width: "280px" };
  /** @param value - Visible label. @returns Text only while labels fit. */
  const text = (value: string) => labels ? { text: value } : {};
  const annotate = mindEditorAnnotateEntries(state, ready, t, labels);
  /** @param value - Separator identity. @returns Group divider. */
  const separator = (value: string): QuireKitToolbarEntry => ({ value, label: "", kind: "separator" });
  return [
    // File menu and history match the other QuireKit editors: icon only, names and shortcuts in tooltips.
    { value: "file-menu", label: t("fileMenu"), icon: "menu", kind: "menu", trigger: "disclosure", indicator: false, disabled: unavailable, items: [
      { value: "templates", label: t("fromTemplate"), icon: "layoutDashboard", disabled },
      { value: "import", label: t("importMenu"), icon: "fileInput", disabled },
      { value: "file-export", label: "", kind: "separator" },
      { value: "export", label: t("export"), icon: "fileOutput", kind: "submenu", children: [
        { value: "export-pdf", label: t("exportPdf"), fileKind: "pdf", suffix: ".pdf" },
        { value: "export-png", label: t("exportPng"), description: t("wholeMap"), fileKind: "image", suffix: ".png" },
        { value: "export-svg", label: t("exportSvg"), description: t("wholeMap"), fileKind: "image", suffix: ".svg" },
        { value: "export-json", label: t("exportJson"), fileKind: "code", suffix: ".json" },
        { value: "export-xmind", label: t("exportXmind"), fileKind: "archive", suffix: ".xmind" },
        { value: "export-markdown", label: t("exportMarkdown"), fileKind: "markdown", suffix: ".md" },
        { value: "export-outline", label: t("exportOutline"), fileKind: "text", suffix: ".txt" },
      ] },
      { value: "print", label: t("printMap"), icon: "printer" },
    ] },
    separator("files-separator"),
    { value: "history", label: t("history"), kind: "group", children: [
      { value: "undo", label: t("undo"), icon: "undo", disabled: disabled || !state.canUndo, tooltip: t("undoHint") },
      { value: "redo", label: t("redo"), icon: "redo", disabled: disabled || !state.canRedo, tooltip: t("redoHint") },
    ] },
    separator("history-separator"),
    { value: "add-sibling", label: t("addSibling"), icon: mindEditorActionIcons["add-sibling"], ...text(t("siblingShort")), disabled: selected || state.selectedIsRoot,
      tooltip: t("addSiblingHint"), ...(selected || state.selectedIsRoot ? { disabledReason: blocked ?? (state.selectedIsRoot ? t("rootNoSibling") : t("selectOne")) } : {}) },
    // The subtopic button carries the rarer topic kinds in its own disclosure, so they read as one group.
    { value: "add-child", label: t("addChild"), icon: mindEditorActionIcons["add-child"], ...text(t("child")), kind: "split", disabled,
      actionDisabled: selected, actionTooltip: t("addChildHint"), disclosureLabel: t("moreTopics"), overlayProps,
      ...(selected ? { disabledReason: blocked ?? t("selectOne") } : {}), items: mindEditorMoreTopicItems(state, ready, t) },
    separator("topics-separator"),
    ...annotate.relations,
    separator("relations-separator"),
    ...annotate.content,
    separator("content-separator"),
    { value: "format", label: t("formatTopic"), icon: "mindStyle", ...text(t("styleShort")), kind: "toggle", pressed: panel === "format", disabled: unavailable, tooltip: t("formatHint") },
    { value: "layout", label: t("layout"), icon: "mindLayout", ...text(t("structureShort")), kind: "menu", trigger: "disclosure", disabled,
      tooltip: t("layoutHint", { layout: layouts[state.layout] }), overlayProps, items: [
        { value: "layout-options", label: "", kind: "radio-group", selectedValue: `layout:${state.layout}`,
          children: Object.entries(layouts).map(([value, label]) => ({ value: `layout:${value}`, label, closeOnSelect: true })) },
      ] },
    separator("pointer-separator"),
    { value: "pointer:marquee", label: t("pointerSelect"), icon: "marqueeSelect", ...text(t("pointerSelect")), kind: "toggle", pressed: pointerMode === "select" && !state.readOnly, disabled, tooltip: t("pointerSelectHint") },
    separator("view-separator"),
    { value: "find", label: t("find"), icon: "search", ...text(t("findShort")), disabled: unavailable, shortcut: ["Ctrl/⌘", "F"] },
    { value: "view", label: t("view"), icon: "eye", ...text(t("view")), kind: "menu", trigger: "disclosure", disabled: unavailable, overlayProps,
      items: mindEditorViewItems(state, ready, t, overviewOpen) },
  ];
}

/** @param state - Viewport state. @param ready - Mount availability. @param t - Scoped workspace translator. @returns Navigation Toolbar entries. */
export function mindEditorViewportToolbar(state: MindMapEditorState, ready: boolean, t: MindEditorTranslate = mindEditorTranslator()): readonly QuireKitToolbarEntry[] {
  const disabled = !ready || state.busy || state.composing;
  return [
    { value: "zoom-out", label: t("zoomOut"), icon: "zoomOut", disabled: disabled || state.scale <= 0.1 },
    { value: "zoom-reset", label: t("zoomReset"), text: `${Math.round(state.scale * 100)}%`, disabled },
    { value: "zoom-in", label: t("zoomIn"), icon: "zoomIn", disabled: disabled || state.scale >= 3 },
    { value: "zoom-separator", label: "", kind: "separator" },
    { value: "center", label: t("center"), icon: "scan", disabled },
    { value: "fit", label: t("fit"), icon: "maximize", disabled },
  ];
}
