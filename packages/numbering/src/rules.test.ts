import { describe, expect, it } from "vitest";
import {
  createNumberingCounter,
  mergeIndentation,
  numberingPresets,
  readSequenceActions,
  resolveMarkerTab,
  resolvePictureSize,
  type NumberingLevel
} from "./index";

const decimal: NumberingLevel = { format: "decimal", text: "%1.", start: 1 };

describe("counting", () => {
  it("counts on from the region before", () => {
    const levels = [decimal, { ...decimal, text: "%1.%2." }];
    const first = createNumberingCounter();
    first.next({ key: "a", levels, level: 0 });
    const carry = first.counters();
    const second = createNumberingCounter(carry);
    expect(second.next({ key: "a", levels, level: 1 }).text).toBe("1.1.");
    expect(second.next({ key: "a", levels, level: 0 })).toEqual({ kind: "ordered", text: "2.", value: 2, counters: [2, undefined] });
    expect(second.counters()).toEqual({ a: [2, null] });
    expect(carry).toEqual({ a: [1] });
  });

  it("rejects a paragraph whose level is missing", () => {
    expect(() => createNumberingCounter().next({ key: "a", levels: [decimal], level: 1 })).toThrow(RangeError);
  });
});

describe("marker layout", () => {
  it("takes every indentation field from the first layer that sets it", () => {
    expect(mergeIndentation([
      { start: 0, end: null, firstLine: null },
      { start: 720, end: null, firstLine: -360 },
      { start: 1, end: 2, firstLine: 3 }
    ])).toEqual({ start: 0, end: 2, firstLine: -360 });
  });

  it("goes to the nearest stop, and to the default interval without one", () => {
    const stops = [{ position: 720, alignment: "start" }, { position: 480, alignment: "bar" }];
    expect(resolveMarkerTab(300, stops, 420)).toEqual({ position: 720, source: "stop" });
    expect(resolveMarkerTab(720, stops, 420)).toEqual({ position: 720, source: "stop" });
    expect(resolveMarkerTab(300, [...stops, { position: 720, alignment: "clear" }], 420)).toEqual({ position: 420, source: "default-grid" });
    expect(resolveMarkerTab(300, [{ position: 420, alignment: "clear" }], 420)).toEqual({ position: 840, source: "default-grid" });
  });

  it("scales a picture bullet with the font size", () => {
    expect(resolvePictureSize({ widthPt: 12, heightPt: 6 }, 14)).toEqual({ width: 12, height: 6 });
    expect(resolvePictureSize({ widthPt: 6 }, 26)).toEqual({ width: 12, height: 12 });
    expect(resolvePictureSize({}, 14)).toEqual({ width: 14, height: 14 });
  });
});

describe("restarting and continuing", () => {
  const item = (key: string, more = {}) => ({ key, level: 0, definition: decimal, ...more });

  it("restarts only after an earlier number of the same list", () => {
    expect(readSequenceActions([item("a"), item("a")], 0)).toEqual({ canRestart: false, canContinue: false, continueFrom: null });
    expect(readSequenceActions([item("a"), item("a")], 1)).toEqual({ canRestart: true, canContinue: false, continueFrom: null });
    expect(readSequenceActions([item("a"), item("a", { startOverride: 1 })], 1)).toEqual({ canRestart: true, canContinue: true, continueFrom: 1 });
  });

  it("continues the nearest earlier list that matches", () => {
    const other = { definition: { format: "upperRoman", text: "%1." } as const };
    expect(readSequenceActions([item("a"), item("b"), item("c", other), item("d")], 3).continueFrom).toBe(1);
    expect(readSequenceActions([item("a"), item("b", other)], 1).canContinue).toBe(false);
    expect(readSequenceActions([item("a", { level: 1 }), item("b", { level: 1, ...other })], 1).continueFrom).toBe(0);
  });
});

describe("built-in presets", () => {
  it("has one level or all nine, under ids of its own", () => {
    expect(new Set(numberingPresets.map(({ id }) => id)).size).toBe(numberingPresets.length);
    for (const { levels, scope } of numberingPresets) expect(levels).toHaveLength(scope === "singleLevel" ? 1 : 9);
  });

  it("offers a default for each list family", () => {
    for (const kind of ["ordered", "bullet", "task"]) {
      expect(numberingPresets.find(({ id }) => id === `word.${kind}.default`)).toMatchObject({ kind, scope: "multilevel" });
    }
  });
});
