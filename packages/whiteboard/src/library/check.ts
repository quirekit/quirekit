import { readWhiteboardScene, utf8Size, validateJson, whiteboardMaximumBytes, whiteboardRecord } from "../validation";
import type { WhiteboardPageInfo, WhiteboardScene } from "../types";
import type { BookHeader } from "./types";

export const maxPages = 2048;
export const bookLimit = 1024 * 1024 * 1024;
export const recordLimit = whiteboardMaximumBytes * 2 + 256;

/** @param ok - Required invariant. @param reason - Display-independent failure classification. */
export function requireBook(ok: unknown, reason = "invalid"): asserts ok {
  if (!ok) throw new Error("whiteboard-library-" + reason);
}

/** @param raw - One serialized record. @param limit - Inclusive UTF-8 quota. @returns Encoded length. */
export function measured(raw: string, limit = whiteboardMaximumBytes): number {
  requireBook(raw.length <= limit, "too-large");
  const length = utf8Size(raw);
  requireBook(length <= limit, "too-large");
  return length;
}

/** @param value - Transfer or local book title. */
export function checkTitle(value: unknown): asserts value is string {
  requireBook(typeof value === "string" && value.trim() && value.length <= 240);
}

/** @param raw - Portable header, without paths, account identifiers or private content. @returns Selected header fields. */
export function header(raw: unknown): BookHeader {
  requireBook(whiteboardRecord(raw));
  checkTitle(raw.title);
  requireBook(typeof raw.count === "number" && Number.isSafeInteger(raw.count) && raw.count > 0 && raw.count <= maxPages);
  const collection = raw.collection;
  if (collection !== undefined) {
    validateJson(collection);
    requireBook(
      whiteboardRecord(collection) && collection.version === 1 && !("first" in collection) && !("rest" in collection)
    );
  }
  return {
    title: raw.title,
    count: raw.count,
    ...(collection === undefined ? {} : { collection: collection as NonNullable<BookHeader["collection"]> })
  };
}

/** @param value - Legacy page metadata. @param seen - Previous page IDs, independent of object IDs. */
export function checkInfo(value: unknown, seen: Set<string>): asserts value is WhiteboardPageInfo {
  validateJson(value);
  requireBook(
    whiteboardRecord(value) &&
      !("scene" in value) &&
      typeof value.id === "string" &&
      value.id.trim() &&
      value.id.length <= 160 &&
      !seen.has(value.id) &&
      typeof value.title === "string" &&
      value.title.length <= 80
  );
  seen.add(value.id);
}

/** @param value - One flat scene. @returns The validated source without changing image or element IDs. */
export function flatScene(value: unknown): WhiteboardScene {
  const scene = readWhiteboardScene(value);
  requireBook(!scene.quirekitPages);
  measured(JSON.stringify(scene));
  return scene;
}
