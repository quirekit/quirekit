import { describe, expect, it } from "vitest";
import { resolveClassicEditorObjectBarPlacement } from "./placement";
import { classicEditorObjectToolbarOptions, resolveClassicEditorObjectBarAnchor, resolveClassicEditorObjectBarLayout } from "./presentation";

describe("object floating-bar placement", () => {
  it("docks object tools and their popups within the width of the embed", () => {
    expect([320,480,767,768].map(width => resolveClassicEditorObjectBarLayout(width,768))).toEqual(["narrow","compact","compact","wide"]);
    expect([479,480].map(width => resolveClassicEditorObjectBarLayout(width,480))).toEqual(["narrow","wide"]);
    expect(classicEditorObjectToolbarOptions("compact")).toMatchObject({mode:"mobile",popupPresentation:"bottom",overflow:"scroll"});
    expect(classicEditorObjectToolbarOptions("wide")).toMatchObject({mode:"desktop",popupPresentation:"anchored"});
  });

  it("reserves control space on the primary fragment without moving its lower edge", () => {
    const next = { x: 10, y: 250, width: 40, height: 20 };
    const first = { x: 10, y: 120, width: 40, height: 30 };
    const anchor = {
      status: "ready", coordinateSpace: "client", snapshotVersion: 1, kind: "node", nodeId: "drawing-1",
      rects: [first, next], referenceRect: { ...first, height: 150 }, sourceTargetIds: ["drawing-1:first", "drawing-1:second"]
    } as const;
    expect(resolveClassicEditorObjectBarAnchor()).toBeNull();
    expect(resolveClassicEditorObjectBarAnchor(anchor)?.rects).toBe(anchor.rects);
    expect(resolveClassicEditorObjectBarAnchor(anchor, 35)).toEqual({
      x: 30, y: 85, rects: [{ ...first, y: 85, height: 65 }, next]
    });
  });

  it("prefers an unobscured fragment above a cross-page object", () => {
    const placement = resolveClassicEditorObjectBarPlacement({
      anchor: {
        status: "ready",
        coordinateSpace: "client",
        snapshotVersion: 2,
        kind: "node",
        nodeId: "drawing-1",
        rects: [
          { x: 120, y: -300, width: 400, height: 200 },
          { x: 120, y: 240, width: 400, height: 180 }
        ],
        referenceRect: { x: 120, y: -300, width: 400, height: 720 },
        sourceTargetIds: ["drawing-1:first", "drawing-1:second"]
      },
      boundary: { x: 0, y: 0, width: 1000, height: 800 },
      surface: { width: 360, height: 40 },
      gap: 8
    });
    expect(placement.status).toBe("ready");
    if (placement.status === "ready") {
      expect(placement.reference).toEqual({ x: 120, y: 240, width: 400, height: 180 });
      expect(placement.side).toBe("top");
      expect(placement.y).toBe(192);
      expect(placement.occlusion).toBe("none");
    }
  });

  it("returns explicit unsupported state instead of guessing stale geometry", () => {
    expect(resolveClassicEditorObjectBarPlacement({
      anchor: { status: "stale", kind: "node", expectedSnapshotVersion: 3, snapshotVersion: 4 },
      boundary: { x: 0, y: 0, width: 390, height: 816 },
      surface: { width: 360, height: 44 },
      gap: 8
    })).toEqual({ status: "unavailable", reason: "stale" });
  });
});
