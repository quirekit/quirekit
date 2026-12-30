import { whiteboardRecord } from "@quirekit/whiteboard";
import { path, rawBounds } from "../geometry";
import { stroke } from "../objects";
import type { Box, Item, Point } from "../types";

const closed = ["rectangle", "ellipse", "diamond"] as const;
const inkFields = [
  "quirekitBrush", "quirekitTilt", "quirekitAzimuth", "quirekitSpeed", "quirekitNib",
  "quirekitPressure", "quirekitContour", "quirekitTiming"
];

/**
 * @param mark - 当前选中的对象。
 * @returns 菜单只检查对象属性。裁剪过的原始点可能包含已擦掉的内容。
 */
export function canRecognizeInk(mark: Item): boolean {
  const data = mark.customData;
  return mark.type === "freedraw" && !mark.locked && !mark.isDeleted && !mark.angle &&
    (data == null || (whiteboardRecord(data) && !("quirekitInkMask" in data || "quirekitExtensionBrush" in data)));
}

/**
 * @param p - 线段起点。
 * @param q - 线段终点。
 * @returns 线段在当前坐标系中的长度。
 */
function distance(p: Point, q: Point): number {
  return Math.hypot(q.x - p.x, q.y - p.y);
}

/**
 * @param points - 原笔顺的世界坐标。
 * @returns 同时检查偏离量和路程，排除回折与反复描线。
 */
function straight(points: Point[]): boolean {
  const a = points[0]!, b = points.at(-1)!;
  const chord = distance(a, b);
  if (chord < 12) return false;
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    length += distance(points[i - 1]!, p);
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (length > chord * 1.08 || Math.abs(cross) > chord * (1 + chord * 0.05)) return false;
  }
  return true;
}

/**
 * @param points - 原始中心线，顺、逆时针均可。
 * @param box - 中心线外接框，不包含笔尖的半径。
 * @returns 唯一可信的闭合图形，轮廓含混时放弃转换。
 */
function closedShape(points: Point[], box: Box) {
  if (Math.min(box.width, box.height) < 12 || points.length < 5) return;
  const ring = points.map(({ x, y }) => ({
    x: 2 * (x - box.x) / box.width - 1,
    y: 2 * (y - box.y) / box.height - 1
  }));
  if (distance(ring[0]!, ring.at(-1)!) > 0.38) return;
  const errors = closed.map(() => ({ sum: 0, peak: 0 }));
  let length = 0, area = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
    const span = distance(a, b);
    if (!span) continue;
    length += span;
    if (length > 9.6) return;
    area += (a.x * b.y - b.x * a.y) / 2;
    // 沿边采样并按长度计权。拐角停顿产生的密集点不会压过快速画出的长边。
    const steps = Math.ceil(span * 10);
    for (let j = 0; j < steps; j++) {
      const t = (j + 0.5) / steps;
      const x = Math.abs(a.x + (b.x - a.x) * t), y = Math.abs(a.y + (b.y - a.y) * t);
      const residuals = [1 - Math.max(x, y), Math.hypot(x, y) - 1, (x + y - 1) * Math.SQRT1_2];
      for (const [k, error] of errors.entries()) {
        const gap = Math.abs(residuals[k]!);
        error.sum += gap * gap * span / steps;
        error.peak = Math.max(error.peak, gap);
      }
    }
  }
  if (length < 5 || Math.abs(area) < 1.65) return;
  const ranked = errors.map(({ sum, peak }, i) => ({
    shape: closed[i]!, rms: Math.sqrt(sum / length), peak
  })).sort((a, b) => a.rms - b.rms);
  const best = ranked[0]!;
  if (best.rms > 0.115 || best.peak > 0.28 || ranked[1]!.rms - best.rms < 0.025) return;
  return best.shape;
}

/**
 * @param mark - 选中的单笔，保持不可变以便撤销。
 * @returns 同一位置、标识和图层的普通图形。修订号由场景提交函数更新。
 */
export function recognizeInk(mark: Item): Item | undefined {
  if (!canRecognizeInk(mark) || !Array.isArray(mark.points)) return;
  const points = path(mark);
  if (points.length < 2 || points.length !== mark.points.length ||
      points.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) return;
  const box = rawBounds(mark);
  const type = straight(points) ? "line" : closedShape(points, box);
  if (!type) return;
  const next: Item = { ...mark, ...box, type, roundness: null, backgroundColor: "transparent" };
  delete next.points;
  delete next.pressures;
  delete next.simulatePressure;
  delete next.lastCommittedPoint;
  if (whiteboardRecord(mark.customData)) {
    const data = { ...mark.customData };
    for (const name of inkFields) delete data[name];
    next.customData = data;
  }
  const result = type === "line"
    ? stroke({ ...next, startBinding: null, endBinding: null, startArrowhead: null, endArrowhead: null, elbowed: false },
      [points[0]!, points.at(-1)!])
    : next;
  if ([result.x, result.y, result.width, result.height].every((n) => Math.abs(n) <= 10_000_000)) return result;
}
