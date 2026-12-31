import { whiteboardRecord } from "@quirekit/whiteboard";
import type { Item, Scene } from "../model/types";
import type { WhiteboardFileReference } from "./types";

/** @param value - Host-issued key. @returns Whether this is a bounded identifier, never a URL. */
function key(value: unknown): value is string {
  return (
    typeof value === "string" && !/^(?:blob|data|http|https|file|javascript):/i.test(value) && /^[\p{L}\p{N}_.:@+-]{1,192}$/u.test(value)
  );
}

/** @param value - Untrusted picker or document data. @returns A fresh allowlisted locator without transient fields. */
export function readReference(value: unknown): WhiteboardFileReference | undefined {
  if (!whiteboardRecord(value)) return;
  const { namespace, fileId, range, version } = value;
  if (!key(namespace) || !key(fileId) || (version !== undefined && !key(version))) return;
  if (range !== undefined && (typeof range !== "string" || !range.trim() || range.length > 256 || /[?&=]|:\/\/|\p{Cc}/u.test(range)))
    return;
  return Object.freeze({ namespace, fileId, ...(range ? { range } : {}), ...(version ? { version } : {}) });
}

/** @param item - Scene object. @returns Whether this reserved rectangle is a file card, even if its locator is unreadable. */
export function fileCard(item: Item): boolean {
  return item.type === "rectangle" && whiteboardRecord(item.customData) && item.customData.quirekitKind === "file";
}

/** @param item - Scene object. @returns A detached file reference safe to pass to a matching host. */
export function referenceFor(item: Item): WhiteboardFileReference | undefined {
  if (fileCard(item) && whiteboardRecord(item.customData)) return readReference(item.customData.reference);
}

/**
 * @param scene - Already validated source, including any additional pages.
 * @returns Portable file cards without cached titles, credentials or host-specific picker fields.
 */
export function portableReferences(scene: Scene): Scene {
  const pages = scene.quirekitPages;
  const elements = scene.elements.some(item => fileCard(item) || item.type === "stickynote")
    ? scene.elements.map(item => {
        if (item.type === "stickynote") {
          const extra = whiteboardRecord(item.customData) ? item.customData : {};
          return { ...item, type: "rectangle", customData: { ...extra, quirekitKind: "note", upstreamSticky: true } };
        }
        if (!fileCard(item)) return item;
        const ref = referenceFor(item);
        return { ...item, customData: { quirekitKind: "file", ...(ref ? { reference: { ...ref } } : {}) } };
      })
    : scene.elements;
  if (!pages) return elements === scene.elements ? scene : { ...scene, elements };
  const rest = pages.rest.map(page => ({ ...page, scene: portableReferences(page.scene as Scene) }));
  return { ...scene, elements, quirekitPages: { ...pages, rest } };
}

const keys = new WeakMap<Item, { reference: WhiteboardFileReference; key: string } | null>();
/** @param item - Immutable scene object. @returns Its locator with one comparable identity, validated once per object. */
export function locate(item: Item): { reference: WhiteboardFileReference; key: string } | undefined {
  let found = keys.get(item);
  if (found === undefined) {
    const reference = referenceFor(item);
    found = reference
      ? { reference, key: JSON.stringify([reference.namespace, reference.fileId, reference.range, reference.version]) }
      : null;
    keys.set(item, found);
  }
  return found ?? undefined;
}
