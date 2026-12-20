import { NS, childElements, firstChildElement, type XmlElement } from '../../internal/xml/index.ts';
import { a } from '../../internal/diagram/compatibility/branches.ts';
import { branches, layoutHierarchy } from '../../internal/diagram/layout.ts';
import { outline } from '../../internal/diagram/tree.ts';
import { descendants, dgm, get, node } from '../../internal/diagram/xml.ts';
import { SHAPE_SLIDE, SHAPE_SNAPSHOT, type SlideShapeData } from '../_internal-symbols.ts';
import { findSlideTimingElement } from '../fn/_animation-timing.ts';
import { getShapeBounds } from '../fn/shape-read-base.ts';

/**
 * Desktop clients can save straight links as a custom path with a zero extent.
 * Only project a full axis-aligned segment. Preserve other custom geometry.
 * @param props - Detached drawing properties.
 * @returns Whether the copy should be rendered as a connector.
 */
export function straightLink(props: XmlElement): boolean {
  if (get(firstChildElement(props, a('prstGeom')), 'prst') === 'line') return true;
  const geometry = firstChildElement(props, a('custGeom'));
  const transform = firstChildElement(props, a('xfrm'));
  const ext = transform && firstChildElement(transform, a('ext'));
  if (!geometry || !ext) return false;
  const w = get(ext, 'cx'), h = get(ext, 'cy');
  if (!(Number(w) > 0 && h === '0' || Number(h) > 0 && w === '0')) return false;
  const paths = firstChildElement(geometry, a('pathLst'));
  const path = paths && firstChildElement(paths, a('path'));
  if (!paths || !path || childElements(paths).length !== 1 || get(path, 'stroke') === '0' || get(path, 'stroke') === 'false') return false;
  const commands = childElements(path);
  const start = firstChildElement(path, a('moveTo')), end = firstChildElement(path, a('lnTo'));
  if (!start || !end || commands.length !== 2 || commands[0] !== start) return false;
  const from = firstChildElement(start, a('pt')), to = firstChildElement(end, a('pt'));
  if (get(from, 'x') !== '0' || get(from, 'y') !== '0' || get(to, 'x') !== w || get(to, 'y') !== h) return false;
  props.children[props.children.indexOf(geometry)] = node('a:prstGeom', { prst: 'line' }, [node('a:avLst')]);
  return true;
}

/**
 * A one-by-one diagram builds its links with the arriving node. Keep explicit
 * link targets independent and never infer ownership from arbitrary artwork.
 * @param shape - Slide frame.
 * @param root - Native data model.
 * @returns Implicit line-to-node animation aliases for supported builds.
 */
export function linkBuilds(shape: SlideShapeData, root: XmlElement) {
  const result = new Map<string, string>();
  const timing = findSlideTimingElement(shape[SHAPE_SLIDE]);
  if (!timing) return result;
  const id = String(shape[SHAPE_SNAPSHOT].id);
  if (!descendants(timing, NS.pml, 'bldGraphic').some(b => get(b, 'spid') === id &&
    descendants(b, NS.dml, 'bldDgm').some(build => get(build, 'bld') === 'one'))) return result;
  const tree = outline(root);
  if (!tree.canReflow || !tree.layout.startsWith('quire-')) return result;
  const animated = new Set(descendants(timing, NS.pml, 'spTgt').filter(t => get(t, 'spid') === id)
    .flatMap(t => descendants(t, NS.dml, 'dgm')).map(t => get(t, 'id').toLowerCase()));
  const labels = new Map<string, string>(), destinations = new Map<string, string>();
  for (const [i, item] of tree.nodes.entries()) {
    const link = tree.links.get(item.id);
    if (item.parent) destinations.set(get(link, 'parTransId'), item.id);
    // Complete the closing curve only once the final node has appeared.
    destinations.set(get(link, 'sibTransId'), tree.nodes[i + 1]?.id ?? item.id);
  }
  const connectors = new Map<string, string>();
  for (const point of tree.points) {
    if (get(point, 'type') !== 'pres') continue;
    const settings = firstChildElement(point, dgm('prSet'));
    const key = get(point, 'modelId'), association = get(settings, 'presAssocID');
    if (get(settings, 'presName') === 'node' && animated.has(key.toLowerCase())) labels.set(association, key);
    if (get(settings, 'presName') === 'conn') connectors.set(key, association);
  }

  // Our cached hierarchy uses one shared trunk and bar per sibling group.
  // Desktop regeneration replaces them with a separate elbow per transition.
  let segments: readonly { target: string }[] = [];
  if (tree.family === 'hierarchy' && [...connectors.values()].every(value => !value)) {
    const bounds = getShapeBounds(shape);
    if (bounds && bounds.w > 0 && bounds.h > 0) segments = branches(layoutHierarchy(tree.nodes, bounds.w, bounds.h));
    if (segments.length !== connectors.size) return result;
  }
  for (const [i, [key, association]] of [...connectors].entries()) {
    const target = association ? destinations.get(association) : segments[i]?.target;
    const withNode = target && labels.get(target);
    if (withNode && !animated.has(key.toLowerCase())) result.set(key, withNode);
  }
  return result;
}
