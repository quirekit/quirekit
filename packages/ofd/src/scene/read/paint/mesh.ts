import { OFDSourceError } from "../../../preservation/error";
import { ofdNamespace, sourceChild, sourceChildren } from "../../../preservation/xml/parse";
import type { SourceElement } from "../../../preservation/xml/types";
import type { OFDMeshColor, OFDMeshPoint, OFDSceneMesh } from "../../types";
import { sceneNumber } from "../helpers";

/**
 * Resolve a triangle mesh without rewriting the spelling or the source point sequence.
 * @param owner - FillColor or StrokeColor owning the gradient.
 * @param resolve - Basic colour resolver in the current document's resource scope.
 * @param report - Optional recovery diagnostic for undefined exterior paint.
 * @returns Immutable points and an explicit, ordered triangle list.
 */
export function readSceneMesh(owner: SourceElement, resolve: (color: SourceElement) => OFDMeshColor,
  report?: (message: string) => void): OFDSceneMesh {
  const node = owner.children[0]!, sourceName = node.localName;
  if (owner.children.length !== 1 || node.namespace !== ofdNamespace ||
    (sourceName !== "GouraudShd" && sourceName !== "LaGouraudShd" && sourceName !== "LaGourandShd")) {
    throw new OFDSourceError("渐变声明不唯一或命名空间无效。");
  }
  const lattice = sourceName !== "GouraudShd";
  const extend = integer(node, "Extend") ?? 0;
  const row = integer(node, "VerticesPerRow");
  const alpha = integer(owner, "Alpha") ?? 255;
  if ((extend !== 0 && extend !== 1) || alpha < 0 || alpha > 255) throw new OFDSourceError("Extend 或 Alpha 无效。");
  const nodes = sourceChildren(node, "Point"), background = sourceChild(node, "BackColor");
  if (nodes.length + Number(!!background) !== node.children.length || nodes.length < (lattice ? 4 : 3)) {
    throw new OFDSourceError("渐变控制点不完整。");
  }
  if (nodes.length > 65536) throw new OFDSourceError("渐变控制点超出预览容量。");
  if (lattice ? !row || row < 2 || row * 2 > nodes.length || nodes.length % row !== 0 : row !== undefined) {
    throw new OFDSourceError("VerticesPerRow 与网格行列不符。");
  }

  // Keep the colour's own opacity separate from the ancestor graphic's opacity.
  const points: OFDMeshPoint[] = nodes.map(point => {
    const x = sceneNumber(point, "X", NaN), y = sceneNumber(point, "Y", NaN);
    const edgeFlag = integer(point, "EdgeFlag");
    if (!Number.isFinite(x) || !Number.isFinite(y) || point.children.length !== 1) {
      throw new OFDSourceError("控制点坐标或颜色缺失。");
    }
    if (edgeFlag !== undefined && (lattice || edgeFlag < 0 || edgeFlag > 2)) {
      throw new OFDSourceError("EdgeFlag 无效。");
    }
    return Object.freeze({ x, y, color: color(sourceChild(point, "Color")), ...(edgeFlag !== undefined && { edgeFlag }) });
  });
  const triangles = triangulate(points, row);
  if (extend && !background) report?.("高洛德渐变开启延伸但缺少 BackColor，范围外保持透明。");
  return Object.freeze({ sourceName, points: Object.freeze(points), triangles, extend: !!extend,
    ...(row && { verticesPerRow: row }), ...(background && { backColor: color(background) }) });

  /** @param basic - Point or background colour. @returns Straight display channels. */
  function color(basic?: SourceElement): OFDMeshColor {
    if (!basic || basic.children.length) throw new OFDSourceError("控制点和背景须使用基本颜色。");
    const [r, g, b, a] = resolve(basic);
    if (!Number.isInteger(a)) throw new OFDSourceError("颜色透明度无效。");
    return Object.freeze([r, g, b, a * alpha / 255]);
  }
}

/**
 * Figures 40 and 42 define the common edge by vertex order, independent of winding.
 * @param points - Validated control points in source order.
 * @param row - Point count per lattice row, absent for a free-form mesh.
 * @returns Triangle index triples with no incomplete or degenerate units.
 */
function triangulate(points: readonly OFDMeshPoint[], row?: number): OFDSceneMesh["triangles"] {
  const triangles: (readonly [number, number, number])[] = [];
  if (row) {
    for (let i = 0; i < points.length - row; i++) {
      if ((i + 1) % row === 0) continue;
      add(i, i + 1, i + row);
      add(i + 1, i + row, i + row + 1);
    }
  } else {
    for (let i = 0; i < points.length;) {
      const flag = points[i]!.edgeFlag ?? 0;
      if (flag === 0) {
        if (i + 2 >= points.length || points[i + 1]!.edgeFlag || points[i + 2]!.edgeFlag) {
          throw new OFDSourceError("独立三角形缺少完整的三个顶点。");
        }
        add(i, i + 1, i + 2);
        i += 3;
      } else {
        const previous = triangles.at(-1);
        if (!previous) throw new OFDSourceError("首个控制点不能复用前一条边。");
        add(previous[flag === 1 ? 1 : 0], previous[2], i++);
      }
    }
  }
  return Object.freeze(triangles);

  /** @param i - First vertex. @param j - Second vertex. @param k - Third vertex. */
  function add(i: number, j: number, k: number): void {
    const a = points[i]!, b = points[j]!, c = points[k]!;
    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (!Number.isFinite(area) || !area) throw new OFDSourceError("三角形退化或面积无效。");
    triangles.push(Object.freeze([i, j, k]));
  }
}

/** @param node - Declaring element. @param name - Integer attribute. @returns Omitted or a safe integer. */
function integer(node: SourceElement, name: string): number | undefined {
  const text = node.attributes.get(name)?.value.trim();
  if (text === undefined) return undefined;
  if (!/^[+-]?\d+$/u.test(text) || !Number.isSafeInteger(Number(text))) throw new OFDSourceError(name + " 不是有效整数。");
  return Number(text);
}
