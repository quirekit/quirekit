import { expect, it } from "vitest";
import { drawingPresetNames } from "../presets/names";
import { drawingShapeCatalog } from "./data";

it("exposes each supported standard geometry once with both localized names", () => {
  const entries = drawingShapeCatalog.flatMap(group => [...group.items]);
  expect(entries.map(entry => entry[0]).sort()).toEqual([...drawingPresetNames].sort());
  expect(drawingShapeCatalog).toHaveLength(9);
  expect(entries.every(([, chinese, english]) => chinese.length > 0 && english.length > 0)).toBe(true);
});
