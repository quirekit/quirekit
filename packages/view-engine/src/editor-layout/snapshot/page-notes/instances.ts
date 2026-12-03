import { resolveQuirePageFootnoteAreas } from "@quirekit/layout/pagination";
import type { QuireLayoutDocument } from "../../../layout/engine/types";
import { attachQuirePageNoteInstances } from "./placement";
import type { AttachQuirePageFootnoteInstancesOptions } from "./types";
export type { AttachQuirePageFootnoteInstancesOptions } from "./types";

/**
 * Places footnotes in the note areas pagination reserved on each page or column.
 * @param options - Projected pages, measured notes, and separator geometry.
 * @returns Document with selectable note occurrences and separator rules.
 */
export function attachQuirePageFootnoteInstances(options: AttachQuirePageFootnoteInstancesOptions): QuireLayoutDocument {
  return attachQuirePageNoteInstances(options, resolveQuirePageFootnoteAreas);
}
