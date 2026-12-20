import { describe, expect, it } from "vitest";
import type { QuirePathCommand } from "../core/display-list";
import { describeSvgPathPaint, hasSvgPathPaintEffects } from "./paint/path";
import { serializeSvgNode } from "./node";

const base: QuirePathCommand = {
  id: "shape", kind: "path", rect: { x: 0, y: 0, width: 20, height: 10 },
  segments: [{ kind: "move-to", point: { x: 0, y: 0 } }, { kind: "line-to", point: { x: 20, y: 10 } }, { kind: "close-path" }]
};

describe("SVG path paint effects", () => {
  it("keeps plain paths on the single-element route", () => {
    expect(hasSvgPathPaintEffects({ ...base, fillStyle: "#fff", strokeStyle: "#000" })).toBe(false);
  });

  it("fills with a user-space linear gradient", () => {
    const markup = serializeSvgNode(describeSvgPathPaint({ ...base, fillStyle: "#9dc3e6", fillGradient: { kind: "linear",
      from: { x: 10, y: 0 }, to: { x: 10, y: 10 }, stops: [{ offset: 0, color: "#9dc3e6" }, { offset: 1, color: "#1f4e79" }] } }));
    expect(markup).toContain('<linearGradient id="shape-gradient" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="10" y2="10">');
    expect(markup).toContain('fill="url(#shape-gradient)"');
  });

  it("masks the gap of a double line and shadows the whole group", () => {
    const node = describeSvgPathPaint({ ...base, strokeStyle: "#7f6000", lineWidth: 6, strokeCompound: [6, 2],
      shadow: { color: "rgba(0, 0, 0, 0.4)", blur: 4, offsetX: 2, offsetY: 2 } });
    const markup = serializeSvgNode(node);
    expect(markup).toContain('stroke="white" stroke-width="6"');
    expect(markup).toContain('stroke="black" stroke-width="2"');
    expect(markup).toContain('mask="url(#shape-mask)"');
    expect(markup).toContain('<feDropShadow dx="2" dy="2" stdDeviation="2" flood-color="rgba(0, 0, 0, 0.4)" />');
    expect(node.attrs.filter).toBe("url(#shape-shadow)");
  });
});

it("keeps the even-odd fill on effect layers", () => {
  const markup = serializeSvgNode(describeSvgPathPaint({ ...base, fillStyle: "#123", fillRule: "evenodd",
    shadow: { color: "#000", blur: 2, offsetX: 0, offsetY: 1 } }));
  expect(markup).toContain('fill-rule="evenodd"');
});
