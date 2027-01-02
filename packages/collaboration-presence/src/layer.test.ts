// @vitest-environment happy-dom
import { Schema } from "@quirekit/pm-model";
import type { QuireMountedEditorView } from "@quirekit/core";
import { describe, expect, it, vi } from "vitest";
import { mountPresenceLayer } from "./layer";
import type { PresenceParticipant } from "./types";

describe("passive presence layer lifecycle", () => {
  it("coalesces range and caret work, clips line bands and releases every listener", () => {
    const schema = new Schema({ nodes: { doc: { content: "text*" }, text: {} } });
    const doc = schema.node("doc", null, schema.text("abcdef"));
    const viewport = document.createElement("div");
    const file = document.createElement("section");
    file.append(viewport); document.body.append(file);
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 50, 200, 150));
    let frame: FrameRequestCallback | undefined;
    const request = vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => { frame = callback; return 7; });
    const cancel = vi.spyOn(window, "cancelAnimationFrame");
    const release = vi.fn();
    let geometryUpdate = (): void => {};
    const coordsAtPos = vi.fn(() => ({ left: 150, right: 150, top: 80, bottom: 100 }));
    const getTextRangeRects = vi.fn(() => [
      { x: 90, y: 80, width: 60, height: 20 }, { x: 110, y: 180, width: 40, height: 50 },
      { x: 400, y: 80, width: 60, height: 20 }
    ]);
    const view = { state: { doc, selection: { anchor: 1, head: 1 } }, coordsAtPos, getTextRangeRects,
      onGeometryUpdate: (listener: () => void) => { geometryUpdate = listener; return release; } } as unknown as QuireMountedEditorView;
    const selection = view.state.selection;
    const layer = mountPresenceLayer({ view, viewport });
    const peer: PresenceParticipant = { id: "peer", userId: "bob", name: "Bob", color: "#2879c8", activity: "viewing", selection: { anchor: 1, head: 5 } };
    try {
      layer.update({ document: doc, participants: [peer] });
      layer.update({ document: doc, participants: [peer] });
      geometryUpdate();
      document.dispatchEvent(new Event("scroll"));
      window.dispatchEvent(new Event("resize"));
      expect(request).toHaveBeenCalledTimes(1);
      frame!(0);
      expect(coordsAtPos).toHaveBeenCalledTimes(1);
      expect(getTextRangeRects).toHaveBeenCalledTimes(1);
      expect(view.state.selection).toBe(selection);
      const nodes = Array.from(document.querySelectorAll<HTMLElement>(".qk-presence-selection"));
      expect(nodes).toHaveLength(2);
      expect(nodes.map(node => [node.style.left, node.style.top, node.style.width, node.style.height]).sort()).toEqual([
        ["0px", "30px", "50px", "20px"], ["10px", "130px", "40px", "20px"]
      ]);
      expect(nodes.every(node => node.style.pointerEvents === "none")).toBe(true);
      expect(document.querySelector(".qk-presence-layer")!.getAttribute("aria-hidden")).toBe("true");
      expect(document.querySelector(".qk-presence-layer")!.parentElement).toBe(viewport.parentElement);
      layer.update({ document: doc, participants: [{ ...peer, selection: { anchor: 5, head: 5 } }] });
      frame!(0);
      expect(document.querySelectorAll(".qk-presence-selection")).toHaveLength(0);
      expect(document.querySelectorAll(".qk-presence-caret")).toHaveLength(1);
      layer.update({ document: doc, participants: [] });
      layer.destroy(); layer.destroy();
      expect(cancel).toHaveBeenCalledWith(7);
      expect(release).toHaveBeenCalledTimes(1);
      expect(document.querySelector(".qk-presence-layer")).toBeNull();
      const count = request.mock.calls.length;
      document.dispatchEvent(new Event("scroll")); window.dispatchEvent(new Event("resize")); geometryUpdate();
      expect(request).toHaveBeenCalledTimes(count);
    } finally { layer.destroy(); file.remove(); vi.restoreAllMocks(); }
  });

  it("mounts the layer in the container the host names", () => {
    const viewport = document.createElement("div");
    const area = document.createElement("section");
    document.body.append(area, viewport);
    const layer = mountPresenceLayer({ view: { state: { doc: null } } as unknown as QuireMountedEditorView, viewport, container: area });
    expect(area.querySelector(".qk-presence-layer")).not.toBeNull();
    layer.destroy();
    expect(area.childElementCount).toBe(0);
    area.remove(); viewport.remove();
  });
});
