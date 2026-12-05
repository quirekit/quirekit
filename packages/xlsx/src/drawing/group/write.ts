import type { WorkbookDrawingGroupRef } from "@quirekit/workbook";
import type { XlsxDrawingAxes, XlsxDrawingRect } from "../placement/types";
import { drawingAnchorXml, drawingCreationIdXml } from "../write/anchor";
import { chartXmlText } from "../write/text";
import type { XlsxDrawingGroupXmlMember } from "./types";

/** @param members - All descendants in worksheet coordinates. @returns Bounds of their local output plane. */
function groupBounds(members: readonly XlsxDrawingGroupXmlMember[]): XlsxDrawingRect {
  const x = Math.min(...members.map(({ frame }) => frame.x));
  const y = Math.min(...members.map(({ frame }) => frame.y));
  const right = Math.max(...members.map(({ frame }) => frame.x + frame.width));
  const bottom = Math.max(...members.map(({ frame }) => frame.y + frame.height));
  // Collinear connectors can share a zero-height or zero-width plane. Group extents are nonzero.
  return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) };
}

/** @param members - Descendants of one group. @param frame - Physical bounds shared with its worksheet anchor.
 * @param depth - Current ancestry index. @param allocate - Group-local ID lookup.
 * @returns Native group with child coordinates in the same absolute units as the parent. */
function groupXml(members: readonly XlsxDrawingGroupXmlMember[], frame: XlsxDrawingRect,
  depth: number, allocate: (group: WorkbookDrawingGroupRef) => number): string {
  const group = members[0]!.path[depth]!;
  const { x, y, width, height } = frame;
  const id = allocate(group);
  const parts: string[] = [];
  let next = 0;
  while (next < members.length) {
    const member = members[next++]!;
    const child = member.path[depth + 1];
    if (!child) {
      parts.push(member.xml);
      continue;
    }
    const start = next - 1;
    while (members[next]?.path[depth + 1]?.id === child.id) next++;
    const children = members.slice(start, next);
    parts.push(groupXml(children, groupBounds(children), depth + 1, allocate));
  }
  const identity = `<xdr:cNvPr id="${id}" name="${chartXmlText(group.name)}">${drawingCreationIdXml(group.id)}</xdr:cNvPr>`;
  const transform = `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${width}" cy="${height}"/><a:chOff x="${x}" y="${y}"/><a:chExt cx="${width}" cy="${height}"/></a:xfrm>`;
  return `<xdr:grpSp><xdr:nvGrpSpPr>${identity}<xdr:cNvGrpSpPr/></xdr:nvGrpSpPr><xdr:grpSpPr>${transform}</xdr:grpSpPr>${parts.join("")}</xdr:grpSp>`;
}

/** @param members - Native leaves of one root group. @param sheetId - Owning worksheet.
 * @param axes - Worksheet geometry. @param allocate - Drawing-local identity for each group.
 * @returns One two-cell-anchored native group. */
export function writeXlsxDrawingGroup(members: readonly XlsxDrawingGroupXmlMember[], sheetId: string, axes: XlsxDrawingAxes,
  allocate: (group: WorkbookDrawingGroupRef) => number): string {
  const frame = groupBounds(members);
  return drawingAnchorXml(axes.anchor(sheetId, frame), groupXml(members, frame, 0, allocate));
}
