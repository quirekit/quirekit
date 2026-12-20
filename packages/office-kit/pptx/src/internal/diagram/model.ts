import { NS, firstChildElement, parseXml } from '../xml/index.ts';
import { definitionId } from './families.ts';
import { validateLabel } from './labels.ts';
import { outline } from './tree.ts';
import type { SmartArtOptions } from './types.ts';
import { dgm, dsp, identity, node, paragraph, put } from './xml.ts';

/** @param id - Data point identifier. @param value - Label. @returns The point, its parent link and transition points. */
export function createPoint(id: string, value: string) {
  const edge = identity(), par = identity(), sib = identity();
  return {
    point: node('dgm:pt', { modelId: id }, [
      node('dgm:prSet'), node('dgm:spPr'), node('dgm:t', {}, [node('a:bodyPr'), node('a:lstStyle'), paragraph(value)]),
    ]),
    par: node('dgm:pt', { modelId: par, type: 'parTrans', cxnId: edge }),
    sib: node('dgm:pt', { modelId: sib, type: 'sibTrans', cxnId: edge }),
    link: node('dgm:cxn', { modelId: edge, type: 'parOf', destId: id, destOrd: 0, parTransId: par, sibTransId: sib }),
  };
}

/** @param options - External outline, before any parts have been attached. @returns Detached model and validated tree. */
export function createModel(options: SmartArtOptions) {
  if (options.nodes.length < 1 || options.nodes.length > 512) throw new RangeError('Supply 1 to 512 SmartArt nodes.');
  const doc = parseXml(`<dgm:dataModel xmlns:dgm="${NS.diagram}" xmlns:a="${NS.dml}" xmlns:dsp="${dsp}">
    <dgm:ptLst/><dgm:cxnLst/><dgm:bg/><dgm:whole/></dgm:dataModel>`);
  const points = firstChildElement(doc.root, dgm('ptLst'))!;
  const edges = firstChildElement(doc.root, dgm('cxnLst'))!;
  const root = identity();
  points.children.push(node('dgm:pt', { modelId: root, type: 'doc' }, [node('dgm:prSet', {
    loTypeId: definitionId(options.layout), qsTypeId: styleId, csTypeId: colorsId,
  })]));
  // Truncate the parent stack after each descent so a skipped level cannot pick an old branch.
  const parents = [root];
  const counts = new Map<string, number>();
  for (const { text, level = 1 } of options.nodes) {
    validateLabel(text);
    if (!Number.isInteger(level) || level < 1 || level > 32 || level > parents.length ||
      (level !== 1 && options.layout !== 'hierarchy')) throw new RangeError('Invalid SmartArt outline level.');
    const id = identity();
    const { point, par, sib, link } = createPoint(id, text);
    const parent = parents[level - 1]!;
    const order = counts.get(parent) ?? 0;
    put(link, 'srcId', parent);
    put(link, 'srcOrd', String(order));
    counts.set(parent, order + 1);
    points.children.push(point, par, sib);
    edges.children.push(link);
    parents.length = level;
    parents.push(id);
  }
  const tree = outline(doc.root);
  if (!tree.canReflow) throw new Error('Cannot create the requested SmartArt diagram.');
  return { doc, tree };
}

export const styleId = 'urn:quirekit:smartart:style/solid';
export const colorsId = 'urn:quirekit:smartart:colors/ocean';
