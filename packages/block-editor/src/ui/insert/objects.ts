import { openDataView, type DataViewOptions } from "@quirekit/extension-data-view";
import { openTextDiagram, type TextDiagramOptions } from "@quirekit/extension-text-diagram";
import { openFlowchart, type FlowchartOptions } from "@quirekit/extension-flowchart";
import { openMindMap, type MindMapOptions } from "@quirekit/extension-mind-map";
import { openWhiteboard, type WhiteboardOptions } from "@quirekit/extension-whiteboard";
import type { Editor, Range } from "@quirekit/core";

/**
 * Insertion and activation must honor the same per-session dialog adapter, including explicit opt-outs.
 * @param editor - Document owning the configured extensions.
 * @param id - Embedded object type.
 * @param range - Optional position captured before opening a task.
 * @param position - Existing source position for explicit object edits.
 * @returns Whether the host opened an editor.
 */
export function insertBlockObject(editor: Editor, id: string, range?: Range, position?: number): boolean {
  const options = editor.extensions.find(extension => extension.name === id)?.options;
  switch (id) {
    case "dataView": return openDataView(editor, (options as DataViewOptions | undefined)?.open ?? null, position, range);
    case "textDiagram": return openTextDiagram(editor, (options as TextDiagramOptions | undefined)?.open ?? null, position, range);
    case "flowchart": return openFlowchart(editor, (options as FlowchartOptions | undefined)?.open ?? null, position, range);
    case "mindMap": return openMindMap(editor, (options as MindMapOptions | undefined)?.open ?? null, position, range);
    case "whiteboard": return openWhiteboard(editor, (options as WhiteboardOptions | undefined)?.open ?? null, position, range);
    default: return false;
  }
}
