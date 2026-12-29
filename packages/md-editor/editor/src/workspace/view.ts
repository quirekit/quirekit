import { EditorView } from "@quirekit/cm-view";
import { EditorSelection } from "@quirekit/cm-state";
import { sourceInputElement, type MsfeEditor } from "@quirekit/msfe-core";
import type { MdEditorLocale, MdEditorView } from "../types";

/** Both product hosts inherit their color and density variables from the enclosing application. */
export const mdDocumentTheme = {
  typography: { body: { fontSize: "15px", lineHeight: "1.6" } },
  components: { Prose: { blockSpace: "var(--qk-space-surface-compact)", headingSpace: "var(--qk-space-surface)" } },
} as const;

/** Initial selection hides Markdown reveal markers without taking keyboard focus.
 * @param editor - Fresh source editor, before any host selection changes.
 */
export function prepareMdDocument(editor: MsfeEditor): void {
  editor.setSelection(EditorSelection.single(editor.state.doc.length));
}

const views: readonly MdEditorView[] = ["document", "preview", "source", "reading"];

/** @param locale - Current document workspace locale.
 * @returns One ordered set of view choices shared by keyboard switching, compact pickers and desktop segments. */
function viewControls(locale: MdEditorLocale) {
  const en = locale === "en";
  const labels: Record<MdEditorView, string> = en
    ? { document: "Document", preview: "Live preview", source: "Source", reading: "Reading" }
    : { document: "文档视图", preview: "实时预览", source: "源码视图", reading: "阅读视图" };
  return {
    engine: en ? "Export engine" : "导出引擎",
    label: en ? "View" : "视图", settings: en ? "Editor settings" : "编辑器设置",
    readOnly: en ? "Read only" : "只读", properties: en ? "Document properties" : "文档属性",
    items: views.map(value => ({ value, label: labels[value] })),
  };
}

export const mdViewControls = { en: viewControls("en"), "zh-CN": viewControls("zh-CN") } as const;

/**
 * @param event - Native key pressed within the document or its reading view.
 * @param current - Current projection.
 * @param owner - Mounted editor surface. Omit for a standalone shortcut host.
 * @returns Next projection for the switch-view shortcut only.
 */
export function nextMdView(event: KeyboardEvent, current: MdEditorView, owner?: HTMLElement | null): MdEditorView | undefined {
  const mac = /Mac|iPhone|iPad/u.test(navigator.platform);
  if (event.code !== "KeyV" || !event.altKey || event.shiftKey || (mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) || event.isComposing) return;
  // Native paths cross shadow roots and identify the innermost document.
  // Portals can share a component tree without sharing keyboard ownership.
  if (owner && event.composedPath().find(node => (node as Element).classList?.contains("md-editor")) !== owner) return;
  event.preventDefault();
  event.stopPropagation();
  return views[(views.indexOf(current) + 1) % views.length];
}

/**
 * @param editor - Source owner of the committed control.
 * @returns The live input, including the separate touch input outside the rendered document.
 */
export function editorInput(editor: MsfeEditor | null | undefined): HTMLElement | null {
  const view = editor && EditorView.findFromDOM(editor.element);
  return view ? sourceInputElement(view) : null;
}

/**
 * Focus only a projection the host has actually committed. WebKit may return focus
 * to its trigger after a click, but a subsequent user choice must take precedence.
 * @param editor - Live source editor retaining selection and history.
 * @param reader - Mounted reader, or null when returning to the editable view.
 * @returns Cancels the single frame retry on replacement, teardown or another view switch.
 */
export function focusMdProjection(editor: MsfeEditor, reader: HTMLElement | null): () => void {
  const scope = editor.documentScope, doc = editor.element.ownerDocument;
  const before = doc.activeElement, win = doc.defaultView;
  const focus = () => reader ? reader.focus({ preventScroll: true }) : editor.focus();
  focus();
  const frame = win?.requestAnimationFrame(() => {
    if (scope.disposed || !(reader ?? editor.element).isConnected) return;
    const active = doc.activeElement;
    if (active === (reader ?? editorInput(editor))) return;
    if (!active || active === doc.body || active === before) focus();
  });
  return () => { if (frame !== undefined) win?.cancelAnimationFrame(frame); };
}

/**
 * Restore source input only after the closing picker releases its keyboard scope.
 * @param editor - Original native source owner, potentially detached by the host on close.
 */
export function restoreMdInput(editor: MsfeEditor): void {
  editor.element.ownerDocument.defaultView?.requestAnimationFrame(() => {
    if (!editor.scope.disposed && editor.element.isConnected) editor.focus();
  });
}
