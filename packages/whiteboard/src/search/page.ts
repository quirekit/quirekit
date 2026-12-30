import { whiteboardRecord } from "../validation";
import type { WhiteboardScene } from "../types";
import type { InkReading, SearchPage, SearchPlan, SearchReference, SearchRow, SearchText } from "./types";

/** @param object - Object in the saved scene. @returns Identity for exact source checks. */
function revision(object: WhiteboardScene["elements"][number]): SearchReference {
  return { id: String(object.id), version: Number(object.version ?? 0), nonce: Number(object.versionNonce ?? 0) };
}

/** @param items - Ordered citations, including any untrusted linked text.
 * @param live - Visible objects of this particular page. @returns A verified, unique source. */
function valid(items: readonly SearchReference[], live: Map<string, SearchReference>): boolean {
  if (!items.length || items.length > live.size) return false;
  const seen = new Set<string>();
  for (const item of items) {
    const actual = live.get(item?.id);
    if (
      !actual ||
      seen.has(item.id) ||
      !Number.isSafeInteger(item.version) ||
      !Number.isSafeInteger(item.nonce) ||
      item.version !== actual.version ||
      item.nonce !== actual.nonce
    )
      return false;
    seen.add(item.id);
  }
  return true;
}

/** @param info - Immutable library page.
 * @param scene - Saved page. @param previous - Earlier readings belonging to this file and page.
 * @param notes - Local citations in descending precedence, with human corrections first.
 * @param revisionKey - Signature of the corresponding private note revisions.
 * @returns Local matches and only the ink still requiring an authorized reading. */
export function prepareSearchPage(
  info: { id: string; stamp: string },
  scene: WhiteboardScene,
  previous: SearchPage | undefined,
  notes: readonly SearchText[],
  revisionKey: string
): SearchPlan {
  const visible = scene.elements.filter((item) => !item.isDeleted);
  const live = new Map(visible.map((item) => [String(item.id), revision(item)]));
  const rows: SearchRow[] = [],
    used = new Set<string>();
  /** @param row - Candidate with references entirely inside this page. */
  function keep(row: SearchRow): void {
    if (!row.text.trim() || !valid(row.items, live)) return;
    rows.push(row);
    for (const item of row.items) used.add(item.id);
  }
  const old = previous?.id === info.id ? previous.rows : [];
  for (const row of old) if (row.origin === "corrected") keep(row);
  for (const note of notes) if (!note.items.some((i) => used.has(i?.id))) keep({ ...note, origin: "note" });
  for (const item of visible) {
    if (item.type !== "text") continue;
    const text = typeof item.originalText === "string" ? item.originalText : item.text;
    if (typeof text !== "string" || !text.trim()) continue;
    const source = whiteboardRecord(item.customData) ? item.customData.quirekitSource : undefined;
    if (whiteboardRecord(source) && source.version === 1 && Array.isArray(source.items)) {
      const items = source.items as SearchReference[];
      if (!items.some((i) => used.has(i?.id) || i?.id === item.id)) keep({ text, items, origin: "linked" });
    } else if (!used.has(String(item.id))) keep({ text, items: [revision(item)], origin: "text" });
  }
  // A partial line is stale as a whole. Preserve unrelated lines, even after an edit to another object.
  for (const row of old) if (row.origin === "ink" && !row.items.some((i) => used.has(i.id))) keep(row);
  const pending = visible.filter((o) => o.type === "freedraw" && !used.has(String(o.id))).map(revision);
  return { page: { id: info.id, stamp: info.stamp, notes: revisionKey, rows, pending: pending.length > 0 }, pending };
}

/** @param plan - Immutable local source. @param blocks - One-based citations in the approved handwriting only.
 * @returns A completed page. Invalid citations reject the full result. */
export function acceptInkReading(plan: SearchPlan, blocks: readonly InkReading[]): SearchPage {
  // A successful automatic reading has exactly one citation per submitted stroke across all lines.
  const covered = new Set<number>();
  const rows = blocks.map(({ text, sources }): SearchRow => {
    if (!text.trim() || !sources.length || sources.length > plan.pending.length) throw Error("invalid-ink-reading");
    const items = sources.map((n) => {
      const ref = plan.pending[n - 1];
      if (!Number.isSafeInteger(n) || !ref || covered.has(n)) throw Error("invalid-ink-source");
      covered.add(n);
      return ref;
    });
    return { origin: "ink", text, items };
  });
  if (covered.size !== plan.pending.length) throw Error("incomplete-ink-reading");
  return { ...plan.page, rows: [...plan.page.rows, ...rows], pending: false };
}
