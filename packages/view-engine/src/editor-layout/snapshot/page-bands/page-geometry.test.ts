import { describe, expect, it } from "vitest";
import type { Node as ProseMirrorNode } from "@quirekit/pm";
import { quireNeutralDocumentProfile } from "../../../document-profile/defaults";
import type { QuirePageModelProfile, QuirePageSection } from "../../../document-profile/types";
import { resolveQuirePageBandPageGeometry } from "./page-geometry";
import { quirePageBandPaddingId } from "./source";
import type { QuirePageBandStorySourceLayout } from "./types";

const section: QuirePageSection = { index: 0, position: 0, nodeType: "section", stableId: null, token: null };
const page = { x: 0, y: 0, width: 600, height: 800 };
const body = { x: 50, y: 50, width: 500, height: 700 };

/**
 * Creates a measured band source of one height.
 * @param storyId - Source id.
 * @param kind - Page band.
 * @param height - Measured height.
 * @returns Minimal measured source.
 */
const source = (storyId: string, kind: "header" | "footer", height: number) =>
  ({ storyId, kind, layout: { rect: { x: 0, y: 0, width: 500, height } } }) as unknown as QuirePageBandStorySourceLayout;

/**
 * Resolves the first page body for a band story choice and sources.
 * @param story - Story shown in the header, or null.
 * @param sources - Measured sources.
 * @returns First-page body rectangle.
 */
function firstBody(story: string | null, sources: readonly QuirePageBandStorySourceLayout[]) {
  const pageModel: QuirePageModelProfile = { ...quireNeutralDocumentProfile.pageModel, leadingSection: () => section,
    sectionPageGeometry: () => ({ pageRect: page, bodyRect: body }), bandStory: ({ band }) => band === "header" ? story : null,
    bandDistance: () => 30, bandClampsBody: () => true };
  return resolveQuirePageBandPageGeometry({ documentNode: {} as ProseMirrorNode, pageGeometry: { pageRect: page, bodyRect: body },
    sources, pageModel }).bodyRectVariants!.first!;
}

describe("page band padding", () => {
  it("reserves the profile's padding alone when the page shows no story", () => {
    expect(firstBody(null, [source(quirePageBandPaddingId("header", false), "header", 31)]).y).toBe(61);
    expect(firstBody(null, [source(quirePageBandPaddingId("footer", false), "footer", 40)])).toMatchObject({ y: 50, height: 680 });
  });

  it("extends a shown story by its padding", () => {
    const sources = [source("h", "header", 15), source(quirePageBandPaddingId("header", true), "header", 18)];
    expect(firstBody("h", sources).y).toBe(63);
    expect(firstBody("h", [source("h", "header", 15)]).y).toBe(50);
  });
});
