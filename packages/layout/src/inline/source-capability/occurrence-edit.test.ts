import { describe, expect, it } from "vitest";
import { mapQuireOccurrenceTextAcrossEdit } from "@quirekit/layout/inline";

const anchor = "paragraph-1:inline-source:0:wordField";
const before = new Map([[anchor, "3"], ["position:10", "3"], ["position:4", "1"]]);

describe("candidate text across a text edit", () => {
  it("moves position keys behind an insertion and keeps anchor ids and keys before it", () => {
    expect([...mapQuireOccurrenceTextAcrossEdit(before, { from: 6, inserted: 2, deleted: 0 })])
      .toEqual([[anchor, "3"], ["position:12", "3"], ["position:4", "1"]]);
  });

  it("moves a source that sat exactly at the edit start", () => {
    expect(mapQuireOccurrenceTextAcrossEdit(before, { from: 10, inserted: 1, deleted: 0 }).get("position:11")).toBe("3");
  });

  it("moves keys behind a deletion and drops a source inside the deleted text", () => {
    expect([...mapQuireOccurrenceTextAcrossEdit(before, { from: 6, inserted: 0, deleted: 3 })])
      .toEqual([[anchor, "3"], ["position:7", "3"], ["position:4", "1"]]);
    expect([...mapQuireOccurrenceTextAcrossEdit(before, { from: 9, inserted: 1, deleted: 2 }).keys()])
      .toEqual([anchor, "position:4"]);
  });
});
