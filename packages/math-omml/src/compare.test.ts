import { describe, expect, it } from 'vitest';
import { sameOmml } from './compare';
import { latexToOmml } from './latex';
import { ommlToLatex } from './omml-to-latex';

describe('OMML structural whitespace', () => {
  it('ignores XML indentation outside text but preserves spaces inside math text', () => {
    const plain = { 'm:oMath': [{ 'm:r': [{ 'm:t': [{ '#text': 'x' }] }] }] };
    const pretty = { 'm:oMath': [{ '#text': '\n\t' }, { 'm:r': [{ '#text': '\n  ' }, { 'm:t': [{ '#text': 'x' }] }] }, { '#text': '\n' }] };
    expect(sameOmml(plain, pretty)).toBe(true);
    expect(ommlToLatex(pretty)).toEqual({ ok: true, latex: 'x' });
    expect(sameOmml(plain, { 'm:oMath': [{ 'm:r': [{ 'm:t': [{ '#text': ' x' }] }] }] })).toBe(false);
    expect(sameOmml(plain, { 'm:oMath': [...plain['m:oMath'], { '#text': 'unexpected' }] })).toBe(false);
    const spaced = latexToOmml('\\text{a b}');
    if (!spaced.ok) throw new Error(spaced.diagnostic.message);
    expect(ommlToLatex(spaced.element)).toEqual({ ok: true, latex: '\\text{a b}' });
  });

  it('treats maxDist as equivalent on single-alignment equation arrays only', () => {
    const eqArr = (withMaxDist: boolean, text: string) => ({
      'm:oMath': [{
        'm:eqArr': [
          ...(withMaxDist ? [{ 'm:eqArrPr': [{ 'm:maxDist': [], ':@': { '@_m:val': '1' } }] }] : [{ 'm:eqArrPr': [] }]),
          { 'm:e': [{ 'm:r': [{ 'm:t': [{ '#text': text }] }] }] }
        ]
      }]
    });
    expect(sameOmml(eqArr(false, 'x,&x≥0'), eqArr(true, 'x,&x≥0'))).toBe(true);
    expect(sameOmml(eqArr(false, 'a&=b&c&=d'), eqArr(true, 'a&=b&c&=d'))).toBe(false);
    expect(sameOmml(eqArr(false, 'x=1'), eqArr(true, 'x=1'))).toBe(false);
  });
});
