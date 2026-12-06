import { expect, it } from "vitest";
import { shapeName } from "../edit/targets";
import { renderShape } from "./shape";

it("says a picture placeholder is filled after the request, so it is kept", () => {
  const lines = renderShape("b3", { id: 3, name: "image", kind: "other", placeholder: null, text: "", form: "rect", pending: "一只圆滚滚的小乌鸦", bounds: { x: 0, y: 0, width: 360000, height: 360000 } });
  expect(lines).toEqual(["  [b3] rect @0,0 1×1cm picture placeholder, being filled with a generated picture (keep it; slide_look waits for it): 一只圆滚滚的小乌鸦"]);
});

it("asks for another picture where one could not be generated", () => {
  const lines = renderShape("b3", { id: 3, name: "image", kind: "other", placeholder: null, text: "配图未能生成", failed: "小朋友背着书包", bounds: { x: 0, y: 0, width: 360000, height: 360000 } });
  expect(lines).toEqual(["  [b3] object @0,0 1×1cm picture placeholder whose picture could not be generated, possibly refused by the picture service: 小朋友背着书包. Replace its text with a different description of a picture that fits the slide to generate a new one; delete it only when the slide reads well without a picture"]);
});

it("names a picture placeholder as a picture for people", () => {
  const shape = { id: 3, name: "image", kind: "other", placeholder: null, text: "配图未能生成", failed: "小朋友背着书包", bounds: { x: 0, y: 0, width: 360000, height: 360000 } } as const;
  expect(shapeName(shape)).toBe("配图");
});
