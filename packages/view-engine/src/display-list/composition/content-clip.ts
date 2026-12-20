import { paintQuireStoryGlyphCommands } from "@quirekit/layout/block-flow";
import { resolveQuirePointBounds, resolveQuireRectCorners, transformQuirePoint, type QuireDisplayCommand } from "@quirekit/renderer";
import type { QuireLayoutNode } from "../../layout";
import type { QuireDisplayListOptions } from "../types";
import type { QuireContentClip } from "./types";

/**
 * Creates the persistent inner-frame and page clips for a drawing occurrence.
 * @param root - Attached drawing-text root paired with an accepted object.
 * @param options - Host outline service and active editing session.
 * @returns Stable occurrence-specific clip descriptor.
 */
export function createDrawingTextContentClip(root: QuireLayoutNode, options?: QuireDisplayListOptions): QuireContentClip {
  const region = root.layoutOwner?.region;
  // In text edit the original layout is the single authority for ink, caret,
  // hit testing and selection. Other occurrences keep their display paint.
  const editing = root.paintGlyphs?.kind === "warp" && options?.activeAuxiliaryStorySourceId !== undefined
    && root.layoutOwner?.source.sourceId === options.activeAuxiliaryStorySourceId;
  const glyphs = editing ? undefined : root.paintGlyphs;
  const offset = glyphs?.kind === "warp" ? glyphs.frameOffsetY : undefined;
  const rect = offset ? { ...root.rect, y: root.rect.y + offset } : root.rect;
  const transform = root.paintTransform;
  return {
    id: ["drawing-text-content-clip", region?.rootId.value ?? root.id,
      region?.visualInstanceId ?? "single"].join(":"),
    rect,
    ...(root.paintOpacity === undefined ? {} : { opacity: root.paintOpacity }),
    ...(root.paintClipRect === undefined ? {} : { pageRect: root.paintClipRect }),
    ...(glyphs === undefined ? {} : { glyphs }),
    ...(glyphs?.kind === "warp" ? { outline: options?.surfaceConfig?.createWordArtOutline?.() } : {}),
    ...(transform === undefined ? {} : {
      transform,
      visualBounds: offset ? resolveQuirePointBounds(resolveQuireRectCorners(rect).map(point => transformQuirePoint(point, transform)))
        : root.paintBounds ?? rect
    })
  };
}

/**
 * Emits a direct-owner batch inside the same clips as the composite paint tree.
 * @param commands - Mutable directly owned command sink.
 * @param node - Exact layout node owning the batch.
 * @param contentClip - Optional story-level paint boundaries.
 * @param append - Callback producing the unclipped owned commands.
 */
export function appendContentCommandBatch(
  commands: QuireDisplayCommand[],
  node: QuireLayoutNode,
  contentClip: QuireContentClip | undefined,
  append: (commands: QuireDisplayCommand[]) => void
): void {
  if (contentClip === undefined) {
    append(commands);
    return;
  }
  const clippedCommands: QuireDisplayCommand[] = [];
  append(clippedCommands);
  if (clippedCommands.length === 0) return;
  const layer = clippedCommands[0]?.layer;
  const inner: QuireDisplayCommand = {
    id: `${contentClip.id}:${node.id}`,
    kind: "clip",
    rect: contentClip.rect,
    ...(contentClip.opacity === undefined ? {} : { opacity: contentClip.opacity }),
    ...(contentClip.transform === undefined ? {} : {
      transform: contentClip.transform,
      visualBounds: contentClip.visualBounds ?? contentClip.rect
    }),
    // Warps consume all owner batches after traversal to share line bounds.
    commands: contentClip.glyphs?.kind === "warp" ? clippedCommands
      : paintQuireStoryGlyphCommands(clippedCommands, contentClip.glyphs, contentClip.rect),
    ...(layer === undefined ? {} : { layer })
  };
  // The page is an untransformed outer boundary. Applying it inside the text
  // transform would rotate the paper and let adjacent occurrences paint here.
  commands.push(contentClip.pageRect === undefined ? inner : {
    id: `drawing-text-page-clip:${contentClip.id}:${node.id}`,
    kind: "clip",
    rect: contentClip.pageRect,
    commands: [inner],
    ...(layer === undefined ? {} : { layer })
  });
}
