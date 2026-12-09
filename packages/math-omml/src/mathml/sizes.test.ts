import { describe, expect, it } from "vitest";
import { applyWordFractionSizes } from "./sizes";

const math = (display: "inline" | "block", body: string): string =>
  `<math xmlns="http://www.w3.org/1998/Math/MathML" display="${display}">${body}</math>`;
const fraction = (num: string, den: string, attributes = ""): string => `<mfrac${attributes}><mrow>${num}</mrow><mrow>${den}</mrow></mfrac>`;

describe("Word fraction sizes", () => {
  it("shrinks only the outermost unskewed fraction of an inline formula", () => {
    const plain = math("inline", fraction("<mi>a</mi>", "<mi>b</mi>"));
    expect(applyWordFractionSizes(plain)).toBe(plain);
    expect(applyWordFractionSizes(math("inline", fraction("<mn>3</mn>", "<mn>8</mn>", ' bevelled="true"'))))
      .toContain('<mstyle displaystyle="true"><mfrac bevelled="true"><mrow><mn>3</mn></mrow><mrow><mn>8</mn></mrow></mfrac></mstyle>');
  });

  it("keeps fractions in other fractions and in scripts at the size of their surroundings", () => {
    const nested = applyWordFractionSizes(math("block", fraction(fraction("<mn>1</mn>", "<mn>2</mn>"), "<mn>3</mn>")));
    expect(nested).toBe(math("block", `<mfrac><mrow><mstyle displaystyle="true">${fraction("<mn>1</mn>", "<mn>2</mn>")}</mstyle></mrow><mrow><mn>3</mn></mrow></mfrac>`));
    const script = applyWordFractionSizes(math("block", `<msup><mi>e</mi><mrow><mo>-</mo>${fraction("<mi>t</mi>", "<mi>τ</mi>")}</mrow></msup>`));
    expect(script).toContain('<mrow><mo>-</mo><mstyle displaystyle="true"><mfrac><mstyle scriptlevel="1"><mrow><mi>t</mi></mrow></mstyle>'
      + '<mstyle scriptlevel="1"><mrow><mi>τ</mi></mrow></mstyle></mfrac></mstyle></mrow>');
  });

  it("leaves a fraction in a script base and self-closing elements alone", () => {
    const base = math("block", `<msup>${fraction("<mi>a</mi>", "<mi>b</mi>")}<mspace width="1em"/><mn>2</mn></msup>`);
    expect(applyWordFractionSizes(base)).toBe(base);
  });
});
