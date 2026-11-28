import type { SourceBase } from "../model/types";
import { applySourceEdits } from "../xml/edits";
import { sourceChild } from "../xml/parse";
import type { SourceEdit } from "../xml/types";

/** What one drawing operation writes, prepared on a graph before it is written. */
export interface SourceGraphicPlan {
  /** Page whose content changes. */
  readonly pagePath: string;
  /** Document owning the page. */
  readonly documentPath: string;
  /** Edits of the page content, against the graph's text. */
  readonly edits: readonly SourceEdit[];
  /** Highest object ID the operation uses, written as the Document's MaxUnitID; absent when it adds no object. */
  readonly maximum?: number;
}

/**
 * Writes a prepared drawing operation: its page edits, and the Document's MaxUnitID when it adds objects.
 * @param base - Graph it was prepared on.
 * @param plan - Prepared operation.
 * @param entries - Transaction-owned entries.
 */
export function writeSourceGraphicPlan(
  base: SourceBase,
  plan: SourceGraphicPlan,
  entries: Map<string, Uint8Array>
): void {
  entries.set(
    plan.pagePath,
    new TextEncoder().encode(applySourceEdits(base.xml.get(plan.pagePath)!.text, plan.edits))
  );
  if (plan.maximum !== undefined) {
    writeSourceMaxUnitId(base, plan.documentPath, plan.maximum, entries);
  }
}

/**
 * @param base - Graph.
 * @param documentPath - Document.
 * @param maximum - New MaxUnitID.
 * @param entries - Transaction-owned entries.
 */
export function writeSourceMaxUnitId(
  base: SourceBase,
  documentPath: string,
  maximum: number,
  entries: Map<string, Uint8Array>
): void {
  const node = sourceChild(
    sourceChild(base.xml.get(documentPath)!.root, "CommonData")!,
    "MaxUnitID"
  )!;
  entries.set(
    documentPath,
    new TextEncoder().encode(
      applySourceEdits(base.xml.get(documentPath)!.text, [
        { start: node.contentAt, end: node.closeAt, value: String(maximum) }
      ])
    )
  );
}
