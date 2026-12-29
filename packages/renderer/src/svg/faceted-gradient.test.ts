import { expect, it } from "vitest";
import type { QuireFacetedGradientPaint } from "../core/display-list";
import { serializeSvgNode } from "./node";
import { describeGradient } from "./paint/path";

const gradient: QuireFacetedGradientPaint = { kind: "faceted", stops: [{ offset: 0, color: "#ffffff" }, { offset: 1, color: "#000000" }], facets: [
  { points: [{ x: 10, y: 10 }, { x: 5, y: 0 }, { x: 15, y: 0 }], from: { x: 10, y: 10 }, to: { x: 10, y: 0 } },
  { points: [{ x: 10, y: 10 }, { x: 15, y: 0 }, { x: 25, y: 20 }], from: { x: 10, y: 10 }, to: { x: 10, y: 10 } }
] };

it("describes a pattern of polygons, each with a gradient of its own", () => {
  const markup = serializeSvgNode(describeGradient("paint", gradient));
  expect(markup).toContain('<pattern id="paint" patternUnits="userSpaceOnUse" x="5" y="0" width="20" height="20">');
  expect(markup).toContain('shape-rendering="crispEdges" transform="translate(-5 0)"');
  expect(markup).toContain('<linearGradient id="paint-0" gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="10" y2="0">');
  expect(markup).toContain('<polygon points="10,10 5,0 15,0" fill="url(#paint-0)" />');
  expect(markup).toContain('<polygon points="10,10 15,0 25,20" fill="#ffffff" />');
});
