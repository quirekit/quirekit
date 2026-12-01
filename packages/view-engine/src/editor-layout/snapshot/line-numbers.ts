import { planQuireLineNumbers, type QuireLineNumberCarry, type QuireLineNumberPlan } from "@quirekit/layout/pagination";
import type { QuireTextMeasurer } from "@quirekit/layout/text";
import type { QuireLayoutSnapshotOptions } from "../types";
import type { QuirePageLineNumbering } from "../../document-profile/types";
import type { QuireLayoutBox, QuireLayoutDocument } from "../../layout/engine/types";
import type { QuirePageBodyProjection } from "../../layout/engine/pagination/projection/types";
import { resolveQuireDocumentFont } from "../prosemirror";
import { resolveQuireMarkedFont } from "../prosemirror/typography/font";
import { quireDefaultLayoutFont } from "./constants";

/**
 * Numbers a section's body lines with its profile rule, in the rule's text style over the body font.
 *
 * @param numbering - Section rule, or null when the section shows none.
 * @param document - Complete paginated section.
 * @param projections - Projections of every page and column, created only when numbers show.
 * @param options - Snapshot options with the document state and base font.
 * @param textMeasurer - Measures number widths.
 * @param carry - Count state the previous section left.
 * @returns Numbers per page and the count left for the next section.
 */
export function resolveQuireSectionLineNumbers(numbering: QuirePageLineNumbering | null, document: QuireLayoutDocument,
  projections: () => readonly QuirePageBodyProjection[], options: QuireLayoutSnapshotOptions, textMeasurer: QuireTextMeasurer,
  carry: QuireLineNumberCarry | undefined): QuireLineNumberPlan {
  const doc = options.state.doc;
  const font = resolveQuireMarkedFont(options.font ?? resolveQuireDocumentFont(doc, quireDefaultLayoutFont, "body"), [], undefined, numbering?.textStyle ?? null);
  return planQuireLineNumbers<QuireLayoutBox>({
    boxes: document.children, rule: numbering, font, color: numbering?.textStyle?.color ?? "#000000", carry,
    regions: numbering === null ? [] : projections().map(projection => ({ pageIndex: projection.page.pageIndex, columnLeft: projection.page.bodyRect.x,
      dy: projection.dy, sourceTop: projection.page.sourceFlowY ?? 0, sourceBottom: (projection.page.sourceFlowY ?? 0) + (projection.page.sourceFlowHeight ?? 0),
      blockShifts: projection.blockShifts })),
    isOpaque: box => box.table !== undefined,
    counts: box => {
      const node = box.range.from < doc.content.size ? doc.nodeAt(box.range.from) : null;
      return node !== null && node.isTextblock && numbering!.counts(node);
    },
    measureWidth: (text, measureFont) => textMeasurer.measureText(text, measureFont).width
  });
}
