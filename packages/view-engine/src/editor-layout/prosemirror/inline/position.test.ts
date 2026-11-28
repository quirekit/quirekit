import { describe, expect, it } from "vitest";
import { Schema } from "@quirekit/pm";
import type { QuireNodeCanvasTextStyle } from "@quirekit/core";
import { collectQuireProseMirrorInlineSources } from "../inline";

const schema = new Schema({ nodes: {
  doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {}
}, marks: { textStyle: { attrs: { style: { default: {} } } } } });

/** @param direct - Direct run delta. @returns Resolved runs of one 20px run. */
function runs(direct: QuireNodeCanvasTextStyle) {
  const node = schema.node("paragraph", null, [schema.text("x", [schema.mark("textStyle", { style: direct })])]);
  return collectQuireProseMirrorInlineSources({ node, contentStart: 1, contentEnd: 2,
    sourceId: "position", font: "20px sans-serif", nodeStyle: {}, resolveMarkStyle: mark => mark.attrs.style
  }).textRuns;
}

describe("raised and lowered runs", () => {
  it("adds the absolute offset to the em shift and lets only the offset grow the line", () => {
    expect(runs({ baselineOffset: "3pt" })).toMatchObject([{ baselineShift: 4, lineExtentShift: 4 }]);
    expect(runs({ baselineShiftEm: 0.5, baselineOffset: "-3pt" })).toMatchObject([{ baselineShift: 6, lineExtentShift: -4 }]);
    const superscript = runs({ baselineShiftEm: 0.5 })[0]!;
    expect(superscript.baselineShift).toBe(10);
    expect(superscript).not.toHaveProperty("lineExtentShift");
  });
});
