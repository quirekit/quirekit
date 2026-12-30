import { v4 as uuidv4 } from "uuid";
import { graphZoom } from "@quirekit/editor-ui/workspace";
import type { MindMapAnchorSide, MindMapAnnotation, MindMapLayout } from "@quirekit/mind-map";
import type { MindMapEditor, MindMapEditorCommand } from "@quirekit/mind-map-simple";
import type { MindEditorTranslate } from "../locale/types";
import { downloadMindMap } from "./download";

/**
 * @param instance - Active editing surface.
 * @param value - Relationship, summary or boundary.
 * @param t - Names for the initial caption.
 * @param signal - Invalidate a deferred target when the source changes.
 * @returns Completion of the atomic annotation command.
 */
async function insertAnnotation(instance: MindMapEditor, value: string, t: MindEditorTranslate, signal: AbortSignal): Promise<void> {
  const state = instance.getState(), kind = value.slice(11);
  if (state.readOnly || state.busy || state.composing || !["relation", "summary", "boundary"].includes(kind)) return;
  let ids = instance.getSelectedTopicIds(), toSide: MindMapAnchorSide | undefined;
  if (!ids.length || kind === "relation" && ids.length > 2) return;
  // One selected topic is the source; the user clicks the target, and the arrow keeps the edge it snapped to.
  if (kind === "relation" && ids.length === 1) {
    const to = await instance.pickRelationTarget();
    if (!to || signal.aborted) return;
    ids = [ids[0]!, to.id]; toSide = to.side;
  }
  const id = `annotation-${uuidv4()}`, labels = { relation: t("relationship"), summary: t("summary"), boundary: t("boundary") };
  const base = { id, text: labels[kind as keyof typeof labels] };
  const item: MindMapAnnotation = kind === "relation" ? { ...base, kind, from: ids[0]!, to: ids[1]!, ...(toSide ? { toSide } : {}) }
    : { ...base, kind: kind as "summary" | "boundary", topicIds: [...ids] };
  await instance.putAnnotation(item);
  // A host replacement may complete while the command is pending; never select in the next editor lifetime.
  // The new object is selected on the canvas, where its floating toolbar offers caption, color and deletion.
  if (!signal.aborted) instance.selectAnnotation(id);
}

/**
 * @param instance - Current native editor.
 * @param value - Toolbar, context or viewport intent.
 * @param t - Workspace translator.
 * @param background - Export surface color.
 * @param owner - Browser document for printing.
 * @param signal - Current document lifetime.
 * @returns Conversion report for export, if the command produces one.
 */
export async function runMindEditorCommand(instance: MindMapEditor, value: string, t: MindEditorTranslate, background: string,
  owner: Document, signal: AbortSignal) {
  if (signal.aborted) return;
  const state = instance.getState(), annotation = state.selectedAnnotation?.id;
  if (state.composing || state.busy) return;
  if (value.startsWith("annotation:")) await insertAnnotation(instance, value, t, signal);
  else if (value === "annotation-delete" && annotation) await instance.removeAnnotation(annotation);
  else if (value === "fit") await instance.fit();
  else if (value === "print") await (await import("../runtime/printing/print")).printMindMap(await instance.exportSvg(), owner, signal);
  else if (value === "center") await instance.center();
  else if (value === "fit-selection") await instance.fitSelection();
  else if (value === "focus-branch" && state.selectedId) { await instance.focusBranch(state.selectedId); await instance.fitSelection(); }
  else if (value === "zoom-in" || value === "zoom-out" || value === "zoom-reset") instance.setZoom(graphZoom(state.scale, value));
  else if (value.startsWith("layout:")) await instance.setLayout(value.slice(7) as MindMapLayout);
  else if (value === "export-qmind" || value === "export-json" || value === "export-svg" || value === "export-png" || value === "export-xmind" || value === "export-markdown" || value === "export-outline" || value === "export-pdf") {
    return downloadMindMap(instance, value.slice(7) as "qmind" | "json" | "svg" | "png" | "xmind" | "markdown" | "outline" | "pdf", background, t);
  } else await instance.execute(value as MindMapEditorCommand);
}
