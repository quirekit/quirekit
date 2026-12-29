import { strFromU8, strToU8, zlibSync } from "fflate";
import { whiteboardMaximumBytes, whiteboardRecord, type WhiteboardScene } from "@quirekit/whiteboard";

export const sceneMime = "application/vnd.excalidraw+json";

/** @param scene - Flat export, scoped to the selected objects or current page.
 * @returns Excalidraw byte-string envelope, safe to encode as Latin-1.
 */
export function packed(scene: WhiteboardScene): string {
  const input = strToU8(JSON.stringify(scene));
  if (input.length > whiteboardMaximumBytes) throw new Error("size");
  const bytes = zlibSync(input);
  return JSON.stringify({ version: "1", encoding: "bstring", compressed: true, encoded: strFromU8(bytes, true) });
}

/** @param data - A legacy v2 scene or a byte-string payload.
 * @returns Bounded JSON for the same import path as native files.
 */
export async function unpack(data: string): Promise<string> {
  const value: unknown = JSON.parse(data);
  if (!whiteboardRecord(value)) throw new Error("format");
  if (value.type === "excalidraw") return data;
  if (value.encoding !== "bstring" || typeof value.encoded !== "string") throw new Error("encoding");
  const bytes = strToU8(value.encoded, true);
  if (!value.compressed) return strFromU8(bytes);
  const reader = new Blob([new Uint8Array(bytes)]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    total += chunk.value.length;
    if (total > whiteboardMaximumBytes) {
      await reader.cancel();
      throw new Error("size");
    }
    chunks.push(new Uint8Array(chunk.value));
  }
  return new Blob(chunks).text();
}

/** @param svg - Serialized presentation. @param data - Compressed scene.
 * @returns SVG with optional editor metadata, preserving the image itself.
 */
export function editableSvg(svg: string, data: string): string {
  const metadata =
    "<metadata><!-- payload-type:" +
    sceneMime +
    " --><!-- payload-version:2 -->" +
    "<!-- payload-start -->" +
    btoa(data) +
    "<!-- payload-end --></metadata>";
  return svg.replace("</svg>", metadata + "</svg>");
}

/** @param svg - Untrusted SVG, never attached to a document.
 * @returns JSON source from an upstream or locally exported image.
 */
export async function svgSource(svg: string): Promise<string> {
  const marker = "<!-- payload-start -->";
  const start = svg.indexOf(marker),
    end = svg.indexOf("<!-- payload-end -->", start + marker.length);
  if (!svg.includes("payload-type:" + sceneMime) || start < 0 || end < 0) throw new Error("metadata");
  const data = atob(svg.slice(start + marker.length, end).trim());
  return unpack(svg.includes("payload-version:2") ? data : strFromU8(strToU8(data, true)));
}
