import { outline } from '../../internal/diagram/tree.ts';
import type { SmartArtTextEdit } from '../../internal/diagram/types.ts';
import { replacementPattern, replacementText, TOKEN_PATTERN } from '../../internal/drawingml/text-body-mutation.ts';
import { SLIDE_SHAPES, type SlideData, type SlideShapeData } from '../_internal-symbols.ts';
import { diagramSource } from './source.ts';
import { replaceSmartArtText } from './updates.ts';

/**
 * @param slide - Owner of the native frames.
 * @param from - Literal query, expression or token dictionary.
 * @param to - JavaScript replacement for a free-text query.
 * @returns Number of changed native labels, excluding cached and portable copies.
 */
export function replaceDiagramText(slide: SlideData, from: string | RegExp | Record<string, string>, to = ''): number {
  const tokens = typeof from !== 'string' && !(from instanceof RegExp) ? from : null;
  const pattern = typeof from === 'string' || from instanceof RegExp ? replacementPattern(from) : TOKEN_PATTERN;
  const updates = new Map<SlideShapeData, SmartArtTextEdit[]>();
  let count = 0;
  for (const shape of slide[SLIDE_SHAPES]) {
    const source = diagramSource(shape);
    if (!source) continue;
    const edits: SmartArtTextEdit[] = [];
    for (const { id, text: before } of outline(source.data.doc.root).nodes) {
      const previous = edits.length;
      for (const match of before.matchAll(pattern)) {
        if (tokens && !Object.hasOwn(tokens, match[1]!)) continue;
        const text = tokens ? tokens[match[1]!] ?? '' : replacementText(before, match, to);
        if (text !== match[0]) edits.push({ id, before, start: match.index, end: match.index + match[0].length, text });
      }
      if (previous < edits.length) count++;
    }
    if (edits.length) updates.set(shape, edits);
  }
  replaceSmartArtText(updates);
  return count;
}
