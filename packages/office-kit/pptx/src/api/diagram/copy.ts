import { cacheType, descendants, dsp, get } from '../../internal/diagram/xml.ts';
import { resolveTarget, type PartName, type Relationship } from '../../internal/opc/index.ts';
import type { OpcPackage } from '../../internal/parts/index.ts';
import { REL_TYPES } from '../../internal/presentationml/relationship-types.ts';
import { NS, getAttrValue, qname, type XmlElement } from '../../internal/xml/index.ts';
import { INTERNAL_PACKAGE, SLIDE_PART_NAME, type SlideData } from '../_internal-symbols.ts';
import { commitPartDoc, readPartDoc } from '../fn/_part-placeholders.ts';

const references = new Map([
  ['dm', REL_TYPES.diagramData], ['lo', REL_TYPES.diagramLayout],
  ['qs', REL_TYPES.diagramQuickStyle], ['cs', REL_TYPES.diagramColors],
]);

/**
 * A diagram has four frame references plus a possible fifth reference from
 * its model into the slide's relationship table. These are private to the copy.
 * @param source - Owner of the original frame.
 * @param frames - Diagram relationship elements in the detached clone.
 * @param links - Original slide relationship table.
 * @returns Private slide relationships and a deferred rebinding for their new ids.
 */
export function planDiagramCopy(source: SlideData, frames: XmlElement[], links: ReadonlyMap<string, Relationship>) {
  const pkg = source[INTERNAL_PACKAGE];
  const ids = new Set<string>();
  const bind: ((dest: OpcPackage, copies: ReadonlyMap<string, PartName>, mapped: ReadonlyMap<string, string>) => void)[] = [];
  /** @param id - Required relationship. @param type - Expected internal type. @returns The part owned by this slide. */
  function requirePart(id: string, type: string) {
    const link = links.get(id);
    if (!link || link.targetMode !== 'Internal' || link.type !== type)
      throw new Error('Missing or invalid SmartArt relationship: ' + id);
    ids.add(id);
    return resolveTarget(source[SLIDE_PART_NAME], link.target);
  }
  for (const frame of frames) {
    const dataId = getAttrValue(frame, qname('r', 'dm', NS.officeDocRels)) ?? '';
    const model = requirePart(dataId, REL_TYPES.diagramData);
    for (const [name, type] of references) {
      const id = getAttrValue(frame, qname('r', name, NS.officeDocRels));
      if (id && name !== 'dm') requirePart(id, type);
    }
    const { doc } = readPartDoc(pkg, model);
    const extensions = descendants(doc.root, dsp, 'dataModelExt');
    if (extensions.length > 1) throw new Error('Ambiguous SmartArt cache.');
    const ext = extensions[0];
    const cacheId = ext && (get(ext, 'relId') || getAttrValue(ext, qname('r', 'id', NS.officeDocRels)));
    if (ext) {
      if (!cacheId) throw new Error('Missing SmartArt drawing id.');
      // A model-owned drawing travels with the model's graph and retains its local id.
      const local = pkg.getRels(model)?.items.find(link => link.id === cacheId && link.type === cacheType);
      if (local?.targetMode === 'External') throw new Error('External SmartArt drawing.');
      if (!local) requirePart(cacheId, cacheType);
      if (!local) bind.push((dest, copies, mapped) => {
        const target = copies.get(model.toLowerCase());
        const part = target && dest.getPart(target);
        const id = mapped.get(cacheId);
        if (!part || !id) throw new Error('Incomplete SmartArt copy.');
        if (id === cacheId) return;
        ext.attrs = ext.attrs.map(attr =>
          ((!attr.name.namespaceURI && attr.name.localName === 'relId') ||
            (attr.name.namespaceURI === NS.officeDocRels && attr.name.localName === 'id'))
            ? { ...attr, value: id } : attr);
        commitPartDoc({ part, doc });
      });
    }
    bind.push((_dest, _copies, mapped) => {
      frame.attrs = frame.attrs.map(attr =>
        attr.name.namespaceURI === NS.officeDocRels && references.has(attr.name.localName) && attr.value
          ? { ...attr, value: mapped.get(attr.value)! } : attr);
    });
  }
  return { ids, bind };
}
