import {
  NS, allChildElements, cloneElement, elem, firstChildElement, parseXml, qname, type XmlElement,
} from '../../xml/index.ts';
import { dsp, get, put } from '../xml.ts';
import { a, groupName, p, syncTransform } from './branches.ts';

/**
 * Copy the shared DrawingML geometry and runs, replacing only diagram-specific
 * containers. The diagram's model ids and drawing-local ids do not belong to a slide.
 * @param entry - One generated cached line or labelled node.
 * @param id - Presentation shape id.
 * @returns Independent presentation shape.
 */
export function portable(entry: XmlElement, id: string) {
  const sp = elem(p('sp'));
  const info = elem(p('cNvPr'));
  put(info, 'id', id);
  put(info, 'name', 'SmartArt ' + id);
  sp.children.push(elem(p('nvSpPr'), { children: [info, elem(p('cNvSpPr')), elem(p('nvPr'))] }));
  for (const name of ['spPr', 'style', 'txBody']) {
    const source = firstChildElement(entry, qname('dsp', name, dsp));
    if (!source) continue;
    const copy = cloneElement(source);
    copy.name = p(name);
    sp.children.push(copy);
  }
  return sp;
}

/**
 * Project a native cache into a standard group, for consumers without a layout engine.
 * @param frame - Live graphic frame, retained by reference in the choice.
 * @param drawing - Generated cache with geometry in frame-local EMU.
 * @param next - First unallocated shape id on this slide.
 * @param old - Existing fallback, used to retain its children's ids.
 * @param labelsOnly - Keep the original scale after an intervening resize.
 * @returns A single shape slot.
 */
export function diagramSlot(frame: XmlElement, drawing: XmlElement, next: number, old?: XmlElement, labelsOnly = false) {
  const slot = parseXml(`<mc:AlternateContent xmlns:mc="${NS.mc}" xmlns:dgm="${NS.diagram}">
    <mc:Choice Requires="dgm"/><mc:Fallback><p:grpSp xmlns:p="${NS.pml}" xmlns:a="${NS.dml}">
      <p:nvGrpSpPr><p:cNvPr/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
    </p:grpSp></mc:Fallback></mc:AlternateContent>`).root;
  firstChildElement(slot, qname('mc', 'Choice', NS.mc))!.children.push(frame);
  const fallback = firstChildElement(slot, qname('mc', 'Fallback', NS.mc))!;
  const group = firstChildElement(fallback, p('grpSp'))!;
  const source = firstChildElement(firstChildElement(frame, p('nvGraphicFramePr'))!, p('cNvPr'))!;
  const info = firstChildElement(firstChildElement(group, p('nvGrpSpPr'))!, p('cNvPr'))!;
  put(info, 'id', get(source, 'id'));
  put(info, 'name', groupName);
  const props = old && firstChildElement(old, p('grpSpPr'));
  const xfrm = props && firstChildElement(props, a('xfrm'));
  syncTransform(frame, group, labelsOnly && xfrm ? firstChildElement(xfrm, a('chExt')) : null);

  const existing = old ? allChildElements(old, p('sp')) : [];
  const tree = firstChildElement(drawing, qname('dsp', 'spTree', dsp))!;
  const shapes = allChildElements(tree, qname('dsp', 'sp', dsp));
  shapes.forEach((entry, index) => {
    const previous = existing[index];
    const nv = previous && firstChildElement(previous, p('nvSpPr'));
    const reused = nv && get(firstChildElement(nv, p('cNvPr')), 'id');
    const id = reused || String(next++);
    if (!Number.isSafeInteger(Number(id)) || Number(id) > 4294967295) throw new RangeError('No free SmartArt shape id.');
    group.children.push(portable(entry, id));
  });
  return slot;
}
