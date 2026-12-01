import { describe, expect, it } from "vitest";
import { createQuireAiSlidesLookTool } from "./look";
import type { QuireAiSlidesDocument } from "./types";
import { createQuireAiSlidesIdentity, renderQuireAiSlidesView } from "./view/view";

/** A two-slide deck port that draws every slide as the same tiny picture. */
const document = {
  isOpen: () => true,
  read: () => ({ size: { width: 12_192_000, height: 6_858_000 }, slides: ["a", "b"].map(key => ({ key, layout: null, hidden: false, notes: "", shapes: [] })) }),
  picture: async (slide: string) => ({ data: `picture-of-${slide}`, mimeType: "image/png" })
} as unknown as QuireAiSlidesDocument & Required<Pick<QuireAiSlidesDocument, "picture">>;

describe("slide look", () => {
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
