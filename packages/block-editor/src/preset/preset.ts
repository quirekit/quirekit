import { openBlockDataView } from "../data-view/open";
import { openBlockTextDiagramDialog } from "../text-diagram/open";
import { openBlockMindMapDialog } from "../mind-map/open";
import { openBlockFlowchartDialog } from "../flowchart/open";
import { blockWhiteboardHost, renameBlockWhiteboard, mountWhiteboardActions } from "../whiteboard/open";
import type { BlockEditorPresetOptions } from "./types";
import { createBlockDocumentPreset } from "./document";

/**
 * Supplies the standalone dialogs to the shared document profile.
 * @param options - Explicit opt-outs and host-specific dialog bindings win over the defaults.
 * @returns Document extensions for the standalone UI.
 */
export function createBlockEditorPreset(options: BlockEditorPresetOptions = {}) {
  return createBlockDocumentPreset(options, {
    dataView: {open:openBlockDataView}, textDiagram: {open:openBlockTextDiagramDialog},
    mindMap: {open:openBlockMindMapDialog}, flowchart: {open:openBlockFlowchartDialog},
    whiteboard: {
      ...blockWhiteboardHost(options.whiteboardExtensions), rename: renameBlockWhiteboard, mountActions: mountWhiteboardActions
    }
  });
}
