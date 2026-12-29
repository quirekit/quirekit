import type { OFDBox, OFDMatrix } from "../../../../model/types";
import type { OFDSceneGraphic, OFDSceneGroup } from "../../../../scene/types";
import { formatOFDNumber } from "../../../../writer/format";
import { parseSourceBoundary, sameSourceBoundary } from "../../../model/boundary";
import { sourceIdentity, sameSourceMatrix } from "../../../model/matrix";
import { sourceChild, sourceChildren } from "../../../xml/parse";
import type { StaticPlan } from "../types";

/**
 * Six decimals suffice for paper coordinates, but rounding a scale coefficient also displaces
 * every point to which it is applied. Preserve significant digits beyond multiplication noise.
 * @param value - Finite object-space scalar or composed matrix coefficient.
 * @returns Decimal token accepted by the OFD number reader.
 */
export function stampNumber(value: number): string {
  const short = formatOFDNumber(value);
  return Math.abs(value - Number(short)) <= 2 * Number.EPSILON * Math.abs(value) ? short : String(value);
}

/** @param left - First frame. @param right - Second frame in the same coordinate system.
 * @returns Exact nonempty intersection, without rounding before composing child transforms. */
function intersection(left: OFDBox, right: OFDBox): OFDBox {
  const x = Math.max(left.x, right.x), y = Math.max(left.y, right.y);
  const width = Math.min(left.x + left.width, right.x + right.width) - x;
  const height = Math.min(left.y + left.height, right.y + right.height) - y;
  if (!(width > 0 && height > 0)) throw new Error("嵌套 OFD 章图或图元的有效裁切范围为空。");
  return { x, y, width, height };
}

/**
 * Check the signed placement directly before using its local, pre-scaling clip.
 * @param plan - Original signature graph.
 * @param group - Single embedded page projected into the outer StampAnnot.
 * @returns Visible frame in stamp millimetres.
 */
export function stampWindow(plan: StaticPlan, group: OFDSceneGroup): OFDBox {
  const { signaturePath, id } = group.stamp!;
  const root = plan.graph.parts.get(signaturePath)?.root;
  const info = root && sourceChild(root, "SignedInfo");
  const stamp = info && sourceChildren(info, "StampAnnot").find(node => node.attributes.get("ID")?.value === id);
  if (!stamp) throw new Error("章图与签章位置无法对应。");
  const boundary = parseSourceBoundary(stamp.attributes.get("Boundary")?.value ?? "");
  const token = stamp.attributes.get("Clip")?.value, clip = token && parseSourceBoundary(token);
  const mask = group.clips[0], area = mask?.areas[0];
  if (!sameSourceBoundary(boundary, group.boundary) || group.clips.length !== Number(!!clip)
    || (clip && (!area || mask?.transformed || mask?.areas.length !== 1 || !sameSourceMatrix(area.ctm, sourceIdentity)
      || !sameSourceBoundary(area.boundary, clip)))) {
    throw new Error("签章的外框或裁切与原始章位不符。");
  }
  const frame = { ...boundary, x: 0, y: 0 };
  return clip ? intersection(frame, clip) : frame;
}

/**
 * The group maps the nested physical page to the full (uncut) stamp. A child's Boundary is
 * expressed in that page, but its CTM acts relative to the child's own origin.
 * @param matrix - Physical-page scale and translation from the signed picture.
 * @param window - Visible stamp rectangle before translating the annotation to the paper.
 * @param child - Original path or text.
 * @returns Local object boundary and its compensated object-space matrix.
 */
export function stampGeometry(matrix: OFDMatrix, window: OFDBox, child: OFDSceneGraphic) {
  const [sx, xy, yx, sy, tx, ty] = matrix;
  const [a, b, c, d, e, f] = child.ctm;
  if (xy || yx || sx <= 0 || sy <= 0 || Math.abs(a * d - b * c) < 1e-12) {
    throw new Error("嵌套 OFD 章图的变换不能可靠还原。");
  }
  const box = child.boundary, x = tx + sx * box.x, y = ty + sy * box.y;
  const visible = intersection(window, { x, y, width: sx * box.width, height: sy * box.height });
  const boundary = { ...visible, x: visible.x - window.x, y: visible.y - window.y };
  const ctm: OFDMatrix = [sx * a, sy * b, sx * c, sy * d, sx * e + (x - visible.x), sy * f + (y - visible.y)];
  if (!ctm.every(Number.isFinite) || Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2]) < 1e-12) {
    throw new Error("嵌套 OFD 章图的变换精度不足，无法保证绘制位置。");
  }
  return { boundary, ctm };
}
