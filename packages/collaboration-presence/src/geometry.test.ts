import { Schema } from "@quirekit/pm-model";
import type { QuireMountedEditorView } from "@quirekit/core";
import { describe, expect, it, vi } from "vitest";
import { measurePresenceCarets, measurePresenceSelections } from "./geometry";
import type { PresenceParticipant } from "./types";

const schema = new Schema({ nodes: { doc: { content: "text*" }, text: {} } });
const document = schema.node("doc", null, schema.text("hello"));
const peer: PresenceParticipant = { id: "peer", userId: "bob", name: "Bob", color: "#2879c8",
  activity: "editing", selection: { anchor: 2, head: 4 } };

/** @returns A mounted geometry seam with observable query work. */
function fixture() {
  const coordsAtPos = vi.fn(() => ({ left: 120, right: 120, top: 50, bottom: 74 }));
  const view = { state: { doc: document } as QuireMountedEditorView["state"], coordsAtPos };
  return { view, coordsAtPos };
}

describe("provider-neutral caret geometry", () => {
  it("uses only the remote head and preserves public client-space geometry", () => {
    const { view, coordsAtPos } = fixture();
    expect(measurePresenceCarets(view, { document, participants: [peer] })).toEqual([
      { participant: peer, left: 120, top: 50, height: 24 }
    ]);
    expect(coordsAtPos).toHaveBeenCalledExactlyOnceWith(4, 1);
  });
  it("rejects a stale document identity without querying geometry, even with equal text", () => {
    const { view, coordsAtPos } = fixture();
    const stale = schema.nodeFromJSON(document.toJSON());
    expect(measurePresenceCarets(view, { document: stale, participants: [peer] })).toEqual([]);
    expect(coordsAtPos).not.toHaveBeenCalled();
  });
  it("keeps missing/deleted anchors absent instead of moving them to a guessed location", () => {
    const { view, coordsAtPos } = fixture();
    expect(measurePresenceCarets(view, { document, participants: [{ ...peer, selection: null },
      { ...peer, selection: { anchor: 2, head: 90 } }] })).toEqual([]);
    expect(coordsAtPos).not.toHaveBeenCalled();
  });
  it("waits for unavailable or invalid geometry", () => {
    const { view, coordsAtPos } = fixture();
    coordsAtPos.mockImplementationOnce(() => { throw new Error("Not realized"); });
    expect(measurePresenceCarets(view, { document, participants: [peer] })).toEqual([]);
    coordsAtPos.mockReturnValue({ left: NaN, right: 0, top: 0, bottom: 0 });
    expect(measurePresenceCarets(view, { document, participants: [peer] })).toEqual([]);
  });
});

describe("passive remote range geometry", () => {
  it("normalizes backwards anchors and keeps disjoint line rectangles", () => {
    const { view, coordsAtPos } = fixture();
    const rectangles = [{ x: 120, y: 50, width: 40, height: 24 }, { x: 90, y: 80, width: 20, height: 24 }];
    const getTextRangeRects = vi.fn(() => rectangles);
    const remote = { ...peer, selection: { anchor: 4, head: 2 } };
    const selection = { anchor: 1, head: 1 };
    const passiveView = { ...view, state: { ...view.state, selection } as QuireMountedEditorView["state"], getTextRangeRects };
    expect(measurePresenceSelections(passiveView, { document, participants: [remote] })).toEqual([
      { participant: remote, rects: rectangles }
    ]);
    expect(getTextRangeRects).toHaveBeenCalledExactlyOnceWith({ from: 2, to: 4 }, document);
    expect(passiveView.state.selection).toBe(selection);
    expect(coordsAtPos).not.toHaveBeenCalled();
  });

  it("highlights each range of a selection made of ranges, such as table cells, and skips empty ones", () => {
    const { view } = fixture();
    const getTextRangeRects = vi.fn((range: { from: number; to: number }) => [{ x: range.from * 10, y: 50, width: 10, height: 24 }]);
    const cells = { ...peer, selection: { anchor: 1, head: 5 }, ranges: [{ from: 1, to: 2 }, { from: 3, to: 3 }, { from: 4, to: 5 }] };
    expect(measurePresenceSelections({ ...view, getTextRangeRects }, { document, participants: [cells] })).toEqual([
      { participant: cells, rects: [{ x: 10, y: 50, width: 10, height: 24 }, { x: 40, y: 50, width: 10, height: 24 }] }
    ]);
    expect(getTextRangeRects).toHaveBeenCalledTimes(2);
  });

  it("draws the boxes of structured targets in a range and falls back to text bands without them", () => {
    const { view } = fixture();
    const getTextRangeRects = vi.fn(() => [{ x: 1, y: 2, width: 3, height: 4 }]);
    const getStructuredRangeRects = vi.fn((range: { from: number; to: number }) => range.from === 1 ? [{ x: 10, y: 20, width: 100, height: 30 }] : []);
    const cells = { ...peer, selection: { anchor: 1, head: 5 }, ranges: [{ from: 1, to: 2 }, { from: 4, to: 5 }] };
    expect(measurePresenceSelections({ ...view, getTextRangeRects, getStructuredRangeRects }, { document, participants: [cells] })).toEqual([
      { participant: cells, rects: [{ x: 10, y: 20, width: 100, height: 30 }, { x: 1, y: 2, width: 3, height: 4 }] }
    ]);
    expect(getTextRangeRects).toHaveBeenCalledExactlyOnceWith({ from: 4, to: 5 }, document);
  });

  it("does no range work for stale, collapsed, malformed or absent anchors", () => {
    const { view } = fixture();
    const getTextRangeRects = vi.fn(() => []);
    const geometry = { ...view, getTextRangeRects };
    const participants = [null, { anchor: 2, head: 2 }, { anchor: -1, head: 3 },
      { anchor: 1.5, head: 3 }, { anchor: 1, head: 99 }].map(selection => ({ ...peer, selection }));
    expect(measurePresenceSelections(geometry, { document, participants })).toEqual([]);
    expect(measurePresenceSelections(geometry, { document: schema.nodeFromJSON(document.toJSON()), participants: [peer] })).toEqual([]);
    expect(getTextRangeRects).not.toHaveBeenCalled();
  });

  it("hides unavailable geometry without inventing a bounding box", () => {
    const { view } = fixture();
    expect(measurePresenceSelections(view, { document, participants: [peer] })).toEqual([]);
    const getTextRangeRects = vi.fn(() => null);
    expect(measurePresenceSelections({ ...view, getTextRangeRects }, { document, participants: [peer] })).toEqual([]);
    getTextRangeRects.mockImplementation(() => { throw new Error("Not realized"); });
    expect(measurePresenceSelections({ ...view, getTextRangeRects }, { document, participants: [peer] })).toEqual([]);
  });
});
