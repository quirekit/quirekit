import { describe, expect, it } from "vitest";
import type { QuireTextFragment } from "@quirekit/layout/text";
import type { QuireLayoutBox } from "../../../types";
import type { QuireTableCellFragment } from "../../types";
import { retainQuireTestTableCellSubLayoutIdentity } from "../../../../../../test-support/layout/table-cell-sub-layout";
import { createQuireTableCellSubLayoutRootMap } from "../root";
import { createQuireTableCellSourceSubLayoutProjectionMap } from "./result";
import { createQuireTableCellSourceTextReader } from "./text";

/**
 * Creates a text fragment fixture.
 *
 * @param id - Fragment id.
 * @param y - Fragment top.
 * @returns Text fragment.
 */
function text(id: string, y: number): QuireTextFragment {
  return { id, text: id, range: { from: 5, to: 7 }, rect: { x: 0, y, width: 20, height: 16 }, font: "16px serif", lineHeight: 16, baseline: 12, caretStops: [] };
}

/**
 * Creates a cell fragment fixture.
 *
 * @param id - Cell id.
 * @returns Cell fragment.
 */
function cell(id: string): QuireTableCellFragment {
  return {
    id, semanticCellId: `semantic-${id}`, originExplicitCellId: `explicit-${id}`, explicitCellIds: [`explicit-${id}`],
    originCellPos: 4, gridRect: { startRow: 0, startColumn: 0, rowSpan: 1, columnSpan: 1 }, range: { from: 4, to: 12 },
    shading: null, borders: null, cellMargins: null, rect: { x: 10, y: 20, width: 100, height: 60 },
    contentRect: { x: 20, y: 30, width: 80, height: 40 }, contentChildren: []
  };
}

/**
 * Creates a cell child flow holding a paragraph and a nested container with two lines.
 *
 * @param id - Cell id the child flow belongs to.
 * @returns Child-flow box.
 */
function childFlow(id: string): QuireLayoutBox {
  const nested = { id: `${id}:nested`, range: { from: 7, to: 11 }, rect: { x: 0, y: 16, width: 80, height: 32 },
    children: [{ id: `${id}:nested-p`, range: { from: 8, to: 10 }, rect: { x: 0, y: 16, width: 80, height: 32 },
      textFragments: [text(`${id}:b`, 16), text(`${id}:c`, 32)] }] };
  const box = {
    id, range: { from: 5, to: 11 }, rect: { x: 0, y: 0, width: 80, height: 48 },
    children: [{ id: `${id}:p`, range: { from: 5, to: 7 }, rect: { x: 0, y: 0, width: 80, height: 16 }, textFragments: [text(`${id}:a`, 0)] }, nested]
  };
  return retainQuireTestTableCellSubLayoutIdentity(box as unknown as QuireLayoutBox, cell(id)) as QuireLayoutBox;
}

describe("table cell source text reader", () => {
  it("reads the same text as a source sub-layout projection, nested boxes included", () => {
    const cells = [cell("cell-a"), cell("cell-b"), cell("cell-c")];
    const children = [childFlow("cell-a"), childFlow("cell-b")];
    const projections = createQuireTableCellSourceSubLayoutProjectionMap({
      subLayoutRootByCellId: createQuireTableCellSubLayoutRootMap({ cells, children, parentId: "table-0" })
    });
    const read = createQuireTableCellSourceTextReader(cells, children);

    for (const { id } of cells) {
      expect(read(id)).toEqual(projections.get(id)?.geometry.fragments.flatMap((fragment) => fragment.textFragments ?? []));
    }
    expect(read("cell-a")?.map((fragment) => fragment.id)).toEqual(["cell-a:a", "cell-a:b", "cell-a:c"]);
    expect(read("cell-c")).toBeUndefined();
  });
});
