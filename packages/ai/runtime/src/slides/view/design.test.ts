import { describe, expect, it } from "vitest";
import { directionLines } from "./design";
import { createQuireAiSlidesIdentity, renderQuireAiSlidesView } from "./view";
import type { QuireAiSlidesSlide, QuireAiSlidesSnapshot } from "../types";

/**
 * @param key - Slide key.
 * @param design - Measured design.
 * @returns A slide with one title shape.
 */
const slide = (key: string, design?: QuireAiSlidesSlide["design"]): QuireAiSlidesSlide => ({
  key, layout: null, hidden: false, notes: "",
  shapes: [{ id: 2, name: "Title", kind: "text", placeholder: "title", text: "Title", bounds: { x: 0, y: 0, width: 3_600_000, height: 720_000 } },
    { id: 3, name: "Body", kind: "text", placeholder: null, text: "Body", bounds: { x: 36_000, y: 900_000, width: 3_600_000, height: 720_000 } }],
  ...(design ? { design } : {})
});

/** @param slides - Slides. @returns A 16:9 deck. */
const deck = (slides: QuireAiSlidesSlide[]): QuireAiSlidesSnapshot => ({ size: { width: 12_192_000, height: 6_858_000 }, slides });

describe("slide design notes", () => {
  it("words measured facts after the layout problems, naming blocks", () => {
    const view = renderQuireAiSlidesView(deck([slide("a", { facts: [
      { kind: "dense", amount: 120, limit: 80 },
      { kind: "small-text", shape: 3, size: 12, minimum: 16 },
      { kind: "weak-hierarchy", shape: 2, size: 20, body: 18 },
      { kind: "low-contrast", shape: 3, ratio: 2.14, needed: 4.5 },
      { kind: "near-alignment", shapes: [2, 3], offset: 36_000 },
      { kind: "crowded", coverage: 0.82, limit: 0.7 },
      { kind: "low-contrast", shape: 2, ratio: 1.003, needed: 3 }
    ] })]), createQuireAiSlidesIdentity()).text;
    expect(view).toContain("design notes:");
    expect(view).toContain("120 words on the slide; this deck reads best with 80 or fewer per slide");
    expect(view).toContain("[b2] text at 12pt is below 16pt");
    expect(view).toContain("[b1] the title at 20pt is hardly larger than the body text at 18pt");
    expect(view).toContain("[b2] text contrast 2.1:1 is below 4.5:1");
    expect(view).toContain("[b1] and [b2] left edges are 0.1cm apart");
    expect(view).toContain("cover 82% of the slide; leave more room, 70% at most");
    expect(view).toContain("[b1] text is nearly invisible against what is behind it (contrast 1:1); fix its colour or move it");
  });

  it("names the recorded brief at the top, or that none is recorded", () => {
    const brief = renderQuireAiSlidesView({ ...deck([slide("a")]), brief: { delivery: "spoken", minutes: 15, venue: "room", purpose: "a book-club talk", audience: "students" } }, createQuireAiSlidesIdentity()).text;
    expect(brief.split("\n")[1]).toBe("Brief: spoken, 15 minutes, projected in a room; for a book-club talk; audience: students.");
    expect(renderQuireAiSlidesView({ ...deck([slide("a")]), brief: null }, createQuireAiSlidesIdentity()).text.split("\n")[1]).toBe("No brief recorded for this deck.");
    expect(renderQuireAiSlidesView(deck([slide("a")]), createQuireAiSlidesIdentity()).text).not.toContain("brief");
  });

  it("notes the third slide in a row with one composition, and none without facts", () => {
    const same = { composition: "content:title+bullets", facts: [] };
    const view = renderQuireAiSlidesView(deck([slide("a", same), slide("b", same), slide("c", same), slide("d", { composition: "content:title+bigNumber", facts: [] })]),
      createQuireAiSlidesIdentity()).text;
    const sections = view.split(/\n(?=\[s\d+\])/u);
    expect(sections[2]).not.toContain("design notes");
    expect(sections[3]).toContain("same composition (content:title+bullets) as the 2 slides before it");
    expect(sections[4]).not.toContain("design notes");
  });

  it("notes a takeaway on the third slide in a row", () => {
    const view = renderQuireAiSlidesView(deck([
      slide("a", { composition: "content:title+bigNumber+takeaway", facts: [] }),
      slide("b", { composition: "content:title+steps+takeaway", facts: [] }),
      slide("c", { composition: "content:title+cards+takeaway", facts: [] })
    ]), createQuireAiSlidesIdentity()).text;
    expect(view.split(/\n(?=\[s\d+\])/u)[3]).toContain("a takeaway on 3 slides in a row");
  });

  it("lists the storyline with its status, sections and missing facts", () => {
    const view = renderQuireAiSlidesView({ ...deck([slide("a")]), plan: { status: "draft", slides: [
      { point: "安全，从入职第一天开始", proof: "封面", section: "开场" },
      { point: "出事后的第一个小时最关键", proof: "四个步骤", section: "上报", missing: ["信息安全热线"] }
    ] } }, createQuireAiSlidesIdentity()).text;
    expect(view).toContain("Storyline, 2 slide(s), draft: the user is reviewing it in the storyline view:");
    expect(view).toContain("  开场\n    1. 安全，从入职第一天开始 — 封面");
    expect(view).toContain("    2. 出事后的第一个小时最关键 — 四个步骤 (missing: 信息安全热线)");
  });
});

describe("offered directions", () => {
  it("lists the layout problems of a direction's samples and asks for them to be fixed", () => {
    const lines = directionLines([
      { name: "深蓝", primary: "#1F3A8A", motif: "细线", samples: 3, problems: [{ sample: 2, kind: "overflow", objects: [4], amount: 180_000 }, { sample: 3, kind: "overlap", objects: [2, 2], amount: 72_000 }] },
      { name: "琥珀", primary: "#F59E0B", motif: "圆点", samples: 2 }
    ]).join("\n");
    expect(lines).toContain("sample 2 layout problem: object 4 text runs 0.5cm past its text box");
    expect(lines).toContain("sample 3 layout problem: object 2 text overlaps another part of the same object by 0.2cm");
    expect(lines).toContain("Fix the samples' layout problems with setDeckDirections before the user chooses");
    expect(directionLines([{ name: "琥珀", primary: "#F59E0B", motif: "圆点", samples: 2 }]).join("\n")).not.toContain("Fix the samples");
  });
});
