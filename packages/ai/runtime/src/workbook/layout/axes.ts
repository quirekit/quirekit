import { formatWorkbookColumn, type WorkbookAxisSplice } from "@quirekit/workbook";

/** @param splice - Prepared structural edit. @param sheetNames - Visible worksheet names.
 * @returns Position and action for approval, including empty inserted bands. */
export function describeWorkbookAxisSplice(splice: WorkbookAxisSplice, sheetNames: ReadonlyMap<string, string>): string {
  const { axis, kind, index, count, sheetId, copy } = splice;
  const at = axis === "row" ? (position: number) => String(position + 1) : formatWorkbookColumn;
  const name = sheetNames.get(sheetId) ?? sheetId;
  const label = count === 1 ? axis : axis + "s";
  const start = copy?.index ?? index;
  const band = count === 1 ? at(start) : at(start) + "–" + at(start + count - 1);
  if (copy) return `Copy ${label} ${band} from ${sheetNames.get(copy.sheetId) ?? copy.sheetId} and insert before ${axis} ${at(index)} on ${name}.`;
  return `${kind === "insert" ? "Insert" : "Delete"} ${label} ${band} on ${name}.`;
}

/** @param splices - Accepted structural edits, possibly with native file appearance.
 * @returns The source and destination coordinates relevant to the user and model. */
export function presentWorkbookAxisSplices(splices: readonly WorkbookAxisSplice[]) {
  return splices.map(({ copy, ...splice }) => copy ? { ...splice, copy: { sheetId: copy.sheetId, index: copy.index } } : splice);
}
