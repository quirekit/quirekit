import { createDrawingWarpRasterSource, type DrawingWarpInkSource } from "@quirekit/layout/block-flow";

/**
 * Resolve system fonts in the same document as the mounted editor. Only a
 * warped story needs a scratch surface, independent of its Canvas/SVG backend.
 * @param owner - Editor's document, including iframe font registrations.
 * @returns Coverage fallback scoped to the current story.
 */
export function createClassicWordArtOutline(owner: Document): DrawingWarpInkSource {
  let canvas: HTMLCanvasElement | undefined;
  return createDrawingWarpRasterSource((text, font, width, height, x, y) => {
    canvas ??= owner.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return undefined;
    context.font = font;
    context.fillText(text, x, y);
    return context.getImageData(0, 0, width, height).data;
  });
}
