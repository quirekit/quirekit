import { QuireDocumentSdkError } from "../document-sdk/error";
import { Type } from "typebox";
import type { QuireDocumentTool, QuireDocumentToolImage } from "../document-tools";
import type { QuireAiSlidesDocument } from "./types";
import type { QuireAiSlidesIdentity } from "./view/view";

/** Bound every tool result to four images, including overviews and animation frames. */
const lookLimit = 4;

const clicks = Type.Optional(Type.Array(Type.Integer({ minimum: 0 }), {
  minItems: 1, maxItems: lookLimit, uniqueItems: true,
  description: "One slide only. Settled click counts in order, e.g. [0,1,2] for opening and first two reveals. Omit for static slides."
}));

/** @param batch - Whether the host draws grids. @returns Only modes the host implements. */
function lookParameters(batch: boolean) {
  return Type.Object({
    clicks,
    overview: Type.Optional(batch ? Type.Boolean({ description: "Group up to 16 slides into 2×2 grids for style and rhythm. Omit for detail or clicks." }) : Type.Literal(false)),
    slides: Type.Array(Type.String({ pattern: "^s[0-9]+$" }), { minItems: 1, maxItems: batch ? 16 : lookLimit, uniqueItems: true, description: "Ordered ids. Up to four individual pages." })
  }, { additionalProperties: false });
}

/**
 * Creates `slide_look`: pictures of slides as the show draws them, with what to judge. It complements the deck view,
 * whose measured layout problems and design notes stay the authority on defects; the pictures show the whole look.
 * @param document - Slide document port that draws pictures.
 * @param identity - Id table.
 * @returns Read-only tool that answers with pictures.
 */
export function createQuireAiSlidesLookTool(document: QuireAiSlidesDocument & Required<Pick<QuireAiSlidesDocument, "picture">>, identity: QuireAiSlidesIdentity): QuireDocumentTool<ReturnType<typeof lookParameters>, { readonly slides: readonly string[] }> {
  return Object.freeze({
    name: "slide_look",
    label: "Look at Slides",
    description: "Inspect the open deck visually. Use document_read for exact values, object ids and animation order.",
    parameters: lookParameters(!!document.pictureBatch),
    effect: "read" as const,
    images: true,
    async execute(input, context) {
      context.signal.throwIfAborted();
      if (!document.isOpen()) throw new Error("The document is closed.");
      if (input.overview && input.clicks) throw new QuireDocumentSdkError("invalid-input", "Omit overview for animation clicks.");
      if (input.overview && !document.pictureBatch) throw new QuireDocumentSdkError("invalid-input", "This host supports individual slides only.");
      if (!input.overview && input.slides.length > lookLimit) throw new QuireDocumentSdkError("invalid-input", "Use overview:true or request up to four slides.");
      if (input.clicks && input.slides.length !== 1) throw new QuireDocumentSdkError("invalid-input", "Use clicks with exactly one slide.");
      // A visual read only needs page identity. Old hosts may require settling their full snapshot.
      if (!document.slideKeys) await document.settle?.();
      context.signal.throwIfAborted();
      const keys = document.slideKeys?.() ?? document.read().slides.map(slide => slide.key);
      const positions = new Map(keys.map((key, index) => [key, index + 1]));
      const found = input.slides.flatMap(id => {
        const resolved = identity.resolve(id);
        return resolved?.shape === null && positions.has(resolved.slide) ? [{ id, key: resolved.slide, page: positions.get(resolved.slide)! }] : [];
      });
      const missing = input.slides.filter(id => !found.some(item => item.id === id));
      const images: QuireDocumentToolImage[] = [];
      try {
        if (document.pictureBatch && found.length) {
          images.push(...await document.pictureBatch(found.map(item => item.key), !!input.overview, input.clicks, context.signal));
        } else {
          for (const item of found) for (const click of input.clicks ?? [undefined]) {
            context.signal.throwIfAborted();
            images.push(await document.picture(item.key, click));
          }
        }
      } catch (error) {
        if (!input.clicks || !(error instanceof RangeError)) throw error;
        throw new QuireDocumentSdkError("invalid-input", "Choose clicks within this slide's main sequence. Start with zero for its opening.");
      }
      context.signal.throwIfAborted();
      const expected = !found.length ? 0 : input.overview ? Math.ceil(found.length / 4) : input.clicks?.length ?? found.length;
      if (images.length !== expected) throw new Error("Incomplete slide pictures. Retry the requested pages.");
      const note = missing.length ? [`Not found: ${missing.join(", ")}.`] : [];
      if (input.overview && found.length) {
        // A pending illustration can settle while the user is reordering pages.
        const current = document.slideKeys?.() ?? document.read().slides.map(slide => slide.key);
        if (found.some(item => current[item.page - 1] !== item.key)) throw new Error("Slide order changed. Refresh the index and retry.");
        const lines = ["Overview, left to right then top to bottom. Inspect dense pages individually for detail."];
        for (let offset = 0; offset < found.length; offset += 4) {
          const labels = found.slice(offset, offset + 4).map(item => `${item.id} (p${item.page})`);
          lines.push(`Image ${offset / 4 + 1}: ${labels.join(", ")}`);
        }
        return { value: { slides: found.map(item => item.id) }, summary: [...lines, ...note].join("\n"), images };
      }
      const lines = [
        found.length === 0 ? "No pictures: none of these slides exist; read the deck again." : `Pictures of ${found.map(item => item.id).join(", ")} follow, in this order.`,
        ...(input.clicks && images.length ? [`Click counts: ${input.clicks.join(", ")}. Check that each reveal includes its label, contents and background, with no later headings visible early.`] : []),
        ...note,
        ...(found.length === 0 ? [] : [
          "Judge each picture as the audience would see it:",
          "- The point reads first: the title and the one thing that proves it draw the eye, nothing competes with them.",
          "- Nothing overlaps, is cut off or runs off the slide; every line and shape belongs to something.",
          "- Space is balanced: no crowded corner beside an empty half; related things sit together, unrelated things apart.",
          "- Edges and sizes follow one grid; repeated items look alike.",
          "- It looks like the rest of the deck: same colours, type and spacing.",
          "Only edit when requested. Recheck affected pages."
        ])
      ];
      return { value: { slides: found.map(item => item.id) }, summary: lines.join("\n"), images };
    }
  } satisfies QuireDocumentTool<ReturnType<typeof lookParameters>, { readonly slides: readonly string[] }>);
}
