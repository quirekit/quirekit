import { describe, expect, it } from "vitest";
import { serializeSvgDisplayListToSvg } from "../../svg/serialize";
import { createQuirePlayBadgeCommands } from "./play-badge";

describe("play badge", () => {
  it("centers a disc and triangle inside the poster", () => {
    const commands = createQuirePlayBadgeCommands({ id: "v", rect: { x: 10, y: 20, width: 480, height: 270 } });
    expect(commands.map(command => command.id)).toEqual(["v:play-disc", "v:play-triangle"]);
    const disc = commands[0]!;
    expect(disc.kind).toBe("path");
    expect("rect" in disc && disc.rect).toMatchObject({ x: 250 - 34, y: 155 - 34, width: 68, height: 68 });
  });

  it("scales down on small posters and skips posters too small to hold it", () => {
    const small = createQuirePlayBadgeCommands({ id: "v", rect: { x: 0, y: 0, width: 160, height: 90 } });
    expect("rect" in small[0]! && small[0].rect.width).toBeCloseTo(28.8);
    expect(createQuirePlayBadgeCommands({ id: "v", rect: { x: 0, y: 0, width: 40, height: 30 } })).toEqual([]);
  });
});

describe("play badge in SVG", () => {
  it("serializes the disc as a closed cubic path and the triangle as a white fill", () => {
    const commands = createQuirePlayBadgeCommands({ id: "v", rect: { x: 0, y: 0, width: 480, height: 270 } });
    const markup = serializeSvgDisplayListToSvg({ displayList: { bounds: { x: 0, y: 0, width: 480, height: 270 }, commands } });
    expect(markup).toMatch(/<path[^>]* d="M 274 135 C /);
    expect(markup).toContain('fill="rgba(17, 24, 39, 0.72)"');
    expect(markup).toContain('fill="#FFFFFF"');
  });
});
