import type { AiChatEvidence, AiChatAttachment, AiChatAttachmentOptions } from "@quirekit/ai-chat/session";
import type { QuireAiReferenceLibrary, QuireAiReferenceQuery } from "@quirekit/ai-runtime";
import { parts, readReference } from "../references";
import { analyzeCells, tabular } from "./numbers";
import { searchLibrary } from "./search";

/**
 * @param files - Explicit files first, then eligible conversation references.
 * @param vision - Current model supports page pictures.
 * @param rank - Optional host-provided local semantic ranking.
 * @param report - Verified source anchors, local to this reply.
 * @returns A read-only library with per-turn coverage. No authority survives a model or conversation switch.
 */
export function referenceLibrary(files: readonly AiChatAttachment[], vision = false, rank?: AiChatAttachmentOptions["rank"],
  report?: (source: AiChatEvidence) => void): QuireAiReferenceLibrary {
  const complete = new Set<string>();
  const pending = new Map<string, Set<number>>();
  /** @param file - File number. @param location - Tool evidence without file metadata. */
  function source(file: number, location: Omit<AiChatEvidence, "fileId" | "name">): void {
    if (!report) return;
    const item = files[file - 1]!;
    const sections = parts(item);
    const missing: number[] = [];
    let read = 0;
    for (let i = 1; i <= sections.length; i++) {
      if (complete.has(file + "/" + i)) read++;
      else if (missing.length < 12) missing.push(i);
    }
    report({ fileId: item.id, name: item.name, ...location, complete: read, total: sections.length, missing });
  }
  /** @param excerpt - Successful, non-filtered body read. Count a part only after every line has been delivered. */
  function record(excerpt: { file: number; part: number; from: number; totalLines: number; data: string[] }): void {
    const key = excerpt.file + "/" + excerpt.part;
    if (!excerpt.data.length || !parts(files[excerpt.file - 1]!)[excerpt.part - 1]!.text.trim()) return;
    if (complete.has(key)) {
      source(excerpt.file, { kind: "body", part: excerpt.part, from: excerpt.from, to: excerpt.from + excerpt.data.length - 1 });
      return;
    }
    const seen = pending.get(key) ?? new Set<number>();
    excerpt.data.forEach((_, offset) => seen.add(excerpt.from + offset));
    if (seen.size === excerpt.totalLines) { complete.add(key); pending.delete(key); }
    else pending.set(key, seen);
    source(excerpt.file, { kind: "body", part: excerpt.part, from: excerpt.from, to: excerpt.from + excerpt.data.length - 1 });
  }

  /** @param query - Validated one-based read. @returns Index, excerpt or ordered bounded batch with independent continuations. */
  function read(query: QuireAiReferenceQuery): string {
    if (query.parts === undefined) {
      const result = readReference(files, query);
      if (query.range) source(query.file, { kind: "range", range: query.range, part: query.part ?? 1 });
      else if (query.part) record(JSON.parse(result));
      else source(query.file, { kind: "index", part: query.from ?? 1 });
      return result;
    }
    const batch = query.parts;
    if (query.part !== undefined || query.range !== undefined || !Array.isArray(batch) || !batch.length || batch.length > 8 ||
      new Set(batch).size !== batch.length || batch.some(value => !Number.isSafeInteger(value) || value < 1)) {
      throw new Error("Choose 1–8 distinct parts without part or range.");
    }
    // Validate the entire batch before any partial result can advance coverage.
    const results = batch.map(part => JSON.parse(readReference(files, { ...query, part }, Math.floor(8000 / batch.length))));
    results.forEach(record);
    return JSON.stringify({ results });
  }

  return {
    read,
    list: () => JSON.stringify(files.flatMap((item, index) => {
      if (item.kind === "image") return [];
      const all = parts(item);
      const unseen = all.flatMap((_, i) => complete.has((index + 1) + "/" + (i + 1)) ? [] : [i + 1]);
      return [{ file: index + 1, name: item.name.slice(0, 120), parts: all.length, read: all.length - unseen.length,
        ...(unseen.length && { unread: unseen.slice(0, 12) }), ...(vision && item.renderPages && { look: true }),
        ...(item.visualOnly && { noText: true }) }];
    })),
    async search(query, signal) {
      const result = await searchLibrary(files, query, signal, rank);
      if (report) for (const hit of JSON.parse(result).hits) source(hit.file, { kind: "match", part: hit.part, from: hit.line, to: hit.line });
      return result;
    },
    ...(files.some(tabular) && { analyze: query => {
      const result = analyzeCells(files, query);
      source(query.file, { kind: "range", part: query.part ?? 1, range: query.range });
      return result;
    } })
  };
}
