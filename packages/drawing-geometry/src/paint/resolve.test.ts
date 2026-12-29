import { describe, expect, it } from "vitest";
import type { DrawingAppearance } from "../model/types";
import { resolveDrawingPaintEffects } from "./resolve";

const transform = { rotation: 0, flipHorizontal: false, flipVertical: false };
const rect = { x: 10, y: 20, width: 100, height: 50 };
const stroke = { kind: "solid", color: "#7f6000", width: 6, opacity: 1, dash: "solid" } as const;
const stops = [{ position: 0, color: "#9dc3e6", opacity: 1 }, { position: 1, color: "#1f4e79", opacity: 1 }];
const gradient = { type: "linear", angle: 90, scaled: false, rotateWithShape: true, focus: { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 }, stops } as const;

describe("drawing paint effects", () => {
  it("runs a 90° linear gradient from the top edge to the bottom edge", () => {
    const appearance: DrawingAppearance = { fill: { kind: "gradient", color: "#9dc3e6", opacity: 1, gradient }, stroke };
    const effects = resolveDrawingPaintEffects(appearance, transform, rect);
    const axis = effects.fillGradient!.kind === "linear" ? effects.fillGradient : undefined;
    expect([axis!.from.x, axis!.from.y, axis!.to.x, axis!.to.y].map(value => Math.round(value))).toEqual([60, 20, 60, 70]);
  });

  it("turns the gradient axis with the shape", () => {
    const appearance: DrawingAppearance = { fill: { kind: "gradient", color: "#9dc3e6", opacity: 1, gradient }, stroke };
    const effects = resolveDrawingPaintEffects(appearance, { ...transform, rotation: 90 }, rect);
    const axis = effects.fillGradient!.kind === "linear" ? effects.fillGradient : undefined;
    expect(axis!.from.x).toBeCloseTo(85);
    expect(axis!.to.x).toBeCloseTo(35);
  });

  it("resolves pattern tiles, double-line bands and the shadow offset", () => {
    const appearance: DrawingAppearance = {
      fill: { kind: "pattern", color: "#c00000", opacity: 1, pattern: { preset: "dkDnDiag", foreground: "#c00000", background: "#ffffff" } },
      stroke: { ...stroke, compound: "dbl" },
      shadow: { color: "#000000", opacity: 0.4, blur: 4, distance: 3, direction: 0 }
    };
    const effects = resolveDrawingPaintEffects(appearance, transform, rect);
    expect(effects.fillPattern?.rows.slice(0, 4)).toEqual([0xcc, 0x66, 0x33, 0x99]);
    expect(effects.strokeCompound).toEqual([{ offset: -2, width: 2 }, { offset: 2, width: 2 }]);
    expect(effects.shadow).toEqual({ color: "rgba(0, 0, 0, 0.4)", blur: 4, offsetX: 3, offsetY: 0 });
    expect(effects.shadowOverflow).toBe(7);
  });

  it("keeps the thick line of a thick-thin stroke outside, also when the shape is mirrored", () => {
    /** @param compound - Style. @param flip - Mirroring. @returns Offset and width of each line, from the outside in for a clockwise outline. */
    const lines = (compound: "thickThin" | "thinThick" | "tri", flip = {}) => resolveDrawingPaintEffects({ fill: { kind: "none", color: null, opacity: 1 },
      stroke: { ...stroke, width: 12, compound } }, { ...transform, ...flip }, rect).strokeCompound!.map(line => [line.offset, line.width].map(value => Math.round(value * 10) / 10));
    expect(lines("thickThin")).toEqual([[-2.4, 7.2], [4.8, 2.4]]);
    expect(lines("thinThick")).toEqual([[-4.8, 2.4], [2.4, 7.2]]);
    expect(lines("tri")).toEqual([[-5, 2], [0, 4], [5, 2]]);
    expect(lines("thickThin", { flipHorizontal: true })).toEqual([[2.4, 7.2], [-4.8, 2.4]]);
    expect(lines("thickThin", { flipHorizontal: true, flipVertical: true })).toEqual(lines("thickThin"));
  });
});
