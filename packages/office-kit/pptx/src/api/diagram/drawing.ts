import { nextRelId } from '../../internal/opc/index.ts';
import { NS, firstChildElement, parseXml, serializeXml } from '../../internal/xml/index.ts';
import { rebuildDrawing } from '../../internal/diagram/cache.ts';
import { cacheType, dgm, dsp, node } from '../../internal/diagram/xml.ts';
import type { DiagramBox } from '../../internal/diagram/types.ts';
import type { outline } from '../../internal/diagram/tree.ts';
import { INTERNAL_PACKAGE, SLIDE_PART_NAME, type SlideData } from '../_internal-symbols.ts';
import { allocatePartNames, encode, relativeTarget } from '../fn/_helpers.ts';
import type { PartDoc } from '../fn/_part-placeholders.ts';

/**
 * Some producers keep only the model and their layout-specific presentation
 * points. Once those points are regenerated, a reader needs the matching drawing.
 * Commit it together with its slide relationship and the data-model reference.
 * @param slide - Owner of the graphic frame.
 * @param data - Detached model with the updated hierarchy.
 * @param tree - Validated outline referencing that same model.
 * @param boxes - Frame-local layout.
 * @param ids - Presentation points retained for animation.
 */
export function attachDrawing(slide: SlideData, data: PartDoc, tree: ReturnType<typeof outline>, boxes: DiagramBox[], ids?: ReadonlyMap<string, string>): void {
  const owner = slide[SLIDE_PART_NAME];
  slide[INTERNAL_PACKAGE].stage(pkg => {
    const rels = pkg.getRels(owner);
    if (!rels) throw new Error('Missing SmartArt slide relationships.');
    const id = nextRelId(rels.items.map(rel => rel.id));
    const target = allocatePartNames(pkg, '/ppt/diagrams/drawing', 1)[0]!;
    const doc = buildDiagramDrawing(tree, boxes, id, ids);
    const model = pkg.getPart(data.part.name);
    if (!model) throw new Error('Missing diagram data.');
    model.data = encode(serializeXml(data.doc));
    pkg.addPart(target, 'application/vnd.ms-office.drawingml.diagramDrawing+xml', encode(serializeXml(doc)));
    rels.items.push({ id, type: cacheType, target: relativeTarget(owner, target), targetMode: 'Internal' });
    pkg.setRels(owner, rels);
  });
}

/** @param tree - Detached model. @param boxes - Frame-local geometry. @param id - Slide drawing relationship. @param ids - Retained presentation ids. @returns The matching native cache. */
export function buildDiagramDrawing(tree: ReturnType<typeof outline>, boxes: DiagramBox[], id: string, ids?: ReadonlyMap<string, string>) {
  const doc = parseXml(`<dsp:drawing xmlns:dsp="${dsp}" xmlns:a="${NS.dml}">
    <dsp:spTree><dsp:nvGrpSpPr><dsp:cNvPr id="0" name=""/><dsp:cNvGrpSpPr/></dsp:nvGrpSpPr>
    <dsp:grpSpPr/></dsp:spTree></dsp:drawing>`);
  rebuildDrawing(tree, doc.root, boxes, ids);
  let list = firstChildElement(tree.root, dgm('extLst'));
  if (!list) tree.root.children.push(list = node('dgm:extLst'));
  list.children.push(node('a:ext', { uri: dsp }, [node('dsp:dataModelExt', { relId: id, minVer: NS.diagram })]));
  return doc;
}
