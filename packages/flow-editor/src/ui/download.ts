import { flowchartSnapshotBackground, rasterizeFlowchartSnapshot } from "@quirekit/flowchart-x6";
import type { FlowchartSnapshot } from "@quirekit/flowchart";
import { flowEditorText } from "../locale/resolve";
import { serializeFlowchart } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
/** @param editor - Live controller. @param format - Output format. @param locale - Download filename language. @returns Completion of preparing and starting a browser download. */
export async function downloadFlowchart(editor: FlowchartEditor, format: "json" | "svg" | "png", locale = "zh-CN"): Promise<void> {
  const data = format === "json" ? serializeFlowchart(await editor.getDocument()) : format === "svg" ? (await editor.exportSvg()).svg : await editor.exportPng();
  const blob = format === "png" ? await (await fetch(data)).blob() : new Blob([data], { type: format === "json" ? "application/json" : "image/svg+xml" });
  downloadFlowBlob(blob, format, locale);
}
/** @param blob - Completed explicit download. @param format - Output extension. @param locale - Download filename language. */
export function downloadFlowBlob(blob: Blob, format: "json" | "svg" | "png" | "html" | "pdf", locale = "zh-CN"): void {
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url; link.download = `${flowEditorText(locale, "流程图")}.${format}`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** @param source - Complete snapshot. @param page - User-selected print layout.
 * @param owner - Rendering document. @param locale - Output title. @param signal - Dialog lifetime.
 * @returns Completion of the optional lazy PDF export. */
export async function downloadFlowPdf(source: import("@quirekit/flowchart").FlowchartSnapshot,
  page: import("@quirekit/flowchart").FlowchartPageSettings, owner: Document, locale: string, signal: AbortSignal): Promise<void> {
  const { encodeFlowchartPdf } = await import("@quirekit/flowchart-pdf");
  signal.throwIfAborted();
  const bytes = await encodeFlowchartPdf(source, page, owner, { signal, title: flowEditorText(locale, "流程图") });
  signal.throwIfAborted();
  downloadFlowBlob(new Blob([bytes], { type: "application/pdf" }), "pdf", locale);
}

/**
 * @param source - Complete vector snapshot captured for this dialog.
 * @param format - Selected format.
 * @param scale - Validated raster scale, ignored for SVG.
 * @param background - Optional solid background.
 * @param locale - Download filename language.
 * @param signal - Dialog lifetime.
 * @returns Completion of generation and handoff to the browser.
 */
export async function downloadFlowImage(source: FlowchartSnapshot, format: string, scale: string,
  background: string | undefined, locale: string, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  const blob = format === "svg"
    ? new Blob([flowchartSnapshotBackground(source, background, document).svg], { type: "image/svg+xml" })
    : await (await fetch(await rasterizeFlowchartSnapshot(source, { scale: Number(scale), ...(background ? { background } : {}) }, document, signal), { signal })).blob();
  signal.throwIfAborted();
  downloadFlowBlob(blob, format === "svg" ? "svg" : "png", locale);
}
