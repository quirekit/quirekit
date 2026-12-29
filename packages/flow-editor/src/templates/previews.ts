import { createFlowchart } from "@quirekit/flowchart";
import type { QuireKitTheme } from "@quirekit/ui";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import { createFlowEditor } from "../runtime/create";
import { createFlowchartTemplate, flowchartTemplates } from "./catalog";
import type { FlowchartTemplateId } from "./types";

/** @param container - Dedicated offscreen mount. @param theme - Current preview theme.
 * @param locale - Built-in recipe language. @param signal - Cancels when the dialog closes.
 * @param publish - Transfers URL ownership for each card to the gallery.
 * @returns Completion of a bounded serial preview pass. */
export async function renderFlowTemplates(container: HTMLElement, theme: QuireKitTheme, locale: string, signal: AbortSignal,
  publish: (id: FlowchartTemplateId, url: string) => void): Promise<void> {
  let renderer: FlowchartEditor | undefined;
  try {
    // A single isolated graph owns routes, label metrics and sketch strokes.
    // Never serialize or subscribe to the user's authoring instance for previews.
    renderer = await createFlowEditor({ container, document: createFlowchart(), theme, locale, signal, label: "模板预览渲染" });
    signal.throwIfAborted();
    for (const item of flowchartTemplates) {
      if (item.id === "blank") continue;
      signal.throwIfAborted();
      renderer.replaceDocument(createFlowchartTemplate(item.id, `preview-${item.id}`, locale));
      const snapshot = await renderer.exportSvg();
      signal.throwIfAborted();
      publish(item.id, URL.createObjectURL(new Blob([snapshot.svg], { type: "image/svg+xml" })));
      // Yield between recipes so pointer/keyboard dismissal can abort the
      // bounded queue even when the export promise resolves in a microtask.
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    }
  } finally { renderer?.destroy(); }
}
