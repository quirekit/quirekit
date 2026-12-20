import type { DiagramBox, SmartArtNode } from './types.ts';

/**
 * Allocate disjoint spans to subtrees, then center each parent over its
 * children. Coordinates are relative to the containing frame, in EMU.
 * @param nodes - Parent-first ordered outline.
 * @param w - Diagram width.
 * @param h - Diagram height.
 * @returns Node rectangles inside the frame.
 */
export function layoutHierarchy(nodes: readonly SmartArtNode[], w: number, h: number): DiagramBox[] {
  if (!nodes.length || w <= 0 || h <= 0 || !Number.isFinite(w + h)) throw new Error('Invalid SmartArt bounds.');
  const spans = new Map<string | null, number>();
  for (const item of [...nodes].reverse()) {
    const span = spans.get(item.id) ?? 1;
    spans.set(item.id, span);
    spans.set(item.parent, (spans.get(item.parent) ?? 0) + span);
  }
  const column = w / spans.get(null)!;
  const row = h / Math.max(...nodes.map(n => n.level));
  const width = Math.max(1, Math.round(Math.min(column * 0.88, row * 3.4)));
  const height = Math.max(1, Math.round(row * 0.62));
  const cursors = new Map<string | null, number>([[null, 0]]);
  return nodes.map(item => {
    const start = cursors.get(item.parent)!;
    const span = spans.get(item.id)! * column;
    cursors.set(item.parent, start + span);
    cursors.set(item.id, start);
    return { ...item, x: Math.round(start + (span - width) / 2), y: Math.round(row * (item.level - 0.5) - height / 2), w: width, h: height };
  });
}

/** @param boxes - Frame-local geometry. @returns Orthogonal line segments, one shared bar per sibling set. */
export function branches(boxes: readonly DiagramBox[]) {
  const family = boxes[0]?.family;
  if (family === 'cycle' || family === 'process') {
    const edges = family === 'cycle' && boxes.length > 2 ? boxes : boxes.slice(0, -1);
    return edges.map((box, i) => {
      const next = boxes[(i + 1) % boxes.length]!;
      const x = Math.round(box.x + box.w / 2), y = Math.round(box.y + box.h / 2);
      return { target: boxes[i + 1]?.id ?? box.id, x, y, w: Math.round(next.x + next.w / 2) - x, h: Math.round(next.y + next.h / 2) - y };
    });
  }
  const map = new Map(boxes.map(box => [box.id, box]));
  const bars = new Map<string, { target: string; left: number; right: number; y: number }>();
  const lines: { target: string; x: number; y: number; w: number; h: number }[] = [];
  for (const box of boxes) {
    const parent = box.parent && map.get(box.parent);
    if (!parent) continue;
    const top = parent.y + parent.h, mid = Math.round((top + box.y) / 2);
    const px = Math.round(parent.x + parent.w / 2), x = Math.round(box.x + box.w / 2);
    if (!bars.has(parent.id)) {
      bars.set(parent.id, { target: box.id, left: px, right: px, y: mid });
      lines.push({ target: box.id, x: px, y: top, w: 0, h: mid - top });
    }
    const bar = bars.get(parent.id)!;
    bar.left = Math.min(bar.left, x);
    bar.right = Math.max(bar.right, x);
    lines.push({ target: box.id, x, y: mid, w: 0, h: box.y - mid });
  }
  for (const { left, right, y, target } of bars.values()) if (right > left) lines.push({ target, x: left, y, w: right - left, h: 0 });
  return lines;
}

/** @param box - Node geometry and label. @returns Shared appearance for the drawing cache and headless preview. */
export function appearance(box: DiagramBox) {
  const length = Math.max(2, [...box.text].length);
  const size = Math.max(100, Math.min(1800, Math.round(Math.min(box.h * 0.48, box.w * 0.83 / length) / 127)));
  if (box.family && box.family !== 'hierarchy') {
    const colors = ['20466B', '116C76', '305695', '60508A'];
    return { size, fill: colors[(box.position - 1) % colors.length]!, color: 'FFFFFF' };
  }
  return { size, fill: box.level === 1 ? '20466B' : 'DBEAF6', color: box.level === 1 ? 'FFFFFF' : '173A58' };
}
