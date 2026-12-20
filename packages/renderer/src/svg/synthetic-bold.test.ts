import { describe, expect, it } from "vitest";
import { probeDocument } from "../../test-support/synthetic-bold/probe";
import { emboldenSvgTextCommand } from "./paint/synthetic-bold";
import { serializeSvgDisplayListToSvg } from "./serialize";
import type { QuireTextCommand } from "../core/display-list";

const command: QuireTextCommand = { id: "bold", kind: "text", text: "甲方", font: 'bold 16px "仿宋_svg"', fillStyle: "#111",
  rect: { x: 0, y: 0, width: 32, height: 20 }, origin: { x: 0, y: 16 } };

describe("SVG synthetic bold", () => {
  it("outlines weak bold at regular weight, probing at the window's pixel ratio", () => {
    const fonts: string[] = [];
    const document = probeDocument({ bold: 1.04, outlined: 1.3 }, fonts);
    expect(emboldenSvgTextCommand({ ownerDocument: document, pixelRatio: 2 }, command)).toMatchObject({
      font: '16px "仿宋_svg"', paintMode: "fill-stroke", strokeStyle: "#111", lineWidth: 0.16 + 16 / 50
    });
    expect(fonts[0]).toBe('bold 32px "仿宋_svg"');
  });

  it("leaves outlined text and designed bold faces alone", () => {
    const probe = { ownerDocument: probeDocument({ bold: 1.3, outlined: 1.3, advance: 1.02 }), pixelRatio: 1 };
    expect(emboldenSvgTextCommand(probe, { ...command, font: 'bold 16px "仿宋_svg_b"' }).paintMode).toBeUndefined();
    const outlined: QuireTextCommand = { ...command, paintMode: "stroke" };
    expect(emboldenSvgTextCommand(probe, outlined)).toBe(outlined);
  });

  it("serializes bold text without a bold face with the outline, including text inside clips", () => {
    const probe = { ownerDocument: probeDocument({ bold: 1.04, outlined: 1.3 }), pixelRatio: 2 };
    const text = { ...command, font: 'bold 16px "仿宋_svg_c"' };
    const displayList = { bounds: { x: 0, y: 0, width: 100, height: 40 }, commands: [text,
      { id: "clip", kind: "clip" as const, rect: { x: 0, y: 0, width: 100, height: 40 }, commands: [{ ...text, id: "inner" }] }] };
    const markup = serializeSvgDisplayListToSvg({ displayList, syntheticBold: probe });
    expect(markup.match(/paint-order="stroke fill"/gu)).toHaveLength(2);
    expect(markup).toContain('stroke-width="0.48"');
    expect(markup).not.toContain("bold 16px");
    expect(serializeSvgDisplayListToSvg({ displayList })).not.toContain("paint-order");
  });
});
