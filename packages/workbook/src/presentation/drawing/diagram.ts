import { parseFlowchart, serializeFlowchart } from "@quirekit/flowchart";
import { parseMindMap, serializeMindMap } from "@quirekit/mind-map";
import { WorkbookError } from "../../model/error";
import type { WorkbookDiagramKind, WorkbookFloatingPicture } from "./types";

/** @param picture - Picture with possible editable source. @returns Its single source kind, when present. */
export function workbookPictureDiagramKind({ flowchart, mindMap }: Pick<WorkbookFloatingPicture, WorkbookDiagramKind>): WorkbookDiagramKind | undefined {
  if (mindMap === undefined) return flowchart === undefined ? undefined : "flowchart";
  if (flowchart !== undefined) throw new WorkbookError("invalid-input", "A picture can contain only one editable diagram source.");
  return "mindMap";
}

/** @param kind - Editing model tied to the preview. @param raw - Stored graph or tree. @returns Validated canonical source JSON. */
export function copyWorkbookDiagramSource(kind: WorkbookDiagramKind, raw: string): string {
  if (typeof raw === "string") {
    try {
      return kind === "flowchart" ? serializeFlowchart(parseFlowchart(raw)) : serializeMindMap(parseMindMap(raw));
    } catch { /* Send a consistent error from either document model. */ }
  }
  throw new WorkbookError("invalid-input", "The editable diagram source is invalid or too large.");
}

/** @param raw - Stored Flow Editor graph. @returns Validated canonical graph JSON. */
export function copyWorkbookFlowchartSource(raw: string): string {
  return copyWorkbookDiagramSource("flowchart", raw);
}
