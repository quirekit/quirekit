import { describe, expect, it } from 'vitest';
import { renderMathML } from '../output/mathml';
import { getMathVisualSlots } from '../visual/slots';
import { parseMathLatex } from './parse';

/**
 * Parses one admitted source.
 * @param latex - Formula source.
 * @returns First expression and rendered MathML.
 */
function parse(latex: string) {
  const result = parseMathLatex(latex);
  if (!result.ok) throw new Error(`${latex}: ${result.diagnostic.message}`);
  return { expression: result.document.root.children[0]!, document: result.document, mathml: renderMathML(result.document) };
}

describe('structures that Word formulas need', () => {
  it('reads left scripts as three editable slots', () => {
    const { expression, document, mathml } = parse(String.raw`\prescript{14}{6}{C}`);
    expect(expression.kind).toBe('prescript');
    expect(getMathVisualSlots(document).map(slot => slot.role)).toEqual(['root', 'superscript', 'subscript', 'base']);
    expect(mathml).toContain('<mprescripts/>');
  });
  it('draws skewed and linear fractions', () => {
    expect(parse(String.raw`\sfrac{a}{b}`).mathml).toContain('bevelled="true"');
    expect(parse(String.raw`\flatfrac{a}{b}`).mathml).toContain('<mo stretchy="false">/</mo>');
  });
  it('binds limits and an operand to a custom operator', () => {
    const { expression, document } = parse(String.raw`\mathop{⨊}\nolimits_{a}^{b}{x}`);
    expect(expression).toMatchObject({ kind: 'operator', name: 'mathop', placement: 'side' });
    expect(getMathVisualSlots(document).map(slot => slot.role)).toEqual(['root', 'symbol', 'lower', 'upper', 'body']);
  });
  it.each([
    [String.raw`\left\llbracket x\right\rrbracket`, '⟦', '⟧'], [String.raw`\left【x\right】`, '【', '】'], [String.raw`\left\lmoustache x\right.`, '⎰', ''],
  ])('accepts further delimiters: %s', (latex, open, close) => {
    expect(parse(latex).expression).toMatchObject({ kind: 'fence', open, close });
  });
  it('rejects letters and syntax as delimiters', () => {
    for (const latex of [String.raw`\left a x\right)`, String.raw`\left{x\right)`]) expect(parseMathLatex(latex).ok).toBe(false);
  });
  it('reads environment baselines and alignedat columns', () => {
    expect(parse(String.raw`\begin{array}[t]{lr}a&b\end{array}`)).toMatchObject({ expression: { baseline: 'top' }, mathml: expect.stringContaining('align="baseline 1"') });
    expect(parse(String.raw`\begin{aligned}[b]a&=b\end{aligned}`).expression).toMatchObject({ baseline: 'bottom' });
    expect(parse(String.raw`\begin{alignedat}{2}a&=b&c&=d\end{alignedat}`).expression).toMatchObject({ environment: 'alignedat' });
    // A bracket that is not an option stays cell content.
    expect(parse(String.raw`\begin{aligned}[x]&=1\end{aligned}`).expression).not.toHaveProperty('baseline');
    expect(parseMathLatex(String.raw`\begin{alignedat}a\end{alignedat}`).ok).toBe(false);
  });
  it('reads strikes, enclosures and collapsed boxes with their options', () => {
    expect(parse(String.raw`\enclose{top, left updiagonalstrike}{x}`)).toMatchObject({ expression: { option: 'top left updiagonalstrike' }, mathml: expect.stringContaining('notation="top left updiagonalstrike"') });
    expect(parse(String.raw`\smash[t]{x}`).mathml).toContain('<mpadded height="0">');
    expect(parse(String.raw`\smash{x}`).mathml).toContain('<mpadded height="0" depth="0">');
    expect(parseMathLatex(String.raw`\enclose{onclick}{x}`).ok).toBe(false);
  });
  it('keeps host objects as one opaque atom', () => {
    const { expression, document } = parse(String.raw`\qkobject{1a2b}`);
    expect(expression).toMatchObject({ kind: 'object', id: '1a2b' });
    expect(getMathVisualSlots(document)).toHaveLength(1);
    expect(parseMathLatex(String.raw`\qkobject{a b}`).ok).toBe(false);
  });
  it('annotates brackets and arcs like braces', () => {
    expect(parse(String.raw`\underbracket{x}_{n}`).expression).toMatchObject({ kind: 'accent', annotation: expect.anything() });
    expect(parseMathLatex(String.raw`\overbracket{x}^{n}^{m}`).ok).toBe(false);
  });
});
