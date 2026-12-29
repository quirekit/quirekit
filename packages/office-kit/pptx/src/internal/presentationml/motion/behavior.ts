import { NS, attr, elem, firstChildElement, getAttrValue, qname, text, type XmlElement } from '../../xml/index.ts';
import { motionPathEndpoint } from './geometry.ts';

/** @param name - PresentationML local name. @returns Qualified name. */
const p = (name: string) => qname('p', name, NS.pml);
/** @param name - Unqualified attribute name. @returns Qualified name. */
const key = (name: string) => qname('', name, '');

/**
 * @param shape - Target drawing id.
 * @param path - Validated, slide-relative commands.
 * @param type - Native start condition.
 * @param delay - Initial delay in milliseconds.
 * @returns An unnumbered effect for the shared timing builder.
 */
export function motionNode(shape: number, path: string, type: string, delay: number): XmlElement {
  const target = elem(p('spTgt'), { attrs: [attr(key('spid'), String(shape))] });
  const coordinates = ['ppt_x', 'ppt_y'].map(name => elem(p('attrName'), { children: [text(name)] }));
  const behavior = elem(p('cBhvr'), { children: [
    elem(p('cTn'), { attrs: [attr(key('dur'), '1000'), attr(key('fill'), 'hold')] }),
    elem(p('tgtEl'), { children: [target] }),
    elem(p('attrNameLst'), { children: coordinates }),
  ] });
  const motion = elem(p('animMotion'), {
    attrs: [attr(key('origin'), 'layout'), attr(key('pathEditMode'), 'relative'), attr(key('path'), path)],
    children: [behavior],
  });
  return elem(p('cTn'), {
    attrs: [
      attr(key('presetID'), '0'), attr(key('presetClass'), 'path'), attr(key('presetSubtype'), '0'),
      attr(key('fill'), 'hold'), attr(key('grpId'), '0'), attr(key('nodeType'), type),
    ],
    children: [
      elem(p('stCondLst'), { children: [elem(p('cond'), { attrs: [attr(key('delay'), String(delay))] })] }),
      elem(p('childTnLst'), { children: [motion] }),
    ],
  });
}

/** @param node - Effect time node. @returns A single layout-relative motion behavior. */
function singleMotion(node: XmlElement) {
  if (getAttrValue(node, key('presetClass')) !== 'path') return;
  const children = firstChildElement(node, p('childTnLst'))?.children.filter(item => item.kind === 'element');
  const motion = children?.[0];
  if (children?.length !== 1 || !motion || motion.name.namespaceURI !== NS.pml || motion.name.localName !== 'animMotion') return;
  const path = getAttrValue(motion, key('path'));
  if (!path || getAttrValue(motion, key('origin')) !== 'layout' ||
      getAttrValue(motion, key('pathEditMode')) !== 'relative' || !firstChildElement(motion, p('cBhvr'))) return;
  return { motion, path };
}

/** @param node - Effect time node. @returns An editable path in the authoring grammar. */
export function motionBehavior(node: XmlElement) {
  const value = singleMotion(node);
  return value && motionPathEndpoint(value.path) ? value : undefined;
}

/**
 * Some producers emit exponent notation, nonzero starts and no end token.
 * Accept only a single absolute line, retaining the original path verbatim.
 * @param node - Effect time node.
 * @returns Start and end in fractions of slide width and height.
 */
export function readLinearMotion(node: XmlElement): readonly [number,number,number,number] | undefined {
  const value = singleMotion(node);
  if (!value || value.path.length > 1024) return;
  const tokens = value.path.trim().split(/\s+/u);
  if (tokens.at(-1) === 'E') tokens.pop();
  if (tokens.length !== 6 || tokens[0] !== 'M' || tokens[3] !== 'L') return;
  const coordinates = [tokens[1]!,tokens[2]!,tokens[4]!,tokens[5]!];
  if (coordinates.some(s => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/u.test(s) || Math.abs(Number(s)) > 10)) return;
  return [Number(tokens[1]),Number(tokens[2]),Number(tokens[4]),Number(tokens[5])];
}
