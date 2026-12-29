import { copyFlowchartSelection, type FlowchartSnapshot } from "@quirekit/flowchart";
import { createTheme } from "@quirekit/ui";
import { createX6FlowchartEditor, type FlowchartEditor } from "@quirekit/flowchart-x6";
import type { FlowEditorOptions } from "../types";
import { flowEditorAppearance } from "../theme/appearance";
/** @param options - Container, source, permission and theme. @returns Initialized shared authoring controller. */
export function createFlowEditor(options: FlowEditorOptions): Promise<FlowchartEditor> {
  const { theme = createTheme(), ...rest } = options;
  return createX6FlowchartEditor({ ...rest, appearance: flowEditorAppearance(theme) });
}

/**
 * @param options - Detached mount and immutable opening document.
 * @param signal - Preview lifetime, invalidated on range change or dialog close.
 * @param ids - Optional selected fragment, never taken from a live selection.
 * @returns An isolated snapshot without touching the visible graph or its undo stack.
 */
export async function renderFlowPreview(options: Pick<FlowEditorOptions, "container" | "document" | "theme" | "locale">,
  signal: AbortSignal, ids?: readonly string[]): Promise<FlowchartSnapshot> {
  signal.throwIfAborted();
  const document = ids ? copyFlowchartSelection(options.document, ids) : options.document;
  const editor = await createFlowEditor({ ...options, document, signal, readOnly: true });
  try {
    signal.throwIfAborted();
    const result = await editor.exportSvg();
    signal.throwIfAborted();
    return result;
  } finally {
    editor.destroy();
  }
}
