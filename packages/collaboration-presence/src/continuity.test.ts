// @vitest-environment happy-dom
import { Schema } from "@quirekit/pm-model";
import type { QuireMountedEditorView } from "@quirekit/core";
import { expect, it, vi } from "vitest";
import { mountPresenceLayer } from "./layer";
import type { PresenceParticipant } from "./types";

it("keeps caret and range identity until matching geometry commits, then clears genuine removals", () => {
  const schema = new Schema({ nodes: { doc: { content: "text*" }, text: {} } });
  const before = schema.node("doc", null, schema.text("abcdef"));
  const after = schema.node("doc", null, schema.text("Xabcdef"));
  const viewport = document.createElement("div");
  document.body.append(viewport);
  vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 300, 200));
  let frame: FrameRequestCallback | undefined;
  const request = vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => { frame = callback; return 1; });
  let committed = before;
  let geometryUpdate = (): void => {};
  const state = { doc: before };
  const coordsAtPos = vi.fn((pos: number) => ({ left: pos * 10, right: pos * 10, top: 30, bottom: 50 }));
  const getTextRangeRects = vi.fn((_range: unknown, doc: typeof before) => doc === committed
    ? [{ x: 10, y: 30, width: 40, height: 20 }] : null);
  const view = { state, coordsAtPos, getTextRangeRects,
    onGeometryUpdate: (listener: () => void) => { geometryUpdate = listener; return () => {}; } } as unknown as QuireMountedEditorView;
  const peer: PresenceParticipant = { id: "b", userId: "bob", name: "Bob", color: "#2879c8",
    activity: "viewing", selection: { anchor: 1, head: 5 } };
  const layer = mountPresenceLayer({ view, viewport });
  try {
    layer.update({ document: before, participants: [peer] }); frame!(0);
    const caret = document.querySelector<HTMLElement>(".qk-presence-caret")!;
    const range = document.querySelector<HTMLElement>(".qk-presence-selection")!;
    expect(caret).not.toBeNull(); expect(range).not.toBeNull();
    state.doc = after;
    layer.update({ document: after, participants: [{ ...peer, selection: { anchor: 2, head: 6 } }] }); frame!(0);
    expect(coordsAtPos).toHaveBeenCalledTimes(1);
    expect(getTextRangeRects).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".qk-presence-caret")).toBe(caret);
    expect(document.querySelector(".qk-presence-selection")).toBe(range);
    committed = after; geometryUpdate(); frame!(0);
    expect(document.querySelector(".qk-presence-caret")).toBe(caret);
    expect(document.querySelector(".qk-presence-selection")).toBe(range);
    expect(caret.style.left).toBe("60px");
    state.doc = before;
    layer.update({ document: before, participants: [{ ...peer, activity: "editing", selection: null }] }); frame!(0);
    expect(document.querySelector(".qk-presence-caret")).toBeNull();
    expect(document.querySelector(".qk-presence-selection")).toBeNull();
    expect(request.mock.calls.length).toBe(4);
  } finally { layer.destroy(); viewport.remove(); vi.restoreAllMocks(); }
});
