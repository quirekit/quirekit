import type { QuireDisplayCommand } from "@quirekit/renderer";
import { describe, expect, it } from "vitest";
import { collectSvgTextPaintCommands } from "./commands";

/**
 * Creates one horizontal text command.
 *
 * @param id - Command id.
 * @returns Text paint command covering three positions.
 */
function text(id: string): QuireDisplayCommand {
  return {
    id, kind: "text", text: "abc", range: { from: 1, to: 4 }, rect: { x: 0, y: 0, width: 30, height: 20 },
    origin: { x: 0, y: 16 }, font: "16px sans-serif", fillStyle: "#000"
  };
}

describe("SVG measurable text commands", () => {
  it("measures text under plain and translated clips but not under a quarter turn", () => {
    const rect = { x: 0, y: 0, width: 30, height: 90 };
    const commands = collectSvgTextPaintCommands([
      { id: "plain", kind: "clip", rect, commands: [text("upright")] },
      { id: "moved", kind: "clip", rect, transform: { a: 1, b: 0, c: 0, d: 1, e: 5, f: 5 }, commands: [text("shifted")] },
      // A vertical flow paints its logical lines turned; browser advances along x would place the caret across it.
      { id: "turned", kind: "clip", rect, transform: { a: 0, b: 1, c: -1, d: 0, e: 30, f: 0 }, commands: [text("vertical")] }
    ] as QuireDisplayCommand[]);

    expect([...commands.keys()]).toEqual(["upright", "shifted"]);
  });
});
