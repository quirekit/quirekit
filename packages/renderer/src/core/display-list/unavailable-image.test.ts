import { describe, expect, it } from "vitest";
import { createQuireUnavailableImageCommands, type QuireDisplayCommand } from "./index";

/** @param commands - Placeholder commands. @returns Id suffixes in paint order. */
function parts(commands: readonly QuireDisplayCommand[]): string[] {
  return commands.map(command => command.id.slice(command.id.indexOf(":") + 1));
}

describe("unavailable image placeholder", () => {
  it("paints a card, a struck-through picture icon and a centered caption inside the box", () => {
    const rect = { x: 40, y: 60, width: 600, height: 400 };
    const commands = createQuireUnavailableImageCommands({ id: "img", rect, label: "图片无法显示", layer: "content" });
    expect(parts(commands)).toEqual(["card", "frame", "ridge", "slash-halo", "slash", "label"]);
    expect(commands.every(command => command.layer === "content")).toBe(true);
    for (const command of commands) {
      expect(command.kind === "path" || command.kind === "text").toBe(true);
      const box = (command as { rect: typeof rect }).rect;
      expect(box.x).toBeGreaterThanOrEqual(rect.x);
      expect(box.y).toBeGreaterThanOrEqual(rect.y);
      expect(box.x + box.width).toBeLessThanOrEqual(rect.x + rect.width);
      expect(box.y + box.height).toBeLessThanOrEqual(rect.y + rect.height);
    }
    const label = commands.at(-1)!;
    expect(label).toMatchObject({ kind: "text", text: "图片无法显示", rect: { width: 78 } });
    if (label.kind === "text") expect(label.rect.x + label.rect.width / 2).toBeCloseTo(rect.x + rect.width / 2);
    const frame = commands[1]!;
    if (frame.kind === "path") expect(frame.rect.width).toBe(36);
  });

  it("drops the caption before the icon, and the icon on boxes too small for it", () => {
    expect(parts(createQuireUnavailableImageCommands({ id: "a", rect: { x: 0, y: 0, width: 60, height: 60 }, label: "图片无法显示" })))
      .toEqual(["card", "frame", "ridge", "slash-halo", "slash"]);
    expect(parts(createQuireUnavailableImageCommands({ id: "b", rect: { x: 0, y: 0, width: 200, height: 18 } }))).toEqual(["card"]);
    expect(createQuireUnavailableImageCommands({ id: "c", rect: { x: 0, y: 0, width: 0, height: 20 } })).toEqual([]);
  });
});
