import { describe, expect, it, vi } from "vitest";
import type { QuireTextCommand } from "../core/display-list";
import { createCanvas2DDrawSurface } from "./surface";
import type { Canvas2DRenderTarget } from "./types";

const text: QuireTextCommand = {
  id: "run", kind: "text", rect: { x: 0, y: 0, width: 40, height: 20 }, text: "Art", origin: { x: 0, y: 16 },
  font: "16px sans-serif", fillStyle: "#ffc000", paintMode: "fill-stroke", strokeStyle: "#404040", lineWidth: 1,
  fillGradient: { kind: "linear", from: { x: 20, y: 0 }, to: { x: 20, y: 20 }, stops: [{ offset: 0, color: "#ffc000" }, { offset: 1, color: "#c00000" }] },
  shadow: { color: "rgba(0, 0, 0, 0.6)", blur: 4, offsetX: 1, offsetY: 1 }
};

/** @returns Recording target without offscreen layer support. */
function createTarget() {
  const gradient = { addColorStop: vi.fn() };
  const painted: unknown[] = [];
  const target = {
    fillStyle: "", strokeStyle: "", font: "", clearRect: vi.fn(), fillRect: vi.fn(), setLineDash: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
    fillText: vi.fn(() => painted.push(["fill", target.fillStyle])),
    strokeText: vi.fn(() => painted.push(["stroke", target.strokeStyle]))
  } as unknown as Canvas2DRenderTarget;
  return { target, gradient, painted };
}

describe("Canvas text paint effects", () => {
  it("fills with the gradient and draws the outline in its own color", () => {
    const { target, gradient, painted } = createTarget();
    createCanvas2DDrawSurface(target).fillText(text);
    expect(target.createLinearGradient).toHaveBeenCalledWith(20, 0, 20, 20);
    expect(painted).toEqual([["fill", gradient], ["stroke", "#404040"]]);
  });

  it("paints unshadowed text when offscreen layers are unavailable", () => {
    const { target, painted } = createTarget();
    createCanvas2DDrawSurface(target).fillText({ ...omit(text, "fillGradient"), paintMode: "fill" });
    expect(painted).toEqual([["fill", "#ffc000"]]);
  });
});

/** @param command - Text command. @param key - Optional field to drop. @returns The command without that field. */
function omit(command: QuireTextCommand, key: "fillGradient" | "shadow"): QuireTextCommand {
  const { [key]: _removed, ...rest } = command;
  return rest;
}
