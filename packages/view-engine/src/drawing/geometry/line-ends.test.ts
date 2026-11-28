import { describe, expect, it } from "vitest";
import type { DrawingPayload } from "@quirekit/drawing-geometry";
import { createQuireWordShapePaintCommands } from "./paint";

/** @param stroke - Stroke overrides. @returns A 100 by 0 horizontal line drawing. */
function line(stroke: Partial<DrawingPayload["appearance"]["stroke"]>): DrawingPayload {
  return { drawingId: "d", kind: "shape", geometry: { kind: "preset", preset: "line" }, extent: { width: 100, height: 0 },
    transform: { rotation: 0, flipHorizontal: false, flipVertical: false, lockAspectRatio: false },
    appearance: { fill: { kind: "none", color: null, opacity: 1 }, stroke: { kind: "solid", color: "#000000", width: 4, opacity: 1, dash: "solid", ...stroke } },
    textBody: null, picture: null } as unknown as DrawingPayload;
}

describe("shape line ends", () => {
  it("adds a filled tail triangle and ends the line inside it", () => {
    const commands = createQuireWordShapePaintCommands(line({ tailEnd: { type: "triangle", width: "med", length: "med" } }), { x: 0, y: 10, width: 100, height: 0 }, "s");
    expect(commands.map(command => command.id)).toEqual(["s:path:0", "s:path:0:tail"]);
    const marker = commands[1]!;
    expect(marker.fillStyle).toBe("#000000");
    expect(marker.segments[0]).toEqual({ kind: "move-to", point: { x: 100, y: 10 } });
    // A 4px line makes a 12px medium triangle; the shaft stops 0.6 of its length behind the tip.
    const shaft = commands[0]!.segments.at(-1)!;
    expect(shaft.kind === "close-path" ? undefined : shaft.point.x).toBeCloseTo(92.8, 6);
  });

  it("strokes an open head arrow with round joins and starts the line at its arms", () => {
    const commands = createQuireWordShapePaintCommands(line({ headEnd: { type: "arrow", width: "sm", length: "sm" } }), { x: 0, y: 0, width: 100, height: 0 }, "s");
    expect(commands[1]).toMatchObject({ id: "s:path:0:head", strokeStyle: "#000000", lineWidth: 4, lineJoin: "round", lineCap: "round" });
    expect(commands[0]!.segments[0]).toEqual({ kind: "move-to", point: { x: 2, y: 0 } });
  });

  it("draws no ends on a closed outline", () => {
    const rect = { ...line({ tailEnd: { type: "oval", width: "sm", length: "sm" } }), geometry: { kind: "preset", preset: "rect" } } as unknown as DrawingPayload;
    expect(createQuireWordShapePaintCommands(rect, { x: 0, y: 0, width: 100, height: 50 }, "s")).toHaveLength(1);
  });
});
