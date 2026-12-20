import { prepareQuireStoryGlyphNodes, projectQuireDrawingTextGeometry, resolveQuireStoryGlyphPaint } from "@quirekit/layout/block-flow";
import { collectAcceptedObjectRegions, readAnchoredObjectId } from "./regions";
import type { QuireLayoutRegion } from "@quirekit/layout/identity";
import { intersectQuireRects } from "@quirekit/renderer";
import { translateQuireLayoutBox } from "../../../layout/engine/pagination/projection/translate";
import { projectQuireLayoutBoxViewProductsToPage } from "../../../layout/engine/pagination/projection/split-box/visual-instance";
import type {
  QuireLayoutContainer,
  QuireLayoutDocument
} from "../../../layout/engine/types";
import { identifyQuireStoryLayoutOccurrence } from "../page-bands/identity";
import { appendQuireStoryDrawingProducts, compileQuireStoryDrawingProducts } from "../page-bands/drawings";
import type { QuireStoryDrawingProducts } from "../page-bands/types";
import type { AttachQuireWordDrawingTextInstancesOptions, QuireWordDrawingTextStorySourceLayout } from "./types";

/**
 * Attaches one translated text-story occurrence inside each accepted object.
 *
 * @param options - Accepted object products and canonical story layouts.
 * @returns Layout document with drawing-text occurrences appended after flows.
 */
export function attachQuireWordDrawingTextInstances(
  options: AttachQuireWordDrawingTextInstancesOptions
): QuireLayoutDocument {
  if (options.sources.length === 0) return options.layoutDocument;

  const sourceByObjectId = new Map(
    options.sources.map((source) => [source.objectId, source])
  );
  const instances: QuireLayoutContainer[] = [];
  const drawingProducts: QuireStoryDrawingProducts[] = [];
  const pagesByIndex = new Map(options.layoutDocument.pages.map(page => [page.pageIndex, page]));

  for (const region of collectAcceptedObjectRegions(options.layoutDocument)) {
    const objectId = readAnchoredObjectId(region);
    const source = objectId === null ? undefined : sourceByObjectId.get(objectId);
    if (source === undefined || region.rect === undefined) {
      continue;
    }

    const pageIndex = resolveRegionPageIndex(region, options.layoutDocument);
    const occurrence = pageIndex === null ? undefined : options.instances?.get(pageIndex)?.get(source.objectId);
    const { instance, drawings } = createDrawingTextInstance(
      occurrence ?? source,
      region,
      pageIndex,
      pagesByIndex
    );
    instances.push(instance);
    if (drawings !== undefined) drawingProducts.push(drawings);
  }

  return instances.length === 0
    ? options.layoutDocument
    : appendQuireStoryDrawingProducts({
        ...options.layoutDocument,
        children: [...options.layoutDocument.children, ...instances]
      }, drawingProducts);
}

/**
 * Creates one translated, clipped, and occurrence-specific story layout.
 *
 * @param source - Canonical story-local source layout.
 * @param region - Accepted object region in document coordinates.
 * @param pageIndex - Physical page owning the accepted frame.
 * @param pagesByIndex - Physical-page index shared by all visible occurrences.
 * @returns Concrete drawing-text layout occurrence and drawings accepted inside it.
 */
function createDrawingTextInstance(
  source: QuireWordDrawingTextStorySourceLayout,
  region: QuireLayoutRegion,
  pageIndex: number | null,
  pagesByIndex: ReadonlyMap<number, QuireLayoutDocument["pages"][number]>
) {
  const frame = region.rect!;
  const { translation, paintTransform, paintBounds } = projectQuireDrawingTextGeometry(frame, source.layout, source);
  const moved = translateQuireLayoutBox(source.layout, translation) as QuireLayoutContainer;
  const paint = resolveQuireStoryGlyphPaint(source);
  // The anchor moves straight lines within the frame. Envelopes already fill
  // that frame, and fit transforms already account for the anchor.
  const glyphs = paint?.kind === "warp" && !source.fitFrame
    ? { ...paint, frameOffsetY: frame.y + source.insets.top - moved.rect.y } : paint;
  const translated = glyphs === undefined ? moved : { ...moved, children: prepareQuireStoryGlyphNodes(moved.children, glyphs) };
  const paintClipRect = pageIndex === null ? undefined : pagesByIndex.get(pageIndex)?.pageRect;
  const occurrenceId = region.ref.visualInstanceId === undefined
    ? `object:${source.objectId}:drawing-text:${source.storyId}`
    : `${region.ref.visualInstanceId}:drawing-text:${source.storyId}`;
  const viewProducts = pageIndex === null
    ? {} : projectQuireLayoutBoxViewProductsToPage(source.layout, pageIndex, translated.rect, occurrenceId);
  const instance = identifyQuireStoryLayoutOccurrence({
    ...translated,
    ...viewProducts,
    ...(paintClipRect === undefined ? {} : { paintClipRect }),
    ...(source.opacity === undefined || source.opacity === 1 ? {} : { paintOpacity: source.opacity }),
    ...(paintTransform === undefined ? {} : { paintTransform, paintBounds }),
    ...(glyphs === undefined ? {} : { paintGlyphs: glyphs })
  }, occurrenceId, pageIndex ?? 0);
  // The outer object accepted the frame. Nested placements reuse that origin
  // and the inner-frame clip so painting and hits cannot spill into the body.
  const clip = paintClipRect === undefined ? translated.rect : intersectQuireRects(translated.rect, paintClipRect);
  const drawings = clip === null || paintTransform !== undefined || source.anchors.length === 0
    ? undefined : compileQuireStoryDrawingProducts(source, {
        ...translation, pageIndex, visualInstanceId: occurrenceId, sourceRange: source.layout.range,
        columnRect: translated.rect, marginRect: translated.rect, pageRect: paintClipRect ?? translated.rect
      }, instance.layoutOwner, "complete", clip);
  return { instance, drawings };
}

/**
 * Resolves the physical page that owns an accepted object occurrence.
 *
 * @param region - Accepted object region.
 * @param document - Paginated document metadata.
 * @returns Zero-based page index, or null for continuous flow.
 */
function resolveRegionPageIndex(
  region: QuireLayoutRegion,
  document: QuireLayoutDocument
): number | null {
  const visualInstanceId = region.ref.visualInstanceId;
  const match = visualInstanceId?.match(/^page:(\d+):/u);
  if (match?.[1] !== undefined) {
    return Number.parseInt(match[1], 10);
  }
  if (region.rect === undefined) {
    return null;
  }
  return document.pages.find((page) =>
    region.rect!.y >= page.pageRect.y
    && region.rect!.y < page.pageRect.y + page.pageRect.height
  )?.pageIndex ?? null;
}
