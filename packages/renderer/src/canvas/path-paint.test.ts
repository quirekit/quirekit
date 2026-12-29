import { describe, expect, it, vi } from "vitest";
import type { QuirePathCommand } from "../core/display-list";
import { paintCanvasPathCommand } from "./path-paint";
import type { Canvas2DRenderTarget } from "./types";

const command: QuirePathCommand = {
  id: "shape", kind: "path", rect: { x: 0, y: 0, width: 20, height: 10 }, fillStyle: "#9dc3e6",
  segments: [{ kind: "move-to", point: { x: 0, y: 0 } }, { kind: "line-to", point: { x: 20, y: 10 } }, { kind: "close-path" }]
};

/** @returns Recording target without offscreen layer support. */
function createTarget() {
  const gradient = { addColorStop: vi.fn() };
  const fills: unknown[] = [], strokes: number[] = [];
  const target = {
    fillStyle: "", font: "", clearRect: vi.fn(), fillRect: vi.fn(), fillText: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(),
    closePath: vi.fn(), setLineDash: vi.fn(), createLinearGradient: vi.fn(() => gradient),
    fill: vi.fn(() => fills.push(target.fillStyle)), stroke: vi.fn(() => strokes.push(target.lineWidth!))
  } as unknown as Canvas2DRenderTarget;
  return { target, gradient, fills, strokes };
}

describe("Canvas path paint effects", () => {
  it("fills with a linear gradient", () => {
    const { target, gradient, fills } = createTarget();
    paintCanvasPathCommand(target, { ...command, fillGradient: { kind: "linear", from: { x: 10, y: 0 }, to: { x: 10, y: 10 },
      stops: [{ offset: 0, color: "#9dc3e6" }, { offset: 1, color: "#1f4e79" }] } });
    expect(target.createLinearGradient).toHaveBeenCalledWith(10, 0, 10, 10);
    expect(gradient.addColorStop).toHaveBeenCalledWith(1, "#1f4e79");
    expect(fills).toEqual([gradient]);
  });

  it("strokes each line of a double line", () => {
    const { target, strokes } = createTarget();
    paintCanvasPathCommand(target, { ...command, strokeStyle: "#7f6000", lineWidth: 6, strokeCompound: [{ offset: -2, width: 2 }, { offset: 2, width: 2 }] });
    expect(strokes).toEqual([2, 2]);
  });
});

it("preserves the winding rule on the paint surface", () => {
  const { target } = createTarget();
  paintCanvasPathCommand(target, { ...command, fillRule: "evenodd" });
  expect(target.fill).toHaveBeenCalledWith("evenodd");
});
