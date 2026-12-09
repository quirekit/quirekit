import { describe, expect, it } from "vitest";
import type { QuireTextCommand } from "../core/display-list";
import { serializeSvgDisplayListToSvg } from "./serialize";

const bounds = { x: 0, y: 0, width: 40, height: 20 };

const text: QuireTextCommand = {
  id: "run", kind: "text", rect: { x: 0, y: 0, width: 40, height: 20 }, text: "Art", origin: { x: 0, y: 16 },
  font: "16px sans-serif", fillStyle: "#ffc000", paintMode: "fill-stroke", strokeStyle: "#404040", lineWidth: 1,
  fillGradient: { kind: "linear", from: { x: 20, y: 0 }, to: { x: 20, y: 20 }, stops: [{ offset: 0, color: "#ffc000" }, { offset: 1, color: "#c00000" }] },
  shadow: { color: "rgba(0, 0, 0, 0.6)", blur: 4, offsetX: 1, offsetY: 1 }
};

describe("SVG text paint effects", () => {
  it("fills text with its gradient, keeps the outline color and shadows the group", () => {
    const markup = serializeSvgDisplayListToSvg({ displayList: { bounds, commands: [text] } });
    expect(markup).toContain('<g filter="url(#run-text-shadow)"><defs><linearGradient id="run-text-gradient" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="20" y2="20">');
    expect(markup).toContain('<feDropShadow dx="1" dy="1" stdDeviation="2" flood-color="rgba(0, 0, 0, 0.6)" />');
    expect(markup).toMatch(/<text [^>]*fill="url\(#run-text-gradient\)"[^>]*stroke="#404040"/u);
  });

  it("moves the gradient into the paint-local space of a width-scaled run", () => {
    const markup = serializeSvgDisplayListToSvg({ displayList: { bounds, commands: [{ ...omit(text, "shadow"), horizontalScale: 2 }] } });
    expect(markup).toContain('x1="10" y1="0" x2="10" y2="20"');
    expect(markup).not.toContain("filter=");
  });
});

/** @param command - Text command. @param key - Optional field to drop. @returns The command without that field. */
function omit(command: QuireTextCommand, key: "fillGradient" | "shadow"): QuireTextCommand {
  const { [key]: _removed, ...rest } = command;
  return rest;
}
