import { firstChildElement, text, textContent, type XmlElement } from '../xml/index.ts';
import { descendants, dgm, dsp, get, label, node, paragraph, runs } from './xml.ts';
import { patchRuns } from './text/ranges.ts';
import type { SmartArtEdit, SmartArtTextEdit } from './types.ts';
import type { outline } from './tree.ts';

/** @param value - A single logical label. */
export function validateLabel(value: string): void {
  if (!value.trim() || value.length > 8192 || /[\u0000-\u001f\ud800-\udfff\ufffe\uffff]/u.test(value)) throw new Error('Use a non-empty single-line label.');
}

/**
 * Resolve the drawing using model identifiers. Repeated text in separate branches
 * must never cause a different cached label to change.
 * @param tree - Current outline and presentation points.
 * @param cache - Optional drawing root.
 * @param change - Whole label or a specific one-based text run.
 * @param ranges - Optional spans preserving all unaffected formatting.
 */
export function rename(tree: ReturnType<typeof outline>, cache: XmlElement | undefined, change: Extract<SmartArtEdit, { op: 'text' }>, ranges?: readonly SmartArtTextEdit[]): void {
  const point = tree.data.get(change.id);
  if (!point) throw new Error('Unknown SmartArt point.');
  validateLabel(change.text);
  const original = label(point);
  const source = runs(point);
  const index = change.run === undefined ? null : change.run - 1;
  const old = index === null ? original : source[index] ? textContent(source[index]!) : undefined;
  if (old === undefined || (change.before !== undefined && old !== change.before)) throw new Error('The SmartArt label changed. Read it again.');
  const targets = [point];
  if (cache && descendants(cache, dsp, 'sp').length) {
    const ids = new Set([change.id]);
    for (const p of tree.points)
      if (get(p, 'type') === 'pres' && get(firstChildElement(p, dgm('prSet')), 'presAssocID') === change.id) ids.add(get(p, 'modelId'));
    for (const link of tree.edges)
      if (get(link, 'type') === 'presOf' && get(link, 'srcId') === change.id) ids.add(get(link, 'destId'));
    const shapes = descendants(cache, dsp, 'sp');
    let candidates = shapes.filter(s => ids.has(get(s, 'modelId')) && label(s) === original);
    // A presentation shape can concatenate labels from several data points.
    // When it does, touch only the selected point's unique run in that shape.
    if (!candidates.length && original && source.length === 1) {
      const matches = shapes.filter(s => ids.has(get(s, 'modelId'))).flatMap(runs).filter(r => textContent(r) === original);
      if (matches.length === 1) {
        matches[0]!.children = [text(change.text)];
        source[0]!.children = [text(change.text)];
        return;
      }
    }
    // Some legacy files omitted the presentation associations. Only fall back
    // to text when both source and drawing make that identity unambiguous.
    if (!candidates.length && original && !shapes.some(s => ids.has(get(s, 'modelId')) && label(s)) && tree.nodes.filter(n => n.text === original).length === 1)
      candidates = shapes.filter(s => label(s) === original);
    if (candidates.length !== 1) throw new Error('Cannot identify a unique SmartArt drawing label.');
    targets.push(candidates[0]!);
  }
  for (const target of targets) {
    const values = runs(target);
    if (index !== null) {
      if (!values[index] || textContent(values[index]!) !== old) throw new Error('Drawing text runs differ from the diagram.');
      values[index]!.children = [text(change.text)];
    } else if (values.length && ranges) {
      patchRuns(values, ranges);
      if (label(target) !== change.text) throw new Error('SmartArt replacement did not match the source.');
    } else if (values.length) {
      values.forEach((value, i) => { value.children = [text(i === 0 ? change.text : '')]; });
    } else if (target === point) {
      const body = firstChildElement(point, dgm('t'));
      if (body) body.children.push(paragraph(change.text));
      else point.children.push(node('dgm:t', {}, [node('a:bodyPr'), node('a:lstStyle'), paragraph(change.text)]));
    } else throw new Error('The drawing has no editable label.');
  }
}
