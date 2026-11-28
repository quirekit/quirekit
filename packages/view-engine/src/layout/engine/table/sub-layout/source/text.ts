import type { QuireTextFragment } from "@quirekit/layout/text";
import type { QuireLayoutBox } from "../../../types";
import type { QuireTableCellFragment } from "../../types";
import { collectQuireTableCellLayoutBoxTree, createQuireTableCellLayoutBoxLookup } from "./box";

/** Reads the source-flow text fragments of one table cell. */
export type QuireTableCellSourceTextReader = (cellId: string) => readonly QuireTextFragment[] | undefined;

/**
 * Creates a lazy reader of each cell's source-flow text fragments.
 *
 * The text equals what a source sub-layout projection of the cell exposes:
 * every box of the cell's child-flow tree in source order, with its text
 * fragments. Reading it directly skips building roots, signatures and
 * projections that row measurement does not use.
 *
 * @param cells - Table cell fragments.
 * @param children - Child-flow boxes of the table.
 * @returns Reader returning a cell's text, or undefined for a cell without a child flow.
 */
export function createQuireTableCellSourceTextReader(
  cells: readonly QuireTableCellFragment[],
  children: readonly QuireLayoutBox[]
): QuireTableCellSourceTextReader {
  const cellIds = new Set(cells.map((cell) => cell.id));
  let boxes: ReadonlyMap<string, QuireLayoutBox> | undefined;
  const texts = new Map<string, readonly QuireTextFragment[] | undefined>();
  return (cellId) => {
    if (texts.has(cellId)) return texts.get(cellId);
    boxes ??= createQuireTableCellLayoutBoxLookup(children);
    const box = cellIds.has(cellId) ? boxes.get(cellId) : undefined;
    if (box !== undefined && box.subLayoutFragments?.[0]?.subLayout === undefined) {
      throw new RangeError(`Table-cell child flow "${box.id}" has no retained sub-layout root.`);
    }
    const text = box === undefined ? undefined
      : collectQuireTableCellLayoutBoxTree(box).flatMap((child) => child.textFragments ?? []);
    texts.set(cellId, text);
    return text;
  };
}
