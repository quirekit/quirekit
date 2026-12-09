import { expect, it } from "vitest";
import { mindMapMarkerGroups } from "@quirekit/mind-map";
import { mindMapMarkerSvg } from "./icons";
import { simpleMarkerIconGroup } from "./vendor";

it("draws every admitted marker as a self-contained square SVG", () => {
  for (const id of mindMapMarkerGroups.flatMap(group => group.admitted)) {
    const svg = mindMapMarkerSvg(id);
    expect(svg, id).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24">.*<\/svg>$/u);
    expect(svg, id).not.toMatch(/undefined|NaN/u);
  }
  expect(mindMapMarkerSvg("smiley-laugh")).toBeUndefined();
  expect(mindMapMarkerSvg("priority-7")).toContain(">7</text>");
  expect(simpleMarkerIconGroup.list.every(item => !item.name.includes("_"))).toBe(true);
});
