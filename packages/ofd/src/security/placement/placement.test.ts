import { describe, expect, it } from "vitest";
import { parseOFDSealPlacements, stringifyOFDSealPlacements } from "./read";
import type { OFDSealPlacements } from "./types";

const placements: OFDSealPlacements = { format: "quirekit.ofd.seal-placements", version: 1, unit: "mm", document: { pageCount: 2, docId: "a" },
  groups: [{ id: "g1", kind: "riding", size: { width: 40, height: 40 }, riding: { edge: "right", from: 0, to: 1, top: 40 }, seal: { source: "builtin", id: "red" },
    stamps: [{ document: "Doc_0/Document.xml", pageRef: "1", boundary: "190 40 40 40", clip: "0 0 20 40" },
      { document: "Doc_0/Document.xml", pageRef: "2", boundary: "170 40 40 40", clip: "20 0 20 40" }] }] };

describe("seal placement data", () => {
  it("round-trips exactly", () => { expect(parseOFDSealPlacements(stringifyOFDSealPlacements(placements))).toEqual(placements); });

  it("explains what is wrong", () => {
    const broken = (change: (value: Record<string, any>) => void): string => {
      const value = JSON.parse(JSON.stringify(placements)); change(value); return JSON.stringify(value);
    };
    expect(() => parseOFDSealPlacements("x")).toThrow("不是 JSON");
    expect(() => parseOFDSealPlacements(broken(value => { value.unit = "pt"; }))).toThrow("单位必须是毫米");
    expect(() => parseOFDSealPlacements(broken(value => { value.groups[0].stamps[0].boundary = "1 2 3"; }))).toThrow("第 1 组第 1 个章位的 boundary");
    expect(() => parseOFDSealPlacements(broken(value => { value.groups[0].stamps[1].pageRef = "P2"; }))).toThrow("不是页面 ID");
    expect(() => parseOFDSealPlacements(broken(value => { value.groups.push(value.groups[0]); }))).toThrow("id 重复");
  });
});
