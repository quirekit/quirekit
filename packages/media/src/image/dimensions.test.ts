import { it, expect } from "vitest";
import { readQuireImageIntrinsicSize as size } from "./dimensions";

it("reads raster pixel dimensions independently of a drawing's crop and display size", () => {
  const png = new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,1,144,0,0,0,200]);
  const jpeg = new Uint8Array([255,216,255,224,0,4,1,2,255,194,0,11,8,0,200,1,144,1,1,17,0]);
  const gif = new Uint8Array([71,73,70,56,57,97,144,1,200,0,0,0,0]);
  for (const data of [png,jpeg,gif]) {
    expect(size(data)).toEqual({width:400,height:200});
    expect(size(data.subarray(0,8))).toBeUndefined();
  }
  jpeg[5] = 0;
  expect(size(jpeg)).toBeUndefined();
  expect(size(new Uint8Array(30))).toBeUndefined();
});
