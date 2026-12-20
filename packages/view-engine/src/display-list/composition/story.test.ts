import { expect, it } from "vitest";
import type { QuireDisplayCommand } from "@quirekit/renderer";
import type { QuireDisplayListOptions } from "../types";
import { appendDrawingStory } from "./story";

it("distributes separate paragraph owners over the same three-band envelope", () => {
  const page: QuireDisplayCommand[] = [], retained: QuireDisplayCommand[] = [];
  const frame = { ownerCommandCollector: { append: batch => { retained.push(...batch.commands); } } } as QuireDisplayListOptions;
  appendDrawingStory(page, frame, {
    rect: { x: 20, y: 10, width: 470, height: 92 }, id: "shape",
    glyphs: { kind: "warp", warp: { preset: "textButtonPour" } },
    outline: () => [
      { kind: "move-to", point: { x: 0, y: -10 } }, { kind: "line-to", point: { x: 20, y: -10 } },
      { kind: "line-to", point: { x: 20, y: 0 } }, { kind: "close-path" }
    ]
  }, (sink, options) => {
    for (const line of [0, 1, 2]) {
      const id = "line-" + line, rect = { x: 245, y: 15 + line * 20, width: 20, height: 20 };
      const command: QuireDisplayCommand = { kind: "clip", id, rect, commands: [{
        id: id + "-text", kind: "text", text: "B", font: "20px Test", fillStyle: "#111", rect, origin: { x: rect.x, y: rect.y + 15 }
      }] };
      sink.push(command);
      options.ownerCommandCollector!.append({ productId: id, paintOrder: 1, paintScope: "layout-content", commands: [command] });
    }
  });
  expect(page).toHaveLength(3);
  const tops = page.map((clip, index) => {
    expect(clip).toBe(retained[index]);
    const ink = clip.kind === "clip" ? clip.commands[0] : undefined;
    expect(ink?.kind).toBe("path");
    if (ink?.kind !== "path") throw new Error("Missing projected paragraph");
    return ink.rect.y;
  });
  expect(tops[0]!).toBeLessThan(tops[1]!);
  expect(tops[1]!).toBeLessThan(tops[2]!);
});
