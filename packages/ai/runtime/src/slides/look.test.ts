import { describe, expect, it } from "vitest";
import { createQuireAiSlidesLookTool } from "./look";
import { createQuireAiSlidesReadTool } from "./tools";
import type { QuireAiSlidesDocument } from "./types";
import { createQuireAiSlidesIdentity, renderQuireAiSlidesView } from "./view/view";

/** A two-slide deck port that draws every slide as the same tiny picture. */
const document = {
  isOpen: () => true,
  read: () => ({ size: { width: 12_192_000, height: 6_858_000 }, slides: ["a", "b"].map(key => ({ key, layout: null, hidden: false, notes: "", shapes: [] })) }),
  picture: async (slide: string) => ({ data: `picture-of-${slide}`, mimeType: "image/png" })
} as unknown as QuireAiSlidesDocument & Required<Pick<QuireAiSlidesDocument, "picture">>;

describe("slide look", () => {
  it("uses the page index alone and rejects stale labels when slides move while waiting for pictures", async () => {
    const identity = createQuireAiSlidesIdentity();
    identity.slide("a");
    let keys = ["a", "b"];
    const tool = createQuireAiSlidesLookTool({ ...document,
      slideKeys: () => keys,
      read: () => { throw new Error("Unexpected full read"); },
      settle: async () => { throw new Error("Unexpected layout review"); },
      pictureBatch: async () => {
        keys = ["b", "a"];
        return [{ data: "grid", mimeType: "image/png" }];
      }
    }, identity);
    const context = { signal: new AbortController().signal } as never;
    await expect(tool.execute({ slides: ["s1"], overview: true }, context)).rejects.toThrow("order changed");
    expect((await tool.execute({ slides: ["s1"], overview: true }, context)).summary).toContain("s1 (p2)");
  });

  it("maps a grid to the current page numbers in the requested order and keeps invalid ids out", async () => {
    const identity = createQuireAiSlidesIdentity();
    identity.slide("b");
    identity.slide("a");
    const tool = createQuireAiSlidesLookTool({ ...document,
      pictureBatch: async (keys, overview) => [{ data: String(overview) + keys.join(), mimeType: "image/png" }]
    }, identity);
    const context = { signal: new AbortController().signal } as never;
    const result = await tool.execute({ slides: ["s1", "s9", "s2"], overview: true }, context);
    expect(result.images?.map(image => image.data)).toEqual(["trueb,a"]);
    expect(result.value.slides).toEqual(["s1", "s2"]);
    expect(result.summary).toContain("s1 (p2), s2 (p1)");
    expect(result.summary).toContain("Not found: s9");
    await expect(tool.execute({ slides: ["s1"], clicks: [0], overview: true }, context)).rejects.toThrow("clicks");
  });

  it("offers a compact text read with notes, native table and chart values, without geometry", async () => {
    const identity = createQuireAiSlidesIdentity();
    const data = document.read();
    const snapshot = { ...data, slides: data.slides.map(slide => ({ ...slide, notes: "备注", shapes: [
      { id: 1, name: "title", text: "年报", bounds: null, kind: "text", placeholder: "title" },
      { id: 2, name: "table", text: "", bounds: null, kind: "table", placeholder: null, table: [["甲", "100"]] },
      { id: 3, name: "chart", text: "", bounds: null, kind: "chart", placeholder: null, chart: { kind: "bar", categories: ["华东"], series: [{ name: "收入", values: [70] }] } }
    ] as const })) };
    const tool = createQuireAiSlidesReadTool({ ...document, read: () => snapshot }, identity);
    const result = await tool.execute({ textOnly: true, limit: 1 }, { signal: new AbortController().signal } as never);
    for (const part of ["年报", "备注", "甲 | 100", "华东", "收入", "70", 'from="s2"']) expect(result.summary).toContain(part);
    expect(result.summary).not.toMatch(/\[b\d|Slide size|design notes/);
  });

  it("requests settled show states for a single slide and preserves the requested click order", async () => {
    const identity = createQuireAiSlidesIdentity();
    renderQuireAiSlidesView(document.read(), identity);
    const tool = createQuireAiSlidesLookTool({ ...document,
      picture: async (slide, click) => ({ data: slide + "/" + click, mimeType: "image/png" })
    }, identity);
    const context = { signal: new AbortController().signal } as never;
    const result = await tool.execute({ slides: ["s1"], clicks: [0, 2, 1] }, context);
    expect(result.images?.map(image => image.data)).toEqual(["a/0", "a/2", "a/1"]);
    expect(result.summary).toContain("0, 2, 1");
    await expect(tool.execute({ slides: ["s1", "s2"], clicks: [0] }, context)).rejects.toThrow("one slide");
  });
  it("answers with a picture per slide and what to judge, and names slides it cannot find", async () => {
    const identity = createQuireAiSlidesIdentity();
    renderQuireAiSlidesView(document.read(), identity);
    const tool = createQuireAiSlidesLookTool(document, identity);
    expect(tool.images).toBe(true);
    const result = await tool.execute({ slides: ["s2", "s9"] }, { signal: new AbortController().signal } as never);
    expect(result.images).toEqual([{ data: "picture-of-b", mimeType: "image/png" }]);
    expect(result.summary).toContain("Pictures of s2 follow");
    expect(result.summary).toContain("Not found: s9.");
    expect(result.summary).toContain("The point reads first");
  });
});
