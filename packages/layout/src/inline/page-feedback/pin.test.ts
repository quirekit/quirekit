import { describe, expect, it } from "vitest";
import { pinQuireInlineSourcePlacement, pinQuireSourceCapabilities, resolveQuireCyclingPagePlacements } from "./pin";
import type { QuireInlineSourcePlacementDeclaration } from "../source-placement";
import type { QuireInlineSourceCapabilitySidecar } from "../source-capability/types";
import type { QuirePagePlacementRecord } from "./types";

/** @param x - Horizontal page offset. @param y - Vertical page offset. @param pageIndex - Page. @returns One pass holding a single object. */
function pass(x: number, y = 40, pageIndex = 0): Map<string, QuirePagePlacementRecord> {
  return new Map([["box", { pageIndex, x, y }]]);
}

describe("page placement pins", () => {
  it("holds an object that swings back toward an earlier position where the latest pass put it", () => {
    expect(resolveQuireCyclingPagePlacements([pass(320), pass(534), pass(323)])).toEqual(new Map([["box", { pageIndex: 0, x: 323, y: 40 }]]));
    expect(resolveQuireCyclingPagePlacements([pass(300), pass(320), pass(534), pass(323, 60)]).get("box")).toEqual({ pageIndex: 0, x: 323, y: 60 });
  });

  it("leaves objects that settle or keep moving one way", () => {
    expect(resolveQuireCyclingPagePlacements([pass(320), pass(534)]).size).toBe(0);
    expect(resolveQuireCyclingPagePlacements([pass(320), pass(534), pass(534)]).size).toBe(0);
    expect(resolveQuireCyclingPagePlacements([pass(0, 40), pass(0, 80), pass(0, 120)]).size).toBe(0);
    expect(resolveQuireCyclingPagePlacements([pass(0, 40, 0), pass(0, 40, 1), pass(0, 60, 1)]).size).toBe(0);
  });

  it("holds every object that moves inside a repeated sequence of passes", () => {
    const history = [pass(320, 40, 0), pass(200, 10, 1), pass(90, 10, 1), pass(320, 40, 0)];
    expect(resolveQuireCyclingPagePlacements(history.slice(0, 3)).size).toBe(0);
    expect(resolveQuireCyclingPagePlacements(history.slice(0, 3), 0).get("box")).toEqual({ pageIndex: 1, x: 90, y: 10 });
    expect(resolveQuireCyclingPagePlacements([pass(1), pass(1)], 0).size).toBe(0);
  });

  it("holds an object that leaves its page and comes back", () => {
    expect(resolveQuireCyclingPagePlacements([pass(80), new Map(), pass(80)]).get("box")).toEqual({ pageIndex: 0, x: 80, y: 40 });
    expect(resolveQuireCyclingPagePlacements([pass(80), pass(80, 40, 1), new Map()], 0).get("box")).toEqual({ pageIndex: 1, x: 80, y: 40 });
  });

  it("places a held object by page offsets and keeps every other intent", () => {
    const placement = { objectId: "box", inlinePlacement: { kind: "offset", reference: "anchor", offset: 0 },
      blockPlacement: { kind: "offset", reference: "line", offset: 0 }, flowExclusion: { kind: "none" } } as unknown as QuireInlineSourcePlacementDeclaration;
    expect(pinQuireInlineSourcePlacement(placement, { pageIndex: 0, x: 12, y: 34 })).toEqual({ ...placement,
      inlinePlacement: { kind: "offset", reference: "page", offset: 12 }, blockPlacement: { kind: "offset", reference: "page", offset: 34 } });
    const capabilities = [{ sourceAnchorId: "box", nodeType: "image", status: "resolved", placement, presentation: {} },
      { sourceAnchorId: "other", nodeType: "image", status: "gap", gaps: [] }] as unknown as QuireInlineSourceCapabilitySidecar[];
    expect(pinQuireSourceCapabilities(capabilities, new Map())).toBe(capabilities);
    const pinned = pinQuireSourceCapabilities(capabilities, new Map([["box", { pageIndex: 0, x: 12, y: 34 }]]));
    expect((pinned?.[0] as { placement: unknown } | undefined)?.placement).toEqual(pinQuireInlineSourcePlacement(placement, { pageIndex: 0, x: 12, y: 34 }));
    expect(pinned?.[1]).toBe(capabilities[1]);
  });

  it("holds a placement authored on a turned page by its logical page position", () => {
    const placement = { objectId: "box", pageTurn: "vertical-rl" } as unknown as QuireInlineSourcePlacementDeclaration;
    expect(pinQuireInlineSourcePlacement(placement, { pageIndex: 0, x: 12, y: 34 }).pageTurn).toBeUndefined();
  });
});
