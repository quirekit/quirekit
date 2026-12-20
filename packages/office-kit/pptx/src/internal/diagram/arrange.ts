import { layoutHierarchy } from './layout.ts';
import type { DiagramBox, SmartArtLayout, SmartArtNode } from './types.ts';

/**
 * @param nodes - Native point order.
 * @param w - Graphic frame width, EMU.
 * @param h - Graphic frame height, EMU.
 * @param family - Supported geometry of this diagram.
 * @returns Drawing boxes in frame-local coordinates.
 */
export function diagramLayout(nodes: readonly SmartArtNode[], w: number, h: number, family: SmartArtLayout): DiagramBox[] {
  if (family === 'hierarchy') return layoutHierarchy(nodes, w, h);
  const count = nodes.length;
  if (!count || w <= 0 || h <= 0 || !Number.isFinite(w + h) || nodes.some(node => node.level !== 1))
    throw new Error('Expected a flat SmartArt outline and positive dimensions.');
  const grid = Math.max(1, Math.min(count, Math.round(Math.sqrt(count * w / (1.8 * h)))));
  const columns = family === 'list' ? 1 : family === 'grid' ? grid : count;
  const rows = Math.ceil(count / columns);
  return nodes.map((item, index) => {
    const row = Math.floor(index / columns);
    const length = Math.min(columns, count - row * columns);
    let x = 0.5 + (index % columns - (length - 1) / 2) / columns;
    let y = (row + 0.5) / rows;
    let width = Math.min(0.87 / columns, 4 * h / rows / w);
    let height = Math.min(0.74 / rows, width * w / h * 0.68);
    if (family === 'cycle' && count >= 3) {
      // Fit every rectangle inside the shorter projection of the chord between neighbours.
      const gap = 0.62 * Math.sin(Math.PI / count);
      width = gap / (1 + gap);
      height = Math.min(0.2, width);
      const angle = 2 * Math.PI * index / count;
      x = 0.5 + Math.sin(angle) * (1 - width) * 0.49;
      y = 0.5 - Math.cos(angle) * (1 - height) * 0.49;
    }
    return {
      ...item, family, x: Math.round((x - width / 2) * w), y: Math.round((y - height / 2) * h),
      w: Math.max(1, Math.round(width * w)), h: Math.max(1, Math.round(height * h)),
    };
  });
}
