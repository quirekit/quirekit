// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { createEditorRulerTabInteraction } from "./interaction";
import { createEditorRulerTabsView, renderEditorRulerTabs } from "./view";
import type { EditorRulerTabStop } from "./types";

/** @param stops - Stops to show. @returns A 210-pixel track over a 210-unit page with the tab DOM rendered. */
function ruler(stops?: readonly EditorRulerTabStop[]) {
  const track = document.createElement("div");
  document.body.append(track);
  track.getBoundingClientRect = () => ({ left: 0, top: 100, width: 210, height: 14, right: 210, bottom: 114, x: 0, y: 100, toJSON: () => ({}) });
  const view = createEditorRulerTabsView(track, {});
  renderEditorRulerTabs(view, { pageWidthPixels: 210, pageWidth: 210, ...(stops ? { stops } : {}), defaults: [60, 70], selected: "right", kinds: ["left", "right"],
    labels: { selector: "右对齐式制表符", stop: stop => `${stop.alignment} ${stop.position}` } }, {});
  return { track, view };
}

describe("ruler tab stops", () => {
  it("draws a marker per stop, default ticks and the selected kind", () => {
    const { view } = ruler([{ position: 40, alignment: "left" }, { position: 50, alignment: "decimal" }]);
    expect(view.markers.map(marker => [marker.style.left, marker.dataset.rulerTabKind, marker.getAttribute("aria-label")]))
      .toEqual([["40px", "left", "left 40"], ["50px", "decimal", "decimal 50"]]);
    expect(view.layer.querySelectorAll("[data-ruler-tab-default]")).toHaveLength(2);
    expect(view.selector.dataset.rulerTabKind).toBe("right");
    // Outside a paragraph the stops and ticks go away.
    const empty = ruler();
    expect(empty.view.markers).toHaveLength(0);
    expect(empty.view.layer.querySelectorAll("[data-ruler-tab-default]")).toHaveLength(0);
  });

  it("adds, moves and removes stops with one commit per gesture", () => {
    let stops: readonly EditorRulerTabStop[] = [{ position: 40, alignment: "left" }];
    const { track, view } = ruler(stops), commits: (readonly EditorRulerTabStop[])[] = [];
    const interaction = createEditorRulerTabInteraction(track, view, {
      readGeometry: () => ({ pageWidth: 210, start: 25, end: 185 }), readStops: () => stops, readSelected: () => "right", cycleSelected: () => {},
      snap: raw => Math.round(raw), commit: next => { commits.push(next); stops = next; }, openDialog: () => {}, render: () => {} });
    const pointer = (type: string, target: EventTarget, x: number, y = 107) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 1 }));
    pointer("pointerdown", track, 100);
    expect(commits.at(-1)).toEqual([{ position: 40, alignment: "left" }, { position: 100, alignment: "right" }]);
    view.markers[0]!.setPointerCapture = () => {};
    pointer("pointerdown", view.markers[0]!, 40); pointer("pointermove", window, 70); pointer("pointerup", window, 70);
    expect(commits.at(-1)).toEqual([{ position: 70, alignment: "left" }, { position: 100, alignment: "right" }]);
    pointer("pointerdown", view.markers[0]!, 70); pointer("pointermove", window, 70, 200); pointer("pointerup", window, 70, 200);
    expect(commits.at(-1)).toEqual([{ position: 100, alignment: "right" }]);
    expect(commits).toHaveLength(3);
    interaction.destroy();
  });
});
