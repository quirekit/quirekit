import { describe, expect, it } from "vitest";
import type { QuireDisplayCommand, QuireTextCommand } from "@quirekit/renderer";
import type { QuireTextFragment } from "../types";
import { appendLegacyGlyphEffectCommands } from "./effects";

describe("appendLegacyGlyphEffectCommands", () => {
  it("draws Word's shadow, relief and outline passes around the canonical face", () => {
    const commands: QuireDisplayCommand[] = [];
    const command = createTextCommand();
    const fragment = createFragment(["outline", "shadow", "imprint"]);

    appendLegacyGlyphEffectCommands(commands, command, fragment);

    const step = 0.96 * 96 / 72;
    expect(commands.map((entry) => entry.kind === "text" ? [entry.id, entry.origin.x, entry.origin.y, entry.fillStyle] : null)).toEqual([
      ["run:effect:shadow", 5, 21, "#c0c0c0"],
      ["run:effect:relief-dark", 4 + step * 2, 20 + step * 2, "#000000"],
      ["run:effect:relief-light", 4, 20, "#999999"],
      ["run", 4 + step, 20 + step, "#ffffff"]
    ]);
    expect(commands.slice(0, 3)).toEqual(Array.from({ length: 3 }, () => expect.objectContaining({ geometryRole: "decoration" })));
    expect(commands.at(-1)).toMatchObject({ paintMode: "fill-stroke", strokeStyle: "#123456", lineWidth: 0.5 });
    expect(commands.map((entry) => entry.range)).toEqual(Array.from({ length: 4 }, () => ({ from: 4, to: 6 })));
    expect(fragment.rect).toEqual({ x: 4, y: 4, width: 40, height: 20 });
  });

  it("lifts embossed text up-left of its grey copy", () => {
    const commands: QuireDisplayCommand[] = [];
    appendLegacyGlyphEffectCommands(commands, createTextCommand(), createFragment(["emboss"]));
    const step = 0.96 * 96 / 72;
    expect(commands.map((entry) => entry.kind === "text" ? [entry.id, entry.origin.x, entry.fillStyle] : null)).toEqual([
      ["run:effect:relief-light", 4, "#999999"],
      ["run:effect:relief-dark", 4 - step * 2, "#000000"],
      ["run", 4 - step, "#123456"]
    ]);
  });

  it("keeps an empty explicit effect set on the ordinary one-pass paint path", () => {
    const commands: QuireDisplayCommand[] = [];
    const command = createTextCommand();

    appendLegacyGlyphEffectCommands(commands, command, createFragment([]));

    expect(commands).toEqual([command]);
  });

  it("paints a text effect as a box gradient, an outline over it and one shadow", () => {
    const commands: QuireDisplayCommand[] = [];
    appendLegacyGlyphEffectCommands(commands, createTextCommand(), { ...createFragment([]), textEffect: {
      fill: { kind: "gradient", shape: "linear", angle: 90, stops: [{ position: 0, color: "#ffc000" }, { position: 1, color: "#c00000" }] },
      outline: { color: "#404040", width: 1 }, shadow: { color: "rgba(0, 0, 0, 0.6)", blur: 4, distance: 2, direction: 90 } } });
    expect(commands).toEqual([expect.objectContaining({ fillStyle: "#ffc000", paintMode: "fill-stroke", strokeStyle: "#404040", lineWidth: 1,
      fillGradient: { kind: "linear", from: { x: expect.closeTo(24), y: expect.closeTo(4) }, to: { x: expect.closeTo(24), y: expect.closeTo(24) }, stops: [{ offset: 0, color: "#ffc000" }, { offset: 1, color: "#c00000" }] },
      shadow: { color: "rgba(0, 0, 0, 0.6)", blur: 4, offsetX: expect.closeTo(0), offsetY: 2 } })]);
  });

  it("pieces a rectangular gradient together past the box and dashes the outline", () => {
    const commands: QuireDisplayCommand[] = [];
    const stops = [{ position: 0, color: "#ffc000" }, { position: 1, color: "#c00000" }];
    appendLegacyGlyphEffectCommands(commands, createTextCommand(), { ...createFragment([]), textEffect: {
      fill: { kind: "gradient", shape: "shape", angle: 0, stops }, outline: { color: "#404040", width: 2, dash: "dash" } } });
    const [command] = commands, fill = command?.kind === "text" ? command.fillGradient : undefined;
    expect(command).toMatchObject({ lineDash: [8, 6], lineWidth: 2 });
    expect(fill?.kind === "faceted" && fill.facets[0]).toMatchObject({ from: { x: 24, y: 14 }, to: { x: 24, y: 4 } });
    expect(fill?.kind === "faceted" && Math.min(...fill.facets.flatMap(facet => facet.points.map(point => point.y)))).toBe(-6);
    expect(fill?.stops).toEqual([{ offset: 0, color: "#ffc000" }, { offset: 1, color: "#c00000" }]);
  });

  it("strokes an unfilled outline and keeps unfilled text without outline transparent", () => {
    const outlined: QuireDisplayCommand[] = [], hidden: QuireDisplayCommand[] = [];
    appendLegacyGlyphEffectCommands(outlined, createTextCommand(), { ...createFragment([]),
      textEffect: { fill: { kind: "none" }, outline: { color: "#1f4e79", width: 1.5 } } });
    appendLegacyGlyphEffectCommands(hidden, createTextCommand(), { ...createFragment([]), textEffect: { fill: { kind: "none" } } });
    expect(outlined[0]).toMatchObject({ paintMode: "stroke", strokeStyle: "#1f4e79", lineWidth: 1.5 });
    expect(hidden[0]).toMatchObject({ paintMode: "fill", fillStyle: "transparent" });
  });
});

/**
 * Creates the canonical command used by effect-pass tests.
 *
 * @returns Text display command with stable geometry.
 */
function createTextCommand(): QuireTextCommand {
  return {
    id: "run",
    kind: "text",
    range: { from: 4, to: 6 },
    rect: { x: 4, y: 4, width: 40, height: 20 },
    text: "AB",
    origin: { x: 4, y: 20 },
    font: "24px sans-serif",
    fillStyle: "#123456"
  };
}

/**
 * Creates a measured fragment with one exact effect set.
 *
 * @param glyphEffects - Effects to project.
 * @returns Stable text fragment fixture.
 */
function createFragment(
  glyphEffects: NonNullable<QuireTextFragment["glyphEffects"]>
): QuireTextFragment {
  return {
    id: "fragment",
    text: "AB",
    range: { from: 4, to: 6 },
    rect: { x: 4, y: 4, width: 40, height: 20 },
    font: "24px sans-serif",
    glyphEffects,
    lineHeight: 20,
    baseline: 20,
    caretStops: [
      { position: { pos: 4, bias: 1 }, localX: 0 },
      { position: { pos: 6, bias: 1 }, localX: 40 }
    ]
  };
}
