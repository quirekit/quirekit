import { SANS, type TextMeasurer } from './text-layout.ts';

const words = new Intl.Segmenter(undefined,{granularity:'word'});
const clusters = new Intl.Segmenter(undefined,{granularity:'grapheme'});
const leading = 1.22;
const referenceSize = 24;

/**
 * @param line - One explicit paragraph.
 * @returns Words with their surrounding punctuation, so commas and closing
 * brackets do not become a line of their own.
 */
function tokens(line: string) {
  const result: string[] = [];
  let prefix = '';
  for (const {segment} of words.segment(line)) {
    for (const part of segment.split(/(?<=\.)/u)) {
      if (/^[“‘（(【《「]+$/u.test(part)) { prefix += part; continue; }
      if (!prefix && result.length && /^[.,!?;:，。！？、；：）)】》」”’]+$/u.test(part)) {
        result[result.length-1] += part;
      } else {
        result.push(prefix + part);
        prefix = '';
      }
    }
  }
  if (prefix) result.push(prefix);
  return result;
}

/**
 * Fit the available lines before shrinking a diagram label. Measure each
 * token once at the reference size, then solve in local CSS pixels. A word
 * can split only between graphemes, including joined emoji and combining marks.
 * @param value - Model text with explicit line breaks.
 * @param width - Safe interior width in CSS pixels.
 * @param height - Safe interior height in CSS pixels.
 * @param measure - Preview host's text metrics.
 * @returns Centered text rows and an unscaled local font size.
 */
export function fitLabel(value: string, width: number, height: number, measure: TextMeasurer) {
  const font = {family:SANS,sizePx:referenceSize,bold:false,italic:false,letterSpacingPx:0};
  const widths = new Map<string,number>();
  /** @param part - Word or grapheme. @returns Its advance at reference size. */
  function advance(part: string) {
    let result = widths.get(part);
    if (result === undefined) {
      result = measure(part,font).widthPx;
      widths.set(part,result);
    }
    return result;
  }

  // Keep words intact when they can fit at a readable size. Identifiers
  // can also wrap after a dot, without splitting the following word.
  const paragraphs = value.split(/\r\n?|\n/u).map(tokens);
  const pieces = new Map<string,string[]>();
  /** @param size - Candidate size. @returns Complete lines, or null if this size would overflow. */
  function wrap(size: number) {
    const limit = width * referenceSize / size;
    const capacity = Math.floor(height / (leading * size));
    const lines: string[] = [];
    if (paragraphs.length > capacity) return null;
    for (const paragraph of paragraphs) {
      let current = '';
      let used = 0;
      for (const word of paragraph) {
        const wide = advance(word) > limit;
        if (wide && size > 12 && advance(word) * 12 <= width * referenceSize) return null;
        if (wide && !pieces.has(word)) pieces.set(word,Array.from(clusters.segment(word),item => item.segment));
        for (const part of wide ? pieces.get(word)! : [word]) {
          const w = advance(part);
          if (w > limit) return null;
          if (used + w > limit) {
            if (current.trim()) lines.push(current.trimEnd());
            if (lines.length >= capacity) return null;
            current = '';
            used = 0;
          }
          if (!current && !part.trim()) continue;
          current += part;
          used += w;
        }
      }
      lines.push(current.trimEnd());
      if (lines.length > capacity) return null;
    }
    return lines;
  }

  let high = Math.min(referenceSize,height / leading);
  let low = 0;
  let lines = wrap(high);
  if (lines) low = high;
  else for (let trial=0;trial<12;trial++) {
    const size = (high+low)/2;
    const candidate = wrap(size);
    if (candidate) { low = size; lines = candidate; }
    else high = size;
  }
  const size = Math.max(0.01, Math.floor(low*100)/100);
  return {lines:lines ?? [value],size,step:size*leading};
}
