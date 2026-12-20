import {
  getSmartArtPreviewOutline, layoutSmartArt, type DiagramBox, type SlideShapeData, type SmartArtLayout, type SmartArtNode,
} from '@quirekit/office-kit-pptx';

/**
 * Only approximate layouts whose reading order is known. Never turn a preview
 * decision into permission to regenerate an external drawing or its pictures.
 * @param shape - Native graphic frame with no renderable cache.
 * @param w - Frame width, in EMU.
 * @param h - Frame height, in EMU.
 * @returns Local preview boxes and the source layout, or null for unsupported data.
 */
export function approximateDiagram(shape: SlideShapeData, w: number, h: number) {
  const model = getSmartArtPreviewOutline(shape);
  if (!model) return null;
  const { nodes, layout } = model;
  const key = layout.replace(/#\d+$/u, '');
  const flat = nodes.every(node => node.level === 1);
  const hierarchy = key === 'HorizontalMultiLevelHierarchy';
  const radial = /^(?:cycle\d+|radial\d+|FullCircleRotate)$/u.test(key);
  const chevron = /^(?:chevron\d+|arrow\d+|IncreasingArrowsProcess)$/u.test(key);
  const process = /^(?:[hl]?Process|process)\d+$/u.test(key);
  const list = /^(?:[hvpb]List\d+|default|BarList|BracketList\+Icon|PictureStrips|vProcess\d+)$/u.test(key);
  const tapered = /^(?:pyramid|funnel)\d+$/u.test(key);
  if (!hierarchy && !radial && !chevron && !process && !list && !tapered) return null;
  const columns = chevron || process || key.startsWith('hList') || key === 'PictureStrips';
  const geometry: SmartArtLayout = !flat || hierarchy ? 'hierarchy' : radial ? 'cycle' : process ? 'process' : columns ? 'grid' : 'list';
  let boxes: DiagramBox[];
  if (flat && tapered) {
    boxes = tiers(nodes, w, h, key.startsWith('funnel'));
  } else if (flat && columns) {
    boxes = layoutSmartArt(nodes, w, h, 'process');
    if (!process) boxes.forEach(box => { box.family = 'grid'; });
  } else if (hierarchy) {
    boxes = layoutSmartArt(nodes, h, w, 'hierarchy').map(b => ({ ...b, x: b.y, y: b.x, w: b.h, h: b.w }));
  } else {
    boxes = layoutSmartArt(nodes, w, h, geometry);
  }
  return { boxes, inset: w * 0.85 / (2 * boxes.length), geometry, layout, hierarchy, chevron: flat && chevron, tapered: flat && tapered, funnel: key.startsWith('funnel') } as const;
}

/** @param nodes - Label order. @param w - Width. @param h - Height. @param funnel - Wide side first.
 * @returns Boxes enclosing each band, in display order. */
function tiers(nodes: SmartArtNode[], w: number, h: number, funnel: boolean): DiagramBox[] {
  const row = h / nodes.length;
  return nodes.map((n, i) => {
    const rank = funnel ? i : nodes.length - i - 1;
    const width = w * (1 - 0.85 * rank / nodes.length);
    return { ...n, family: 'list', x: (w - width) / 2, y: rank * row, w: width, h: row * 0.96 };
  });
}

/**
 * @param preview - The approximation for the whole frame.
 * @param box - Current node.
 * @param px - Host conversion from EMU.
 * @returns Polygon points, or null for the ordinary label box.
 */
export function outlinePolygon(preview: ReturnType<typeof approximateDiagram>, box: DiagramBox, px: (emu: number) => string) {
  if (!preview?.chevron && !preview?.tapered) return null;
  const { x, y, w, h } = box;
  const tip = Math.min(w / 5, h / 2);
  const step = preview.inset;
  const top = preview.funnel ? 0 : step, base = preview.funnel ? step : 0;
  const points = preview.chevron
    ? [[0, 0], [w - tip, 0], [w, h / 2], [w - tip, h], [0, h], [tip, h / 2]]
    : [[top, 0], [w - top, 0], [w - base, h], [base, h]];
  return points.map(([dx, dy]) => px(x + dx!) + ',' + px(y + dy!)).join(' ');
}
