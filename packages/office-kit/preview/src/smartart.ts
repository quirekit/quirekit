import { fitLabel } from './diagram-label.ts';
import { SANS, type TextMeasurer } from './text-layout.ts';
import { approximateDiagram, outlinePolygon } from './outline.ts';
import {
  getSmartArtBuildIds, getSmartArtPrimitives, getShapeSmartArt, layoutSmartArt, smartArtAppearance, smartArtBranches, type SlideShapeData,
} from '@quirekit/office-kit-pptx';

/**
 * Prefer the saved geometry, then lay out recognized native families.
 * @param shape - Graphic frame.
 * @param bounds - Frame on the slide, in EMU.
 * @param transform - Host rotation and reflections.
 * @param px - Host EMU-to-pixel conversion.
 * @param escape - Host text escaping.
 * @param measure - Text metrics in local pixels.
 * @param paint - Render a local shape without a slide identifier.
 * @returns SVG for an understood hierarchy, or null for other diagrams.
 */
export function renderHierarchy(
  shape: SlideShapeData, bounds: { x: number; y: number; w: number; h: number }, transform: string,
  px: (emu: number) => string, escape: (value: string) => string,
  measure: TextMeasurer, paint: (child: SlideShapeData, textFrame: boolean) => string,
): string | null {
  const { x, y, w, h } = bounds;
  if (w <= 0 || h <= 0 || !Number.isFinite(x + y + w + h)) return null;
  const model = getShapeSmartArt(shape);
  if (model?.hasDrawing) {
    const body = getSmartArtPrimitives(shape).map(item => {
      const content = paint(item.shape, item.textFrame);
      const targets = item.withNode ? item.modelId + ' ' + item.withNode : item.modelId;
      return content ? `<g data-pptx-diagram-id="${escape(targets)}">${content}</g>` : '';
    }).join('');
    if (body) return `<g data-pptx-native="graphicFrame" data-pptx-smartart="${model.family ?? 'drawing'}"${transform}>` +
      `<g transform="translate(${px(x)} ${px(y)})">${body}</g></g>`;
  }
  const preview = model?.canReflow && model.family ? null : approximateDiagram(shape, w, h);
  const family = preview?.geometry ?? model?.family;
  if (!family || (!preview && !model?.canReflow)) return null;
  const boxes = preview?.boxes ?? layoutSmartArt(model!.nodes, w, h, family);
  const approximate = preview ? ` data-pptx-smartart-approximation="${escape(preview.layout)}"` : '';
  const ids = getSmartArtBuildIds(shape);
  const boxesById = new Map(boxes.map(box => [box.id, box]));
  // Native builds target a whole branch. Give it an independent elbow
  // instead of animating the shared trunk of all siblings.
  const individual = family === 'hierarchy' && (ids.branches.size > 0 || preview?.hierarchy);
  const lines = individual ? boxes.map(box => {
    const parent = box.parent && boxesById.get(box.parent);
    if (!parent) return '';
    const mid = (parent.y + parent.h + box.y) / 2;
    const cross = (parent.x + parent.w + box.x) / 2;
    const path = preview?.hierarchy
      ? `M${px(parent.x + parent.w)} ${px(parent.y + parent.h / 2)}H${px(cross)}V${px(box.y + box.h / 2)}H${px(box.x)}`
      : `M${px(parent.x + parent.w / 2)} ${px(parent.y + parent.h)}V${px(mid)}H${px(box.x + box.w / 2)}V${px(box.y)}`;
    return `<path data-pptx-diagram-id="${escape((ids.branches.get(box.id) ?? []).join(' '))}" d="${path}"/>`;
  }).join('') : smartArtBranches(boxes).map(edge =>
    `M${px(edge.x)} ${px(edge.y)}l${px(edge.w)} ${px(edge.h)}`).join('');
  const nodes = boxes.map(box => {
    const { fill, color } = smartArtAppearance(box);
    const radius = px(Math.min(box.w, box.h) / 6);
    const points = outlinePolygon(preview, box, px);
    const rect = points ? `<polygon points="${points}" fill="#${fill}"/>` : `<rect x="${px(box.x)}" y="${px(box.y)}" width="${px(box.w)}" height="${px(box.h)}" rx="${radius}" fill="#${fill}"/>`;
    // Reserve the narrowest width of tapered bands and chevrons. The
    // enclosing frame owns the only transform and the native build target.
    const inset = preview?.chevron ? Math.min(box.w/5,box.h/2) : preview?.tapered ? preview.inset : 0;
    const width = Number(px(Math.max(1,box.w-2*inset))) * 0.87;
    const height = Number(px(box.h)) * 0.85;
    const {lines,size,step} = fitLabel(box.text,width,height,measure);
    const cx = px(box.x+box.w/2);
    const cy = Number(px(box.y+box.h/2));
    const label = lines.length === 1 ? escape(lines[0]!) : lines.map((line,i) => {
      const y = (cy + (i-(lines.length-1)/2)*step).toFixed(2);
      return `<tspan x="${cx}" y="${y}">${escape(line)}</tspan>`;
    }).join('');
    const targets = [box.id, ...(ids.nodes.get(box.id) ?? [])].join(' ');
    return `<g data-pptx-diagram-id="${escape(targets)}">` + rect +
      `<text x="${cx}" y="${cy}" fill="#${color}" font-family="${SANS}, sans-serif" aria-label="${escape(box.text)}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${label}</text></g>`;
  });
  const connectors = individual ? lines : `<path d="${lines}"/>`;
  return `<g data-pptx-native="graphicFrame" data-pptx-smartart="${family}"${approximate}${transform}>` +
    `<g transform="translate(${px(x)} ${px(y)})"><g fill="none" stroke="#7398B7" stroke-width="${px(15875)}">${connectors}</g>${nodes.join('')}</g></g>`;
}
