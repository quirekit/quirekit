import type { QuireDocumentObjectChange } from "@quirekit/ai-runtime";
import type { AiChatImage, AiChatLocale } from "../../types";

const sides = ["before", "after"] as const;

/**
 * @param objects - Changed objects in document order.
 * @param resolve - Host image resolver lending one URL per successful call.
 * @param notify - Receive each resolved image while this review is still mounted.
 * @returns Release every current and late lease, including repeated sources.
 */
export function bindChatReviewImages(objects: readonly QuireDocumentObjectChange[],
  resolve: (source: unknown) => Promise<AiChatImage | null>, notify: (images: ReadonlyMap<string, AiChatImage>) => void) {
  let active = true;
  const images = new Map<string, AiChatImage>();
  /** @param id - Side identity for this list. @param source - Host-owned image reference. */
  async function load(id: string, source: unknown): Promise<void> {
    let image: AiChatImage | null;
    try { image = await resolve(source); } catch { return; }
    if (!image) return;
    if (!active) {
      image.release();
      return;
    }
    images.set(id, image);
    notify(new Map(images));
  }
  objects.forEach((object, index) => {
    for (const side of sides) if (object[side]) void load(index + ":" + side, object[side].source);
  });
  return () => {
    active = false;
    for (const image of images.values()) image.release();
    images.clear();
  };
}

/**
 * @param objects - Current set of changes.
 * @param images - Images resolved for this list only.
 * @param locale - Workspace language.
 * @returns Captions and gallery positions in reading order regardless of completion order.
 */
export function chatReviewImages(objects: readonly QuireDocumentObjectChange[], images: ReadonlyMap<string, AiChatImage>, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  const items: { id: string; src: string; alt: string; title: string; background: string }[] = [];
  const rows = objects.map((object, index) => ({
    kind: object.kind, label: objects.length > 1 ? object.label : "",
    sides: sides.flatMap(side => {
      if (!object[side]) return [];
      const id = index + ":" + side;
      const image = images.get(id);
      const caption = object.kind === "inserted" ? zh ? "新增" : "Added" : object.kind === "removed" ? zh ? "删除" : "Removed"
        : side === "before" ? zh ? "修改前" : "Before" : zh ? "修改后" : "After";
      const title = object.label + " · " + caption;
      const position = image ? items.push({ id, src: image.url, alt:title, title, background:"#fff" }) - 1 : -1;
      return [{ side, caption, title, arrow: side === "after" && !!object.before, position, src:image?.url, view:(zh ? "查看" : "View ") + title }];
    })
  }));
  return { items, rows };
}
