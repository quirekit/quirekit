import { installExtensions, type TaskContext } from "@quirekit/whiteboard-core";
import type { SearchReference, SearchPage, WhiteboardScene } from "@quirekit/whiteboard";
import { drawingExtensions } from "../../board/extensions/preset";
import { boxOf, area } from "../../board/model/geometry";
import { validated } from "../../board/model/scene";
import { scopedScene } from "../../board/model/subset";
import { renderer } from "../../board/render/snapshot";
import type { Scene, Item } from "../../board/model/types";

/** @param original - Saved drawing. @param refs - Ordered local citations. @returns Only current ink, never pictures or sibling text. */
function subset(original: Scene, refs: readonly SearchReference[]): Item[] {
  const live = new Map(original.elements.filter((o) => !o.isDeleted && o.type === "freedraw").map((o) => [o.id, o]));
  return refs.flatMap((r) => {
    const item = live.get(r.id);
    return item && Number(item.version ?? 0) === r.version && Number(item.versionNonce ?? 0) === r.nonce ? [item] : [];
  });
}

/** @param owner - Host for canvas resources. @param scene - Confirmed revision.
 * @param signal - Cancel ongoing preparations as soon as consent or file identity changes.
 * @returns An isolated snapshot renderer and an explicit disposal hook. */
export function searchRenderer(owner: Document, scene: WhiteboardScene, signal: AbortSignal) {
  const original = validated(scene),
    registry = installExtensions(drawingExtensions);
  /** @param items - Nonempty stroke set. @param scale - Bound for this image. @returns PNG with isolated ink only. */
  async function draw(items: Item[], scale: number): Promise<string> {
    signal.throwIfAborted();
    if (!items.length || !(scale > 0)) throw Error("empty-ink-preview");
    const image = await renderer(owner, registry.addInkRenderers, scale)(scopedScene(original, items));
    signal.throwIfAborted();
    return image.preview.dataUrl;
  }
  return {
    /** @param documentId - Internal identity. @param pageId - Stable page. @param refs - Exact pending items.
     * @param verify - Recheck permission on every image request. @returns Ink-only transcript input. */
    context(documentId: string, pageId: string, refs: readonly SearchReference[], verify: () => Promise<void>): TaskContext {
      const items = subset(original, refs);
      if (!items.length || items.length !== refs.length) throw Error("stale-ink");
      /** @param selection - Authorized region. @param scale - Bound. @returns An image ready for a single request. */
      async function image(selection: Item[], scale: number) {
        const png = await draw(selection, scale);
        await verify();
        signal.throwIfAborted();
        return png;
      }
      return {
        source: { documentId, pageId, scope: "selection", items: refs },
        signal,
        pageId,
        scene: scopedScene(original, items),
        objectBounds: () => items.map(boxOf),
        preview: () => image(items, Infinity),
        previewRegion: (numbers, scale) =>
          image(
            numbers.map((n, i) => {
              if (!Number.isSafeInteger(n) || n <= (numbers[i - 1] ?? 0) || !items[n - 1]) throw Error("invalid-search-region");
              return items[n - 1]!;
            }),
            scale
          )
      };
    },
    /** @param page - Local rows with exact citations. @returns An offline thumbnail for each handwritten passage. */
    async previews(page: SearchPage): Promise<SearchPage> {
      const rows = [];
      for (const row of page.rows) {
        if (row.preview || row.origin === "text") {
          rows.push(row);
          continue;
        }
        const ink = subset(original, row.items);
        if (!ink.length) {
          rows.push(row);
          continue;
        }
        const box = area(ink);
        const preview = await draw(ink, Math.min(2, 320 / (box.width + 48), 120 / (box.height + 48)));
        rows.push({ ...row, preview });
      }
      return { ...page, rows };
    },
    close: () => registry.destroy()
  };
}
