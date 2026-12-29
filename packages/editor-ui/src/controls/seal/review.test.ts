import { describe, expect, it } from "vitest";
import { signatureReviewList, signatureReviewText } from "./review";

const entries = ["Anne","Bea"].map((title,index) => ({
  title, key:"sig-"+index, subtitle:"PDF", conclusion:"", groups:[], status:{label:"Unknown",color:"neutral" as const}
}));

describe("signature review presentation",() => {
  it("cycles from a folded list and handles a shorter, refreshed report",() => {
    const list = signatureReviewList(entries);
    expect(list.step(undefined,-1)).toBe(1);
    expect(list.step(undefined,1)).toBe(0);
    expect(list.step(1,1)).toBe(0);
    expect(list.step(0,-1)).toBe(1);
    expect(list.selection(["sig-1"])).toBe(1);
    expect(list.selection([])).toBeUndefined();
    expect(list.selection(["stale"])).toBeUndefined();
    expect(list.expanded(1)).toEqual(["sig-1"]);
    expect(list.expanded(3)).toEqual([]);
    expect(signatureReviewList([]).step(0,-1)).toBeUndefined();
  });
  it("uses one label per group and signer in both languages",() => {
    expect(signatureReviewText("en").group("Anne","Identity")).toBe("Identity · Anne");
    expect(signatureReviewText("zh-CN").group("张三","身份")).toBe("张三的身份");
  });
});
