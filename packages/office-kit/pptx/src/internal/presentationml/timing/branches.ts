import {
  NS, childElements, cloneElement, firstChildElement, getAttrValue, isAlternateContent,
  parseXml, qname, qnameEquals, serializeFragment, serializeXml, walkElements, withPrefixDecls,
  type XmlDocument, type XmlElement,
} from '../../xml/index.ts';

const timingName = qname('p', 'timing', NS.pml);
const choiceName = qname('mc', 'Choice', NS.mc);
const fallbackName = qname('mc', 'Fallback', NS.mc);
const targetName = qname('p14', 'bmkTgt', NS.p14);
const shapeName = qname('p', 'spTgt', NS.pml);
const envelopes = new WeakMap<XmlElement, (active: XmlElement) => XmlElement>();

/** @param timing - Active sequence tree. @returns Whether a named media condition requires the Office 2010 choice. */
function hasBookmarks(timing: XmlElement) {
  let found = false;
  walkElements(timing, item => {
    if (qnameEquals(item.name, targetName)) found = true;
    return !found;
  });
  return found;
}

/** @param active - Extended timing tree. @returns A click on the media shape in place of each unsupported bookmark. */
function asClicks(active: XmlElement) {
  const legacy = cloneElement(active);
  walkElements(legacy, item => {
    if (!qnameEquals(item.name, targetName)) return;
    item.name = shapeName;
    item.prefixDecls.delete('p14');
    item.attrs = item.attrs.filter(a => a.name.localName === 'spid' && !a.name.namespaceURI);
  });
  return legacy;
}

/**
 * Present only one timing tree to all animation and media operations. A slide can
 * also contain independent transition and shape choices. Leave those in place.
 * @param doc - Parsed slide, before creating its public shape handles.
 */
export function openTimingChoice(doc: XmlDocument): void {
  const root = doc.root;
  if (firstChildElement(root, timingName)) return;
  for (const slot of root.children) {
    if (slot.kind !== 'element' || !isAlternateContent(slot)) continue;
    const choice = firstChildElement(slot, choiceName);
    const fallback = firstChildElement(slot, fallbackName);
    if (!choice || !fallback || childElements(slot).length !== 2 || childElements(choice).length !== 1) continue;
    const required = getAttrValue(choice, qname('', 'Requires', ''))?.trim();
    const scope = withPrefixDecls(withPrefixDecls(root.prefixDecls, slot), choice);
    if (!required || scope.get(required) !== NS.p14) continue;
    const active = firstChildElement(choice, timingName);
    const old = firstChildElement(fallback, timingName);
    if (!active || !old) continue;
    const managed = hasBookmarks(active) && fallback.children.length === 1 &&
      serializeFragment(old) === serializeFragment(asClicks(active));
    // Preserve opaque producer-specific fallbacks and any namespace bindings on
    // the envelope. Only a matching generated click tree is safe to regenerate.
    envelopes.set(root, current => {
      if (managed && !hasBookmarks(current)) return current;
      const next = { ...choice, children: choice.children.map(c => c === active ? current : c) };
      const legacy = managed ? { ...fallback, children: [asClicks(current)] } : fallback;
      return { ...slot, children: slot.children.map(c => c === choice ? next : c === fallback ? legacy : c) };
    });
    root.children[root.children.indexOf(slot)] = active;
    return;
  }
}

/** @param active - Current time tree. @returns An Office 2010 timing choice with a single click-based fallback. */
function wrap(active: XmlElement) {
  if (!hasBookmarks(active)) return active;
  const slot = parseXml(`<mc:AlternateContent xmlns:mc="${NS.mc}" xmlns:p14="${NS.p14}"><mc:Choice Requires="p14"/><mc:Fallback/></mc:AlternateContent>`).root;
  firstChildElement(slot, choiceName)!.children.push(active);
  firstChildElement(slot, fallbackName)!.children.push(asClicks(active));
  return slot;
}

/**
 * Project the active time tree at the serialization boundary without replacing
 * any live shape or animation handles.
 * @param doc - In-memory slide document.
 * @returns Slide XML including its compatibility choice when required.
 */
export function serializeSlideDocument(doc: XmlDocument): string {
  const { root } = doc;
  const active = firstChildElement(root, timingName);
  if (!active) return serializeXml(doc);
  const slot = (envelopes.get(root) ?? wrap)(active);
  if (slot === active) return serializeXml(doc);
  return serializeXml({ ...doc, root: { ...root, children: root.children.map(c => c === active ? slot : c) } });
}
