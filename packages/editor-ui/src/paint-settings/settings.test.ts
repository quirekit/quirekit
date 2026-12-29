import { describe, expect, it } from "vitest";
import { samplePaintStops } from "./color";
import {
  addPaintStop, changePaintFillKind, changePaintGradientType, changePaintStart, createPaintGradientPresets, defaultPaintOutline, defaultPaintShadow, describePaintFill,
  describePaintOutline, describePaintShadow, editPaintStop, paintDashes, paintGradientImage, projectPaintFill, removePaintStop, type PaintFill
} from ".";

const theme = ["#2563EB", "#DC2626", "#16A34A", "#7C3AED", "#0891B2", "#EA580C"];
const options = { kinds: ["none", "solid", "gradient"], theme } as const;
const middle = { left: 0.5, top: 0.5, right: 0.5, bottom: 0.5 };
const stops = [{ position: 0, color: "#000000", opacity: 1 }, { position: 1, color: "#FFFFFF", opacity: 0 }];

it("makes one preset from each theme color, light to full", () => {
  const presets = createPaintGradientPresets("zh-CN", theme);
  expect(presets.map(preset => preset.label)).toEqual(theme.map((_, index) => `主题色 ${index + 1}`));
  expect(presets.map(preset => preset.result.at(-1)!.color)).toEqual(theme);
  expect(presets[0]!.result[0]!.color).toBe("#C2D3F9");
});

describe("fill", () => {
  it("chooses nothing while the selected fills differ", () => {
    const view = projectPaintFill("zh-CN", undefined, options);
    expect(view).toMatchObject({ kind: "", gradient: undefined, patterns: [] });
    expect(view.kinds.map(kind => kind.label)).toEqual(["无", "纯色", "渐变"]);
  });

  it("starts another kind from the current color and black from the theme", () => {
    const red = changePaintFillKind({ kind: "solid", color: "#DC2626", opacity: 0.5 }, "gradient", theme);
    expect(red.kind === "gradient" && red.gradient.stops[1]!.color).toBe("#DC2626");
    expect(changePaintFillKind(red, "solid", theme)).toEqual({ kind: "solid", color: "#DC2626", opacity: 1 });
    const black = changePaintFillKind({ kind: "solid", color: "#000000", opacity: 1 }, "gradient", theme);
    expect(black.kind === "gradient" && black.gradient.stops[1]!.color).toBe(theme[0]);
  });

  it("names the current preset and starting point", () => {
    const gradient = { type: "rect", angle: 0, scaled: false, rotateWithShape: true, focus: middle, stops: createPaintGradientPresets("en", theme)[2]!.result } as const;
    /** @param value - Gradient. @returns What its settings show. */
    const show = (value: Extract<PaintFill, { kind: "gradient" }>["gradient"]) => projectPaintFill("en", { kind: "gradient", gradient: value }, options).gradient!;
    expect(show(gradient)).toMatchObject({ preset: "2", start: "0.5,0.5" });
    expect(show(gradient).starts.map(start => changePaintStart(gradient, start.value)).map(changed => show(changed).start)).toEqual(show(gradient).starts.map(start => start.value));
    expect(show({ ...gradient, focus: { left: 0.2, top: 0, right: 0.8, bottom: 1 } }).start).toBeUndefined();
    expect(show({ ...gradient, type: "linear" }).starts).toEqual([]);
    expect(show({ ...gradient, type: "shape" }).starts).toEqual([]);
  });

  it("keeps the colors when the type changes", () => {
    const gradient = { type: "linear", angle: 90, scaled: false, rotateWithShape: true, focus: { left: 0, top: 0, right: 1, bottom: 1 }, stops } as const;
    expect(changePaintGradientType(gradient, "rect")).toEqual({ ...gradient, type: "rect" });
    expect(changePaintGradientType(gradient, "shape").focus).toEqual(middle);
  });
});

describe("color stops", () => {
  it("adds one in the color the gradient has there", () => {
    expect(addPaintStop(stops, 0.5)).toEqual({ active: 1, stops: [stops[0], { position: 0.5, color: "#808080", opacity: 0.5 }, stops[1]] });
    expect(samplePaintStops(stops, 0)).toEqual({ color: "#000000", opacity: 1 });
  });

  it("follows one dragged past another", () => {
    const three = addPaintStop(stops, 0.5).stops;
    const moved = editPaintStop(three, 0, { position: 0.7 });
    expect(moved.active).toBe(1);
    expect(moved.stops.map(stop => stop.position)).toEqual([0.5, 0.7, 1]);
    expect(editPaintStop(stops, 0, { position: 1 }).active).toBe(0);
  });

  it("keeps two", () => {
    expect(removePaintStop(stops, 1).stops).toBe(stops);
    expect(removePaintStop(addPaintStop(stops, 0.5).stops, 1)).toEqual({ stops, active: 0 });
  });
});

it("describes the current value on one line", () => {
  const lines = [describePaintFill("zh-CN", { kind: "solid", color: "#DC2626", opacity: 1 }), describePaintOutline("zh-CN", { ...defaultPaintOutline, width: 1 }),
    describePaintShadow("zh-CN", defaultPaintShadow)];
  expect(lines.map(line => line.text)).toEqual(["纯色", "1 磅", "有"]);
  for (const line of lines) expect(line.swatch).toMatch(/^url\("data:image\/svg/u);
  expect(describePaintOutline("en", defaultPaintOutline).text).toBe("0.75 pt");
  expect([describePaintFill("zh-CN", { kind: "none" }), describePaintOutline("zh-CN", null), describePaintShadow("zh-CN", null)]).toEqual(Array(3).fill({ text: "无", swatch: null }));
  expect([describePaintFill("zh-CN", undefined), describePaintOutline("zh-CN", undefined), describePaintShadow("zh-CN", undefined)]).toEqual(Array(3).fill({ text: "混合", swatch: undefined }));
});

it("lists a rare dash only while it is in use", () => {
  expect(paintDashes("en")).toHaveLength(8);
  expect(paintDashes("en", "sysDashDotDot").at(-1)).toEqual({ value: "sysDashDotDot", label: "Short dash dot dot" });
});

it("pictures every type of gradient", () => {
  const gradient = { angle: 0, scaled: false, rotateWithShape: true, focus: middle, stops };
  for (const [type, tag] of [["linear", "linearGradient"], ["circle", "radialGradient"], ["rect", "polygon"], ["shape", "polygon"]] as const) {
    expect(decodeURIComponent(paintGradientImage({ ...gradient, type }, 40, 28))).toContain(`<${tag}`);
  }
});
