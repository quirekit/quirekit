import { describe, expect, it } from "vitest";
import { applyWordLayout } from "./sizes";

const math = (display: "inline" | "block", body: string): string =>
  `<math xmlns="http://www.w3.org/1998/Math/MathML" display="${display}">${body}</math>`;
const fraction = (num: string, den: string, attributes = ""): string => `<mfrac${attributes}><mrow>${num}</mrow><mrow>${den}</mrow></mfrac>`;

describe("Word layout", () => {
  it("shrinks only the outermost unskewed fraction of an inline formula", () => {
    const plain = math("inline", fraction("<mi>a</mi>", "<mi>b</mi>"));
    expect(applyWordLayout(plain)).toBe(plain);
    expect(applyWordLayout(math("inline", fraction("<mn>3</mn>", "<mn>8</mn>", ' bevelled="true"'))))
      .toContain('<mstyle displaystyle="true"><mfrac bevelled="true"><mrow><mn>3</mn></mrow><mrow><mn>8</mn></mrow></mfrac></mstyle>');
  });

  it("keeps fractions in other fractions and in scripts at the size of their surroundings", () => {
    const nested = applyWordLayout(math("block", fraction(fraction("<mn>1</mn>", "<mn>2</mn>"), "<mn>3</mn>")));
    expect(nested).toBe(math("block", `<mfrac><mrow><mstyle displaystyle="true">${fraction("<mn>1</mn>", "<mn>2</mn>")}</mstyle></mrow><mrow><mn>3</mn></mrow></mfrac>`));
    const script = applyWordLayout(math("block", `<msup><mi>e</mi><mrow><mo>-</mo>${fraction("<mi>t</mi>", "<mi>τ</mi>")}</mrow></msup>`));
    expect(script).toContain('<mrow><mo>-</mo><mstyle displaystyle="true"><mfrac><mstyle scriptlevel="1"><mrow><mi>t</mi></mrow></mstyle>'
      + '<mstyle scriptlevel="1"><mrow><mi>τ</mi></mrow></mstyle></mfrac></mstyle></mrow>');
  });

  it("lets limits move beside operators that are drawn small", () => {
    const sum = '<munder><mo largeop="true" movablelimits="false">∑</mo><mi>i</mi></munder>';
    expect(applyWordLayout(math("inline", sum))).toContain('movablelimits="true"');
  });

  it("draws the cells of a displayed table at full size", () => {
    const table = '<mtable columnspacing="1em" data-row-pitch="1.172"><mtr><mtd><mi>a</mi></mtd></mtr></mtable>';
    const full = table.replace("<mtable", '<mtable displaystyle="true"');
    expect(applyWordLayout(math("block", table))).toBe(math("block", full));
    expect(applyWordLayout(math("inline", table))).toBe(math("inline", table));
    for (const small of [fraction(table, "<mn>2</mn>"), `<msup><mi>x</mi>${table}</msup>`, `<munder><mo>∑</mo>${table}</munder>`]) {
      expect(applyWordLayout(math("block", small))).toBe(math("block", small));
    }
  });

  it("gives tables Word's spacing and empty slots the width of a placeholder", () => {
    expect(applyWordLayout(math("inline", '<mtable columnalign="center"><mtr><mtd><mrow></mrow></mtd></mtr></mtable>')))
      .toContain('<mtable columnalign="center" columnspacing="1em" data-row-pitch="1.172"><mtr><mtd><mrow><mspace width="0.9em"></mspace></mrow></mtd>');
  });

  it("leaves a fraction in a script base and self-closing elements alone", () => {
    const base = math("block", `<msup>${fraction("<mi>a</mi>", "<mi>b</mi>")}<mspace width="1em"/><mn>2</mn></msup>`);
    expect(applyWordLayout(base)).toBe(base);
  });
});
