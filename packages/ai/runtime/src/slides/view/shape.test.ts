import { expect, it } from "vitest";
import { renderShape } from "./shape";

it("says a picture placeholder is filled after the request, so it is kept", () => {
  const lines = renderShape("b3", { id: 3, name: "image", kind: "other", placeholder: null, text: "", form: "rect", pending: "一只圆滚滚的小乌鸦", bounds: { x: 0, y: 0, width: 360000, height: 360000 } });
  expect(lines).toEqual(["  [b3] rect @0,0 1×1cm picture placeholder, being filled with a generated picture (keep it; slide_look waits for it): 一只圆滚滚的小乌鸦"]);
});
