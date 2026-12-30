import {
  createWhiteboardDocument,
  migrateWhiteboardScene,
  parseWhiteboard,
  whiteboardMaximumBytes,
  whiteboardRecord,
  type WhiteboardLibrary,
  type WhiteboardBookEntry
} from "@quirekit/whiteboard";
import type { FileQuestion } from "./types";
import type { WhiteboardEditor } from "../board/types";
import { exchangeInput } from "../board/files/exchange/scene";
import { validated } from "../board/model/scene";
import { downloadWhiteboardFile } from "../ui/download";
import { v4 as uuid } from "uuid";

/** @param db - Library in the active account. @param choice - Confirmed file action.
 * @param name - Already trimmed file name. @param source - Original drawing.
 * @param current - Active page, read only for recovery. @returns Entry to open, or no entry to return to Files. */
export async function applyFileChoice(
  db: WhiteboardLibrary,
  choice: FileQuestion,
  name: string,
  source: WhiteboardEditor,
  current: () => WhiteboardEditor
): Promise<WhiteboardBookEntry | undefined> {
  const { action, entry } = choice;
  if (action === "new" || action === "snapshot" || action === "rescue") {
    const scene =
      action === "new" ? emptyPage().scene : action === "snapshot" ? await source.getScene() : current().getPage().scene;
    return db.create(migrateWhiteboardScene(name, scene));
  }
  if (!entry) return;
  if (action === "remove") await db.remove(entry);
  if (action === "rename") await db.save(entry, { title: name });
  if (action === "copy") return db.copy(entry, name);
  if (action === "discard") await db.restore(entry, "discard");
  if (action === "previous" || action === "draft") return db.restore(entry, action);
}

/** @param file - Chosen local file. @returns Bounded chunks, also on browsers without an async stream iterator. */
async function* chunks(file: File): AsyncGenerator<Uint8Array> {
  const reader = file.stream().getReader();
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) return;
      yield chunk.value;
    }
  } finally {
    reader.releaseLock();
  }
}

/** @param db - Scoped store. @param file - External, untrusted file. @param owner - Raster import host.
 * @returns A new file, never a replacement of an existing file with the same name. */
export async function importBook(db: WhiteboardLibrary, file: File, owner: Document): Promise<WhiteboardBookEntry> {
  if (/\.qbook$/i.test(file.name)) return db.create(chunks(file));
  if (file.size > whiteboardMaximumBytes) throw new Error("whiteboard-library-too-large");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  const value: unknown = JSON.parse(text);
  if (whiteboardRecord(value) && value.type === "quirekit-whiteboard") {
    const doc = parseWhiteboard(text);
    return db.create(migrateWhiteboardScene(doc.title || file.name, doc.scene));
  }
  const scene = validated(await exchangeInput(owner, text));
  return db.create(migrateWhiteboardScene(file.name.replace(/\.[^.]+$/, "").slice(0, 240) || file.name, scene));
}

/** @param db - Scoped store. @param entry - Saved document. @param owner - Download host. @param signal - Workspace lifetime.
 * @returns Completion once the browser has received every page. */
export async function downloadBook(
  db: WhiteboardLibrary,
  entry: WhiteboardBookEntry,
  owner: Document,
  signal: AbortSignal
): Promise<void> {
  const blobs: Blob[] = [];
  for await (const line of db.export(entry)) blobs.push(new Blob([line]));
  signal.throwIfAborted();
  downloadWhiteboardFile(owner, new Blob(blobs, { type: "application/x-ndjson" }), entry.title + ".qbook");
}

/** @returns An independent page without a nested calendar or file identity. */
export function emptyPage() {
  const id = uuid();
  return { info: { id, title: "" }, scene: createWhiteboardDocument(id).scene };
}

/** @param owner - Host window. @param namespace - Trusted account identity. @returns Bounded device-only activity metadata. */
export function recentFiles(owner: Window, namespace: string) {
  const key = "quirekit.whiteboard.visits.v1:" + namespace;
  const times = new Map<string, number>();
  try {
    const rows: unknown = JSON.parse(owner.localStorage.getItem(key) ?? "[]");
    if (Array.isArray(rows))
      for (const row of rows.slice(-100))
        if (Array.isArray(row) && typeof row[0] === "string" && Number.isSafeInteger(row[1])) times.set(row[0], row[1]);
  } catch {
    /* Private windows can use modification dates. */
  }
  return {
    touch(id: string, remove = false) {
      times.delete(id);
      if (!remove) times.set(id, Date.now());
      try {
        owner.localStorage.setItem(key, JSON.stringify([...times].slice(-100)));
      } catch {
        /* Optional recency only. */
      }
    },
    sorted(list: WhiteboardBookEntry[]) {
      return list
        .map((row) => ({ ...row, updated: Math.max(times.get(row.id) ?? 0, row.updated) }))
        .sort((a, b) => b.updated - a.updated);
    }
  };
}
