import type { WhiteboardScene as Scene } from "@quirekit/whiteboard";
import { WhiteboardError, whiteboardMaximumBytes, whiteboardRecord } from "@quirekit/whiteboard";
import { vectorImage } from "../vector";

/** @param owner - Importing browser document. @param data - Local SVG data URL.
 * @returns Inert raster bytes with no retained SVG document or network dependency.
 */
async function bitmap(owner: Document, data: string): Promise<string> {
  const split = data.indexOf(",");
  const body = data.slice(split + 1);
  const content = /;base64$/i.test(data.slice(0, split))
    ? Uint8Array.from(atob(body), (character) => character.charCodeAt(0))
    : decodeURIComponent(body);
  const image = await vectorImage(owner, new File([content], "drawing.svg", { type: "image/svg+xml" }));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(image);
  });
}

/** @param owner - Importing browser document. @param source - Untrusted v2 file or clipboard scene.
 * @returns Detached input for the common validator. Keep the stored format raster-only.
 */
export async function exchangeInput(owner: Document, source: string): Promise<unknown> {
  const limit = new WhiteboardError("tooLarge", "白板超过 16 MB");
  if (new Blob([source]).size > whiteboardMaximumBytes) throw limit;
  const root: unknown = JSON.parse(source);
  if (!whiteboardRecord(root)) return root;
  const rest = whiteboardRecord(root.quirekitPages) ? root.quirekitPages.rest : undefined;
  const pages = [root, ...(Array.isArray(rest) ? rest.map((p) => p?.scene) : [])];
  let bytes = 0;
  // Decode one at a time. The decompressed raster budget applies to the entire book.
  for (const page of pages) {
    if (!whiteboardRecord(page) || !whiteboardRecord(page.files)) continue;
    for (const file of Object.values(page.files)) {
      if (!whiteboardRecord(file) || typeof file.dataURL !== "string") continue;
      if (/^data:image\/svg\+xml(?:;charset=utf-8|;utf8)?(?:;base64)?,/i.test(file.dataURL)) {
        try {
          file.dataURL = await bitmap(owner, file.dataURL);
          file.mimeType = "image/png";
        } catch {
          throw new WhiteboardError("imageFormat", "无法读取内嵌矢量图");
        }
      }
      bytes += String(file.dataURL).length;
      if (bytes > whiteboardMaximumBytes) throw limit;
    }
  }
  if (new Blob([JSON.stringify(root)]).size > whiteboardMaximumBytes) throw limit;
  return root;
}

/** @param scene - Current native board. @returns External single-page representation, restoring imported note identities. */
export function outgoing(scene: Scene): Scene {
  if (scene.quirekitPages) return scene;
  return {
    ...scene,
    elements: scene.elements.map((item) => {
      const info = item.customData;
      if (item.type !== "rectangle" || !whiteboardRecord(info) || info.quirekitKind !== "note" || info.upstreamSticky !== true)
        return item;
      const extra = { ...info };
      delete extra.upstreamSticky;
      delete extra.quirekitKind;
      return { ...item, type: "stickynote", customData: extra };
    })
  };
}
