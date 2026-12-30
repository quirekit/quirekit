import { WhiteboardError } from "@quirekit/whiteboard";
import { readWhiteboardScene, whiteboardMaximumBytes, whiteboardRecord, type WhiteboardDocument } from "@quirekit/whiteboard";
import { readBookmark } from "../board/pages/bookmark";
import type { WhiteboardBookmark } from "../board/pages/types";
import type { DraftIdentity, WhiteboardDraftOptions, WhiteboardDraftRecord } from "./types";

/** @param document - Canonical source at opening. @param options - Explicit host identity. @returns Scoped slot and semantic baseline. */
export async function draftIdentity(document: WhiteboardDocument, options: WhiteboardDraftOptions): Promise<DraftIdentity> {
  if (!options.namespace.trim() || !options.documentId.trim()) throw new WhiteboardError("draftIdentity", "本机草稿需要稳定的文档标识");
  const key = JSON.stringify([options.namespace, options.documentId, options.insertion ? ["insert"] : ["board", document.id]]);
  // A pending insertion has a new random ID after reload. Its slot is explicit;
  // existing boards additionally guard identity, revision, title and native source.
  const source = JSON.stringify(options.insertion ? { title: document.title, scene: document.scene }
    : { id: document.id, revision: document.revision, title: document.title, scene: document.scene });
  // 局域网 HTTP 页面可能没有 SubtleCrypto。沿用相同的 SHA-256，草稿仍按原文档和版本隔离。
  const bytes = new TextEncoder().encode(source);
  const subtle = globalThis.crypto?.subtle;
  const hash = subtle
    ? new Uint8Array(await subtle.digest("SHA-256", bytes))
    : (await import("@noble/hashes/sha2.js")).sha256(bytes);
  return { key, base: Array.from(hash, byte => byte.toString(16).padStart(2, "0")).join("") };
}

/** @param value - Untrusted browser/host storage. @returns Detached bounded checkpoint, preserving unsupported data on failure. */
export function readDraftRecord(value: unknown): WhiteboardDraftRecord {
  if (!whiteboardRecord(value) || value.version !== 1 || typeof value.token !== "string" || !value.token || value.token.length > 200
    || typeof value.updatedAt !== "number" || !Number.isSafeInteger(value.updatedAt) || value.updatedAt < 0 || value.updatedAt > 8_640_000_000_000_000
    || typeof value.base !== "string" || !/^[a-f0-9]{64}$/u.test(value.base)) throw new WhiteboardError("draftFormat", "本机草稿格式不受支持，原数据已保留");
  readWhiteboardScene(value.scene);
  const source = JSON.stringify({ version: 1, token: value.token, updatedAt: value.updatedAt, base: value.base, scene: value.scene, view: readBookmark(value.view) });
  if (source.length > whiteboardMaximumBytes || new TextEncoder().encode(source).byteLength > whiteboardMaximumBytes) throw new WhiteboardError("draftTooLarge", "本机草稿超过 16 MB，请导出文件保存");
  return JSON.parse(source) as WhiteboardDraftRecord;
}

/**
 * @param owner - Current tab, if storage is available.
 * @param scope - Identity and accepted revision of the saved page collection.
 * @param view - Write only after a successful save.
 * @returns The same tab's last saved location for this exact baseline.
 */
export function savedPosition(owner: Window | null, scope: DraftIdentity, view?: WhiteboardBookmark): WhiteboardBookmark | undefined {
  const key = "quirekit:whiteboard:view:" + scope.key;
  try {
    if (view) {
      owner?.sessionStorage.setItem(key, JSON.stringify({ base: scope.base, view }));
      return;
    }
    const raw = owner?.sessionStorage.getItem(key);
    if (!raw || raw.length > 4096) return;
    const record: unknown = JSON.parse(raw);
    if (whiteboardRecord(record) && record.base === scope.base) return readBookmark(record.view);
  } catch { /* A disabled or damaged view cache must not prevent opening or saving a drawing. */ }
}
