import { readGroupChildren } from '../../internal/presentationml/index.ts';
import { NS, allChildElements, elem, firstChildElement, qname, type XmlElement } from '../../internal/xml/index.ts';
import { a, p } from '../../internal/diagram/compatibility/branches.ts';
import { portable } from '../../internal/diagram/compatibility/group.ts';
import { dgm, descendants, dsp, get, put } from '../../internal/diagram/xml.ts';
import { SHAPE_ELEMENT, SHAPE_IMAGE_OWNER, SHAPE_SLIDE, SHAPE_SNAPSHOT, type SlideShapeData } from '../_internal-symbols.ts';
import { outline } from '../../internal/diagram/tree.ts';
import { linkBuilds, straightLink } from './links.ts';
import { diagramData, diagramSource } from './source.ts';

/** @param transform - Frame-local transform. @returns Its center and size in EMU. */
function box(transform?: XmlElement | null) {
  if (!transform) return null;
  const off = firstChildElement(transform, a('off')), ext = firstChildElement(transform, a('ext'));
  const w = Number(get(ext, 'cx')), h = Number(get(ext, 'cy'));
  const x = Number(get(off, 'x')) + w / 2, y = Number(get(off, 'y')) + h / 2;
  if (!off || w <= 0 || h <= 0 || !Number.isFinite(x + y + w + h)) return null;
  return { x, y, w, h, angle: (Number(get(transform, 'rot')) || 0) / 60000 };
}

/**
 * Convert the drawing's absolute text box into margins on the detached shape.
 * @param source - Original diagram shape with an optional text transform.
 * @param copy - Its independent presentation equivalent.
 * @returns Whether the text box is now explicit.
 */
function projectText(source: XmlElement, copy: XmlElement): boolean {
  const tx = firstChildElement(copy, p('txBody'));
  const body = tx && firstChildElement(tx, a('bodyPr'));
  const props = firstChildElement(copy, p('spPr'));
  const outer = box(props && firstChildElement(props, a('xfrm')));
  const inner = box(firstChildElement(source, qname('dsp', 'txXfrm', dsp)));
  if (!body || !outer || !inner) return false;
  const turn = (inner.angle % 360 + 360) % 360;
  if (turn === 90 || turn === 270) put(body, 'vert', turn === 90 ? 'vert' : 'vert270');
  else if (turn !== 0) return false;

  // Undo rotation before comparing the two boxes. Text directions swap the axes at a quarter turn.
  const theta = -(outer.angle + turn) * Math.PI / 180;
  const dx = inner.x - outer.x, dy = inner.y - outer.y;
  const x = dx * Math.cos(theta) - dy * Math.sin(theta), y = dx * Math.sin(theta) + dy * Math.cos(theta);
  const w = turn ? outer.h : outer.w, h = turn ? outer.w : outer.h;
  const left = (w - inner.w) / 2, top = (h - inner.h) / 2;
  const margins = [left + x, top + y, left - x, top - y];
  const keys = ['lIns', 'tIns', 'rIns', 'bIns'];
  const values = margins.map((offset, i) => Math.round(offset + Number(get(body, keys[i]!) || (i % 2 ? 45720 : 91440))));
  if (values.every(v => Number.isSafeInteger(v) && v >= 0) && values[0]! + values[2]! < w && values[1]! + values[3]! < h) {
    keys.forEach((key, i) => put(body, key, String(values[i])));
    return true;
  }
  return false;
}

/**
 * Project drawing primitives without exposing the package XML or assigning slide ids.
 * Image fills retain the drawing as their relationship owner. Nested frames stay opaque.
 * @param shape - Original diagram frame.
 * @returns Read-only drawing views in local paint order. Missing drawings have no primitives.
 */
export function getSmartArtPrimitives(shape: SlideShapeData): readonly { modelId: string; withNode?: string; shape: SlideShapeData; textFrame: boolean }[] {
  try {
    const source = diagramSource(shape);
    const drawing = source?.cache;
    const root = drawing?.doc.root;
    const tree = root && firstChildElement(root, qname('dsp', 'spTree', dsp));
    if (!source || !drawing || !tree) return [];
    const follows = linkBuilds(shape, source.data.doc.root);
    const items = allChildElements(tree, qname('dsp', 'sp', dsp));
    const explicit = new Set<XmlElement>();
    const children = items.map((item, i) => {
      const detached = portable(item, String(i + 1));
      // Native drawing lines often have a zero extent on one axis. A
      // connector still paints that segment, while an empty rectangle does not.
      const props = firstChildElement(detached, p('spPr'));
      if (props && straightLink(props)) {
        detached.name = p('cxnSp');
        const nv = firstChildElement(detached, p('nvSpPr'))!;
        nv.name = p('nvCxnSpPr');
        firstChildElement(nv, p('cNvSpPr'))!.name = p('cNvCxnSpPr');
      }
      if (projectText(item, detached)) explicit.add(detached);
      return detached;
    });
    const group = elem(p('grpSp'), { children });
    return readGroupChildren(group).map((child, i) => {
      const modelId = get(items[i], 'modelId');
      const withNode = follows.get(modelId);
      return {
        modelId, ...(withNode && { withNode }), textFrame: explicit.has(child.element),
        shape: { [SHAPE_SLIDE]: shape[SHAPE_SLIDE], [SHAPE_IMAGE_OWNER]: drawing.part.name, [SHAPE_ELEMENT]: child.element, [SHAPE_SNAPSHOT]: child },
      };
    });
  } catch { return []; }
}

/**
 * Associate regenerated geometry with presentation points, including the
 * transition between a parent and each child of an organization chart.
 * @param shape - Frame without an external drawing.
 * @returns Presentation ids indexed by data id and by destination of a branch.
 */
export function getSmartArtBuildIds(shape: SlideShapeData) {
  const nodes = new Map<string, string[]>(), branches = new Map<string, string[]>();
  const root = diagramData(shape)?.root;
  if (!root) return { nodes, branches };
  const target = new Map<string, string>();
  for (const link of descendants(root, NS.diagram, 'cxn')) {
    const transition = get(link, 'parTransId');
    if (transition) target.set(transition, get(link, 'destId'));
  }
  for (const point of descendants(root, NS.diagram, 'pt')) {
    if (get(point, 'type') !== 'pres') continue;
    const associated = get(firstChildElement(point, dgm('prSet')), 'presAssocID');
    const destination = target.get(associated);
    const bag = destination ? branches : nodes, key = destination || associated;
    if (!key) continue;
    const list = bag.get(key) ?? [];
    list.push(get(point, 'modelId'));
    bag.set(key, list);
  }
  return { nodes, branches };
}

/**
 * @param shape - Native frame whose saved drawing could not be projected.
 * @returns A bounded, connected outline for read-only display, independent of reflow permission.
 */
export function getSmartArtPreviewOutline(shape: SlideShapeData) {
  try {
    const source = diagramData(shape);
    if (!source) return null;
    const { valid, nodes, layout } = outline(source.root);
    return valid && nodes.some(n => n.text.trim()) ? { nodes, layout } : null;
  } catch { return null; }
}
