import { describe, expect, it } from "vitest";
import { serializeSvgDisplayListToSvg } from "./serialize";
import { serializeSvgFillPattern } from "./paint/fill-pattern";

const stripe = { rows: [0xff, 0xff, 0, 0], cellSize: 0.5, foreground: "#FF0000", background: "#0000FF" };

describe("SVG bitmap fill patterns", () => {
  it("draws set bits as runs over the background in user space", () => {
    expect(serializeSvgFillPattern("p", { ...stripe, rows: [0b11000011] })).toBe(
      '<pattern id="p" patternUnits="userSpaceOnUse" x="0" y="0" width="4" height="0.5">'
      + '<rect width="4" height="0.5" fill="#0000FF" /><rect x="0" y="0" width="1" height="0.5" fill="#FF0000" />'
      + '<rect x="3" y="0" width="1" height="0.5" fill="#FF0000" /></pattern>'
    );
  });

  it("fills a patterned rectangle through its own definition", () => {
    const markup = serializeSvgDisplayListToSvg({ displayList: { bounds: { x: 0, y: 0, width: 20, height: 20 }, commands: [
      { id: "cell:1", kind: "fill-rect", rect: { x: 1, y: 2, width: 10, height: 5 }, fillStyle: "#7F0080", pattern: stripe }
    ] } });
    expect(markup).toContain('<defs><pattern id="cell-1-pattern"');
    expect(markup).toContain('fill="url(#cell-1-pattern)"');
    expect(markup).not.toContain('fill="#7F0080"');
  });
});
