import { describe, expect, it } from "vitest";
import { editorRulerClass } from "./class-names";
import { constrainEditorRulerMargin, snapEditorRulerValue } from "./geometry";
import { applyEditorRulerParagraphDrag, projectEditorRulerParagraphMarkers } from "./paragraph";
import { projectEditorRulerScaleLabels } from "./scale";

describe("shared ruler", () => {
  it("labels whole centimetres from the body origin in any page unit", () => {
    // A4 in millimetres with a 25 mm left margin.
    const labels = projectEditorRulerScaleLabels({ pageWidth: 210, left: 25, unit: "centimeter", characterPitch: 4.2, unitsPerCentimeter: 10 });
    expect(labels.slice(0, 4)).toEqual([{ position: 5, text: "2" }, { position: 15, text: "1" }, { position: 35, text: "1" }, { position: 45, text: "2" }]);
    expect(labels.at(-1)!.position).toBeLessThanOrEqual(210);
  });

  it("projects markers and couples the first-line and start markers like Word", () => {
    const indentation = { start: 10, end: 5, firstLine: 7 };
    expect(projectEditorRulerParagraphMarkers(indentation, 210, 25, 25, "ltr")).toEqual({ firstLine: 42, hanging: 35, start: 35, end: 180 });
    expect(projectEditorRulerParagraphMarkers(indentation, 210, 25, 25, "rtl").start).toBe(175);
    expect(applyEditorRulerParagraphDrag({ kind: "first-line", target: 0, bodyWidth: 160, minimumTextWidth: 4, indentation })).toEqual({ start: 10, end: 5, firstLine: -10 });
    expect(applyEditorRulerParagraphDrag({ kind: "end", target: 200, bodyWidth: 160, minimumTextWidth: 4, indentation }).end).toBe(0);
  });

  it("snaps, clamps margins and names elements for an existing product", () => {
    expect(snapEditorRulerValue(12.6, 2.5, false)).toBe(12.5);
    expect(snapEditorRulerValue(12.6, 2.5, true)).toBe(13);
    expect(constrainEditorRulerMargin("left", 190, { pageWidth: 210, minimumBodyWidth: 20, left: 25, right: 25 })).toEqual({ left: 165, right: 25 });
    expect(editorRulerClass("track", {})).toBe("qk-editor-ruler__track");
    expect(editorRulerClass("track", { legacyClassPrefix: "qk-classic-editor__ruler" })).toBe("qk-editor-ruler__track qk-classic-editor__ruler-track");
  });
});
