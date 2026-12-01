import { Type } from "typebox";
import type { QuireDocumentTool, QuireDocumentToolImage } from "../document-tools";
import type { QuireAiSlidesDocument } from "./types";
import type { QuireAiSlidesIdentity } from "./view/view";

/** Slides one look shows; each picture costs the model as much as a long read. */
const lookLimit = 4;

const lookParameters = Type.Object({
  slides: Type.Array(Type.String({ pattern: "^s[0-9]+$" }), { minItems: 1, maxItems: lookLimit, description: "Slides to look at, such as [\"s3\"]." })
}, { additionalProperties: false });

/**
 * Creates `slide_look`: pictures of slides as the show draws them, with what to judge. It complements the deck view,
 * whose measured layout problems and design notes stay the authority on defects; the pictures show the whole look.
 * @param document - Slide document port that draws pictures.
 * @param identity - Id table.
 * @returns Read-only tool that answers with pictures.
 */
export function createQuireAiSlidesLookTool(document: QuireAiSlidesDocument & Required<Pick<QuireAiSlidesDocument, "picture">>, identity: QuireAiSlidesIdentity): QuireDocumentTool<typeof lookParameters, { readonly slides: readonly string[] }> {
  return Object.freeze({
    name: "slide_look",
    label: "Look at Slides",
    description: `Shows pictures of up to ${lookLimit} slides as the show draws them, to judge their whole look. Look at the slides you changed before finishing. The deck view's layout problems and design notes still name the defects; the pictures show what measuring cannot, such as where the eye goes first.`,
    parameters: lookParameters,
    effect: "read" as const,
    images: true,
    async execute(input, context) {
      context.signal.throwIfAborted();
      if (!document.isOpen()) throw new Error("The document is closed.");
      await document.settle?.();
      const slides = document.read().slides;
      const found = input.slides.flatMap(id => {
        const resolved = identity.resolve(id);
        return resolved !== undefined && resolved.shape === null && slides.some(slide => slide.key === resolved.slide) ? [{ id, key: resolved.slide }] : [];
      });
      const missing = input.slides.filter(id => !found.some(item => item.id === id));
      const images: QuireDocumentToolImage[] = [];
      for (const item of found) {
        context.signal.throwIfAborted();
        images.push(await document.picture(item.key));
      }
      const lines = [
        found.length === 0 ? "No pictures: none of these slides exist; read the deck again." : `Pictures of ${found.map(item => item.id).join(", ")} follow, in this order.`,
        ...(missing.length === 0 ? [] : [`Not found: ${missing.join(", ")}.`]),
        ...(found.length === 0 ? [] : [
          "Judge each picture as the audience would see it:",
          "- The point reads first: the title and the one thing that proves it draw the eye, nothing competes with them.",
          "- Nothing overlaps, is cut off or runs off the slide; every line and shape belongs to something.",
          "- Space is balanced: no crowded corner beside an empty half; related things sit together, unrelated things apart.",
          "- Edges and sizes follow one grid; repeated items look alike.",
          "- It looks like the rest of the deck: same colours, type and spacing.",
          "Fix what is off with document_edit, then look again only at slides you changed. Do not describe the pictures to the user."
        ])
      ];
      return { value: { slides: found.map(item => item.id) }, summary: lines.join("\n"), images };
    }
  } satisfies QuireDocumentTool<typeof lookParameters, { readonly slides: readonly string[] }>);
}
