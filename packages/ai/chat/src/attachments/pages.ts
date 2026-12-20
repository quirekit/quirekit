import type { AiChatPageRenderer } from "./types";

/**
 * Rasterize only requested pages. Each cell uses the full original page with its aspect ratio intact.
 * @param draw - Draw one one-based page with a bounded longest edge.
 * @returns A cancellable page reader for mixed portrait and landscape sources.
 */
export function createAiChatPageRenderer(draw: (page: number, edge: number, signal: AbortSignal) => Promise<HTMLCanvasElement | ImageBitmap>): AiChatPageRenderer {
  return async (pages, overview, signal) => {
    const images = [];
    const columns = overview ? 2 : 1;
    const edge = 1280 / columns;
    for (let i = 0; i < pages.length; i += columns ** 2) {
      const output = document.createElement("canvas");
      output.width = output.height = 1280;
      const context = output.getContext("2d");
      if (!context) throw new Error("Canvas unavailable.");
      context.fillStyle = "#d0d3d8";
      context.fillRect(0, 0, output.width, output.height);
      const group = pages.slice(i, i + columns ** 2);
      for (const [index, number] of group.entries()) {
        signal.throwIfAborted();
        const page = await draw(number, edge, signal);
        try {
          signal.throwIfAborted();
          const scale = (edge - (overview ? 6 : 0)) / Math.max(page.width, page.height);
          const width = Math.max(1, Math.round(page.width * scale));
          const height = Math.max(1, Math.round(page.height * scale));
          if (!overview) { output.width = width; output.height = height; }
          const x = overview ? index % 2 * edge + (edge - width) / 2 : 0;
          const y = overview ? Math.floor(index / 2) * edge + (edge - height) / 2 : 0;
          context.fillStyle = "white";
          context.fillRect(x, y, width, height);
          context.drawImage(page, x, y, width, height);
        } finally { if ("close" in page) page.close(); }
      }
      const data = output.toDataURL("image/png").split(",")[1];
      if (!data) throw new Error("Unable to encode page.");
      images.push({ data, mimeType: "image/png" });
    }
    return images;
  };
}
