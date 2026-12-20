import type { CommandProps } from "@quirekit/core";
import type { Node } from "@quirekit/pm";
import { clearRunWidthGroup, editableWidthGroup } from "../docx/fit-text";
import { hasTextStyleAttributes } from "../style-attributes";
import { readTextScale } from "./value";

/** @param node - One inline sibling. @returns Its editable width group, if any. */
function widthOf(node: Node) {
  if (!node.isText) return undefined;
  const attrs = node.marks.find(mark => mark.type.name === "textStyle")?.attrs;
  return attrs?.litAstTextStylePreservation ? editableWidthGroup(attrs) : undefined;
}

/**
 * A partial percentage edit must not leave each side claiming the original
 * group's full width. Release just that group in the same undoable transaction.
 * @param tr - Root style transaction, before the percentage is changed.
 * @param from - Inclusive selection start.
 * @param to - Exclusive selection end.
 * @param value - New direct percentage or null for inheritance.
 */
export function releaseEditedWidthGroups(
  tr: CommandProps["tr"], from: number, to: number, value: number | null
): void {
  const type = tr.doc.type.schema.marks.textStyle;
  if (!type) return;
  let coveredTo = -1;
  tr.doc.nodesBetween(from, to, (node, position, parent, index) => {
    if (!node.isText || !parent || position < coveredTo) return;
    const mark = type.isInSet(node.marks);
    if (!mark?.attrs.litAstTextStylePreservation || (readTextScale(mark.attrs) ?? null) === value) return;
    const fit = widthOf(node);
    if (!fit) return;
    /** @param i - Sibling index. @returns Whether it still belongs to this contiguous group. */
    const matches = (i: number) => {
      const next = widthOf(parent.child(i));
      return next?.key === fit.key && next.width === fit.width && next.scale === fit.scale && next.length === fit.length;
    };
    let first = index, offset = position;
    while (first > 0 && matches(first - 1)) offset -= parent.child(--first).nodeSize;
    // Require the whole original range, even if different runs carry different tracking.
    const scale = readTextScale(mark.attrs);
    let last = first, limit = offset, uniform = true;
    while (last < parent.childCount && (last <= index || matches(last))) {
      const member = parent.child(last++);
      limit += member.nodeSize;
      if (readTextScale(type.isInSet(member.marks)!.attrs) !== scale) uniform = false;
    }
    const length = limit - offset;
    const edit = from <= offset && to >= limit && uniform && scale !== undefined && value !== null
      && (fit.length === undefined || fit.length === length) ? { scale, length, value } : undefined;
    // Only marks change here, so positions remain valid in the source paragraph.
    for (let i = first; i < last; i++) {
      const member = parent.child(i);
      const attributes = { ...type.isInSet(member.marks)!.attrs };
      clearRunWidthGroup(attributes, edit);
      const end = offset + member.nodeSize;
      if (hasTextStyleAttributes(attributes)) tr.addMark(offset, end, type.create(attributes));
      else tr.removeMark(offset, end, type);
      offset = end;
    }
    coveredTo = offset;
  });
}
