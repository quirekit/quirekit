import { describe, expect, it } from "vitest";
import { flowImageControls, flowImageOutput } from "./image-export";

const image = { width: 1200.5, height: 850, revision: 0, svg: "<svg/>", source: "" };

describe("flowchart image export", () => {
  it("uses the opening selection and localized labels for both renderers", () => {
    expect(flowImageControls("en", false).areas).toEqual([
      { value: "all", label: "Whole diagram" },
      { value: "selection", label: "Selection", disabled: true }
    ]);
    expect(flowImageControls("zh-CN", true).areas[1]).toEqual({ value: "selection", label: "当前选区", disabled: false });
  });

  it("allows vector export after changing away from an invalid raster scale", () => {
    expect(flowImageOutput(image, "svg", "", "en")).toMatchObject({ valid: true, size: "1201 × 850 px", limited: false });
    for (const scale of ["0", "", "Infinity", "8.01"]) {
      expect(flowImageOutput(image, "png", scale, "en")).toMatchObject({ valid: false, size: "— px" });
    }
  });

  it("reports the effective raster size and localized scale limit", () => {
    expect(flowImageOutput(image, "png", "2", "en")).toMatchObject({ valid: true, size: "2401 × 1700 px", limited: false });
    const output = flowImageOutput(image, "png", "8", "en");
    expect(output.limited).toBe(true);
    expect(output.description).toContain("The image is large");
  });
});
