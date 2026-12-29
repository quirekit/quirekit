import type {
  QuireDocumentCaptureOptions,
  QuireDocumentSelectionReference,
  QuireDocumentSelectionSource
} from "../../../document-sdk/types";
import type { QuireAiManager, QuireAiItemSelectionSource, QuireAiSelectedItems } from "../../types";
import { boundItem, readQuireAiBlockItems } from "./read";

/** @param manager - Editor owning the object facts. @param source - Native IDs. @returns Immutable membership in source order. */
export function captureItems(manager: QuireAiManager, source: QuireAiItemSelectionSource): QuireAiSelectedItems {
  const { pos, ids } = source.read();
  const doc = manager.editor.state.doc;
  const node = pos >= 0 && pos < doc.content.size && ids.length ? doc.nodeAt(pos) : null;
  const selected = new Set(ids);
  const entries = node ? readQuireAiBlockItems(node, manager.registry)?.filter(item => selected.has(item.id)) ?? [] : [];
  return { pos, ids: [...selected], entries };
}

/** @param manager - Document session. @param source - Current inner selection. @returns Live quote without inventing a text selection on the containing atom. */
export function itemReference(manager: QuireAiManager, source: QuireAiItemSelectionSource): QuireDocumentSelectionSource {
  let cached: QuireDocumentSelectionReference | null = null;
  let previous: QuireAiSelectedItems | undefined;
  /** @returns Only the first few labels for the composer. */
  function read() {
    const next = captureItems(manager, source);
    if (
      previous &&
      next.pos === previous.pos &&
      previous.entries.length === next.entries.length &&
      next.entries.every((item, i) => previous!.entries[i] === item)
    )
      return cached;
    previous = next;
    const count = next.entries.length;
    const names = next.entries
      .slice(0, 4)
      .map(item => item.label?.trim() || source.name?.(String(item.properties?.kind ?? item.properties?.type)) || item.id);
    const excerpt = (names.join(" · ") + (count > 4 ? " …" : ""))
      .replace(/\s+/gu, " ")
      .slice(0, 160)
      .replace(/[\uD800-\uDBFF]$/u, "");
    cached = count ? { from: next.pos, to: next.pos + 1, excerpt } : null;
    return cached;
  }
  return {
    read,
    subscribe(listener) {
      let last = read();
      const update = () => {
        const next = read();
        if (next === last) return;
        last = next;
        listener();
      };
      const stop = source.subscribe(update);
      manager.editor.on("update", update);
      return () => {
        stop();
        manager.editor.off("update", update);
      };
    }
  };
}

/** @param selection - Request snapshot. @param options - Attachment policy. @returns Bounded inline facts or the selection read route. */
export function describeItems(selection: QuireAiSelectedItems, options?: QuireDocumentCaptureOptions): string {
  if (!selection.entries.length) return "Nothing is selected.";
  if (options?.selection === "on-demand")
    return "No selection quote is attached. If asked about the selection call document_read with selection:{}.";
  const rows: string[] = [];
  let remaining = 2000;
  for (const entry of selection.entries) {
    const row = JSON.stringify(boundItem(entry));
    if (row.length > remaining) break;
    remaining -= row.length + 1;
    rows.push(row);
  }
  const more = rows.length < selection.entries.length ? " Read all with document_read selection:{}." : "";
  return `Selected items (${selection.entries.length}).${more}\n${rows.join("\n")}`;
}

/** @param selection - Request snapshot. @param offset - First unread object. @returns A bounded page with a selection-relative continuation. */
export function readSelectedItems(selection: QuireAiSelectedItems, offset: number) {
  const items = [];
  let remaining = 23000;
  for (const item of selection.entries.slice(offset, offset + 40)) {
    const row = boundItem(item);
    remaining -= JSON.stringify(row).length + 1;
    if (remaining < 0) break;
    items.push(row);
  }
  const next = offset + items.length;
  const more = next < selection.entries.length;
  const text = items.map(item => JSON.stringify(item)).join("\n");
  return {
    value: { text, items, ...(more ? { nextOffset: next } : {}) },
    summary: !items.length
      ? offset
        ? "The offset is past the captured selection."
        : "Nothing was selected for this request."
      : text + (more ? `\n(continue with selection:{offset:${next}})` : "")
  };
}
