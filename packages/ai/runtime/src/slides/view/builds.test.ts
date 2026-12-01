import { describe, expect, it } from "vitest";
import { planQuireAiSlidesEdit } from "../edit/plan";
import { createQuireAiSlidesEditOperation } from "../edit/schema";
import type { QuireAiSlidesCommandInfo } from "@quirekit/ai-contract";
import type { QuireAiSlidesShape, QuireAiSlidesSnapshot } from "../types";
import { createQuireAiSlidesIdentity, renderQuireAiSlidesView } from "./view";

/** @param id - Shape id. @param text - Text. @returns A shape without a frame. */
const shape = (id: number, text: string): QuireAiSlidesShape => ({ id, name: `Shape ${id}`, kind: "text", placeholder: null, text, bounds: null });

/** Two columns along an axis: the first comes in at once, the second piece by piece. */
const deck: QuireAiSlidesSnapshot = {
  size: { width: 12_192_000, height: 6_858_000 },
  slides: [{
    key: "a", layout: null, hidden: false, notes: "",
    shapes: [shape(2, "Title"), shape(3, ""), shape(4, "1998"), shape(5, "搜索引擎"), shape(6, "2008"), shape(7, "问答社区")],
    structure: { header: [2], content: [{ kind: "items", layout: "row", items: [[4, 5], [6, 7]], links: [3] }], furniture: [] },
    builds: [
      { shapes: [4], start: "click", kind: "entrance", effect: "fadeIn" },
      { shapes: [5], start: "with", kind: "entrance", effect: "fadeIn" },
      { shapes: [6], start: "click", kind: "entrance", effect: "fadeIn" },
      { shapes: [7], start: "click", kind: "entrance", effect: "flyIn" },
      { shapes: [2], start: "after", kind: "emphasis", effect: "pulse" }
    ],
    design: { facts: [{ kind: "split-item", shapes: [6, 7], clicks: 2 }] }
  }]
};

describe("slide builds", () => {
  it("lists the show click by click, naming whole items by their ids", () => {
    const text = renderQuireAiSlidesView(deck, createQuireAiSlidesIdentity()).text;
    expect(text).toContain("builds, 3 click(s): click 1: [u1.1] fadeIn; click 2: [b5] fadeIn; click 3: [b6] [b1] flyIn, pulse (emphasis)");
    expect(text).toContain("[u1.2] comes in piece by piece over 2 moments; bring an item in at once");
  });

  it("targets a unit or an item with a command that acts on groups", () => {
    const identity = createQuireAiSlidesIdentity();
    renderQuireAiSlidesView(deck, identity);
    const commands = new Map<string, QuireAiSlidesCommandInfo>([["addShapeAnimation", { description: "Animates.", target: "shape", group: true }], ["setFill", { description: "Fills.", target: "shape" }]]);
    const scope = { snapshot: deck, identity, commands, operation: createQuireAiSlidesEditOperation(commands) };
    const plan = planQuireAiSlidesEdit([{ op: "addShapeAnimation", block: "u1.2" }, { op: "setFill", block: "u1.2" }], scope);
    expect(plan.steps[0]?.step).toMatchObject({ kind: "command", target: { slide: "a", shape: 6, shapes: [6, 7] } });
    expect(plan.failures[0]?.message).toContain("Operation 2");
  });
});
