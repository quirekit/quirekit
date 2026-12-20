import { diagramSlot } from '../../internal/diagram/compatibility/group.ts';
import { diagramLayout } from '../../internal/diagram/arrange.ts';
import { layoutDefinition, colorsDefinition, styleDefinition } from '../../internal/diagram/definitions.ts';
import { createModel } from '../../internal/diagram/model.ts';
import type { SmartArtOptions } from '../../internal/diagram/types.ts';
import { cacheType } from '../../internal/diagram/xml.ts';
import { emptyRels, nextRelId } from '../../internal/opc/index.ts';
import { REL_TYPES } from '../../internal/presentationml/index.ts';
import { NS, parseXml, serializeXml } from '../../internal/xml/index.ts';
import { INTERNAL_PACKAGE, SLIDE_PART_NAME, type SlideData, type SlideShapeData } from '../_internal-symbols.ts';
import { allocatePartNames, appendAndReturnNewShape, encode, nextShapeId, relativeTarget } from '../fn/_helpers.ts';
import { buildDiagramDrawing } from './drawing.ts';

/**
 * Create an editable graphic frame with its own data, layout, styles, colour scheme and drawing.
 * @param slide - Owning slide.
 * @param options - Position and dimensions in EMU, layout family and validated outline.
 * @returns A single new native SmartArt shape.
 */
export function addSlideSmartArt(slide: SlideData, options: SmartArtOptions): SlideShapeData {
  const { x, y, w, h, layout } = options;
  if (![x, y, w, h].every(v => Number.isSafeInteger(v) && Math.abs(v) <= 2147483647) || w <= 0 || h <= 0)
    throw new RangeError('Use integer SmartArt coordinates and positive dimensions.');
  const { doc, tree } = createModel(options);
  const boxes = diagramLayout(tree.nodes, w, h, layout);
  const owner = slide[SLIDE_PART_NAME], id = nextShapeId(slide);
  const slot = slide[INTERNAL_PACKAGE].stage(pkg => {
    if (!pkg.getPart(owner)) throw new Error('Missing SmartArt owner.');
    const rels = pkg.getRels(owner) ?? emptyRels();
    const [dm, lo, qs, cs, drawing] = nextRelId(rels.items.map(link => link.id), 5);
    const cache = buildDiagramDrawing(tree, boxes, drawing!);
    // Serialize the model after the presentation points and cache link have been added.
    const mime = 'application/vnd.openxmlformats-officedocument.drawingml.diagram';
    const parts = [
      [dm!, 'data', REL_TYPES.diagramData, mime + 'Data+xml', serializeXml(doc)],
      [lo!, 'layout', REL_TYPES.diagramLayout, mime + 'Layout+xml', layoutDefinition(layout)],
      [qs!, 'quickStyle', REL_TYPES.diagramQuickStyle, mime + 'Style+xml', styleDefinition()],
      [cs!, 'colors', REL_TYPES.diagramColors, mime + 'Colors+xml', colorsDefinition()],
      [drawing!, 'drawing', cacheType, 'application/vnd.ms-office.drawingml.diagramDrawing+xml', serializeXml(cache)],
    ] as const;
    for (const [key, stem, type, contentType, xml] of parts) {
      const target = allocatePartNames(pkg, '/ppt/diagrams/' + stem, 1)[0]!;
      pkg.addPart(target, contentType, encode(xml));
      rels.items.push({ id: key, type, targetMode: 'Internal', target: relativeTarget(owner, target) });
    }
    pkg.setRels(owner, rels);
    // All interpolated values are validated dimensions or package-generated identifiers.
    const frame = parseXml(`<p:graphicFrame xmlns:p="${NS.pml}" xmlns:a="${NS.dml}">
      <p:nvGraphicFramePr><p:cNvPr id="${id}" name="SmartArt ${id}"/><p:cNvGraphicFramePr>
        <a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>
      <p:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${w}" cy="${h}"/></p:xfrm>
      <a:graphic><a:graphicData uri="${NS.diagram}"><dgm:relIds xmlns:dgm="${NS.diagram}"
        xmlns:r="${NS.officeDocRels}" r:dm="${dm}" r:lo="${lo}" r:qs="${qs}" r:cs="${cs}"/>
      </a:graphicData></a:graphic></p:graphicFrame>`).root;
    return diagramSlot(frame, cache.root, id + 1);
  });
  return appendAndReturnNewShape(slide, slot);
}
