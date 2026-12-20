import { NS, allChildElements, firstChildElement, qname, text, type XmlElement } from '../xml/index.ts';
import { branches, appearance } from './layout.ts';
import { append } from './structure.ts';
import type { DiagramBox } from './types.ts';
import type { outline } from './tree.ts';
import { dsp, get, identity, node } from './xml.ts';

/** @param value - Opaque hex color without #. @returns A DrawingML fill. */
const fill = (value: string) => node('a:solidFill', {}, [node('a:srgbClr', { val: value })]);

/**
 * @param id - Corresponding presentation point.
 * @param number - Nonvisual shape id in this drawing.
 * @param box - Diagram-relative rectangle or line.
 * @param item - Associated data for a label. Absent for connecting lines.
 * @returns A cached drawing shape in the same coordinate space as its frame.
 */
function drawing(id: string, number: number, box: { x: number; y: number; w: number; h: number }, item?: DiagramBox) {
  const { x, y, w, h } = box;
  const shape = node('dsp:sp', { modelId: id }, [
    node('dsp:nvSpPr', {}, [node('dsp:cNvPr', { id: number, name: 'Shape ' + number }), node('dsp:cNvSpPr')]),
    node('dsp:spPr', {}, [
      node('a:xfrm', { ...(w < 0 && { flipH: 1 }), ...(h < 0 && { flipV: 1 }) }, [
        node('a:off', { x: Math.min(x, x + w), y: Math.min(y, y + h) }),
        node('a:ext', { cx: Math.abs(w), cy: Math.abs(h) }),
      ]),
      node('a:prstGeom', { prst: item ? 'roundRect' : 'line' }, [node('a:avLst')]),
      item ? fill(appearance(item).fill) : node('a:noFill'),
      node('a:ln', { w: 15875 }, [item ? node('a:noFill') : fill('7398B7')]),
    ]),
  ]);
  if (item) {
    const { size } = appearance(item);
    shape.children.push(node('dsp:txBody', {}, [
      node('a:bodyPr', { anchor: 'ctr', lIns: 0, rIns: 0, tIns: 0, bIns: 0 }, [node('a:normAutofit')]),
      node('a:lstStyle'), node('a:p', {}, [
        node('a:pPr', { algn: 'ctr' }),
        node('a:r', {}, [node('a:rPr', { sz: size }, [fill(appearance(item).color)]), node('a:t', {}, [text(item.text)])]),
      ]),
    ]));
  }
  return shape;
}

/**
 * Regenerate derived presentation points and the corresponding cache together.
 * Original data points, layout rules, style and color parts remain authoritative.
 * @param tree - Validated data tree stripped of old presentation points.
 * @param root - Drawing cache root.
 * @param boxes - Layout positions in the original graphic frame.
 * @param ids - Presentation points retained for animated diagrams.
 */
export function rebuildDrawing(tree: ReturnType<typeof outline>, root: XmlElement, boxes: DiagramBox[], ids?: ReadonlyMap<string, string>): void {
  const spTree = firstChildElement(root, qname('dsp', 'spTree', dsp));
  if (!spTree || !tree.edgeList) throw new Error('Cannot edit this SmartArt drawing.');
  const old = new Set(allChildElements(spTree, qname('dsp', 'sp', dsp)));
  spTree.children = spTree.children.filter(child => child.kind !== 'element' || !old.has(child));
  const presId = get(tree.doc && firstChildElement(tree.doc, qname('dgm', 'prSet', NS.diagram)), 'loTypeId');
  const rootId = identity();
  append(tree.pointList, node('dgm:pt', { modelId: rootId, type: 'pres' },
    [node('dgm:prSet', { presAssocID: tree.rootId, presName: 'root' })]));
  append(tree.edgeList, node('dgm:cxn', { modelId: identity(), type: 'presOf', srcId: tree.rootId, destId: rootId, srcOrd: 0, destOrd: 0, presId }));
  const segments = branches(boxes);
  const linked = tree.family === 'process' || tree.family === 'cycle';
  const transitionIds = new Set(tree.points.filter(p => get(p, 'type') === 'sibTrans').map(p => get(p, 'modelId')));
  /**
   * @param order - Presentation order, independent of paint order.
   * @param source - Content or sibling transition represented by this shape.
   * @param connector - True for a line behind the content.
   * @returns Presentation id referenced by both the model and the drawing.
   */
  function present(order: number, source: string, connector: boolean) {
    const id = (!connector ? ids?.get(source) : undefined) ?? identity();
    const style = connector ? { presName: 'conn', presStyleLbl: 'conn' } : { presName: 'node', presStyleLbl: 'node0' };
    append(tree.pointList, node('dgm:pt', { type: 'pres', modelId: id }, [
      node('dgm:prSet', { ...(source && { presAssocID: source }), ...style }),
    ]));
    append(tree.edgeList!, node('dgm:cxn', { modelId: identity(), type: 'presParOf', srcId: rootId, destId: id, srcOrd: order, destOrd: 0, presId }));
    if (source) append(tree.edgeList!, node('dgm:cxn', { modelId: identity(), type: 'presOf', srcId: source, destId: id, srcOrd: 0, destOrd: 0, presId }));
    return id;
  }
  // Draw connectors first, but interleave them with content in the layout
  // graph so desktop regeneration can locate each sibling transition.
  let nextId = 1;
  for (const [i, segment] of segments.entries()) {
    const source = linked ? get(tree.links.get(boxes[i]!.id), 'sibTransId') : '';
    if (linked && !transitionIds.has(source)) throw new Error('Missing SmartArt sibling transition.');
    const id = present(linked ? i * 2 + 1 : i, source, true);
    append(spTree, drawing(id, nextId++, segment));
  }
  for (const [i, box] of boxes.entries()) {
    const order = linked ? i + Math.min(i, segments.length) : i + segments.length;
    append(spTree, drawing(present(order, box.id, false), nextId++, box, box));
  }
}
