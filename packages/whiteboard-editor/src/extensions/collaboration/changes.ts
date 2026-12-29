import { validEntry, withRecords, validated } from "../../plugin";
import type { PageState, Page, Item, Scene } from "../../plugin";
import { joinWhiteboardPages, whiteboardMaximumBytes, whiteboardRecord } from "@quirekit/whiteboard";
import type { Change, Versioned } from "./types";

/** @param entry - Scoped register. @returns Stable key independent of punctuation in user-provided IDs. */
export function key(entry: Change): string {
  return JSON.stringify([entry.page, entry.kind, entry.id]);
}

/** @param before - Previous local state. @param after - One atomic history step. @returns Only changed registers, without camera or selection. */
export function changes(before: PageState, after: PageState): Change[] {
  const result: Change[] = [];
  /** @param page - Page identity. @param kind - Namespace. @param old - Previous value. @param next - Updated value. @param id - Optional resource identity. */
  function add(page: string, kind: Change["kind"], old: unknown, next: unknown, id = ""): void {
    if (old !== next && JSON.stringify(old) !== JSON.stringify(next)) result.push({ page, kind, id, value: next ?? null });
  }
  const previous = new Map(before.pages.map((p) => [p.id, p]));
  add(
    "",
    "order",
    before.pages.map((p) => p.id),
    after.pages.map((p) => p.id)
  );
  for (const page of after.pages) {
    const id = page.id,
      old = previous.get(id);
    previous.delete(id);
    if (page === old) continue;
    const { elements, files, quirekitWorkshop: review, ...rest } = page.scene as Scene;
    const {
      elements: last,
      files: assets,
      quirekitWorkshop: prior,
      ...meta
    } = (old?.scene as Scene | undefined) ?? { elements: [], files: {} as Scene["files"] };
    add(id, "page", old && { title: old.title, scene: meta }, { title: page.title, scene: rest });
    if (review !== prior)
      for (const name of new Set([...Object.keys(prior ?? {}), ...Object.keys(review ?? {})]))
        add(id, "workshop", prior?.[name], review?.[name], name);
    if (last !== elements) {
      add(
        id,
        "stack",
        last.map((e) => e.id),
        elements.map((e) => e.id)
      );
      const items = new Map(last.map((e) => [e.id, e]));
      for (const e of elements) {
        add(id, "item", items.get(e.id), e, e.id);
        items.delete(e.id);
      }
      for (const item of items.values()) add(id, "item", item, null, item.id);
    }
    if (assets !== files)
      for (const f of new Set([...Object.keys(assets), ...Object.keys(files)])) add(id, "file", assets[f], files[f], f);
  }
  for (const id of previous.keys()) result.push({ kind: "page", id: "", page: id, value: null });
  return result;
}

/** @param values - Current members. @param sequence - Last explicit ordering. @returns Concurrent insertions absent from that order use stable ID order. */
function ordered<T>(values: Map<string, T>, sequence: unknown): T[] {
  if (!Array.isArray(sequence) || sequence.length > 10000) throw new Error("order");
  const next: T[] = [];
  for (const id of sequence) {
    const value = values.get(id);
    if (value) {
      next.push(value);
      values.delete(id);
    }
  }
  for (const id of [...values.keys()].sort()) next.push(values.get(id)!);
  return next;
}

/** @param base - Current book or a retained local undo state. @param delta - Winning remote registers. @param versions - Accepted order for concurrent insertion. @returns Rebased state preserving the local active page. */
export function merge(base: PageState, delta: Change[], versions: Map<string, Versioned>): PageState {
  const pages = new Map(base.pages.map((page) => [page.id, page]));
  const grouped = new Map<string, Change[]>();
  for (const change of delta) {
    if (!change.page) continue;
    const group = grouped.get(change.page) ?? [];
    group.push(change);
    grouped.set(change.page, group);
  }
  for (const [id, entries] of grouped) {
    const original = pages.get(id),
      definition = entries.find((e) => e.kind === "page");
    if (definition?.value === null) {
      pages.delete(id);
      continue;
    }
    const shell = definition?.value as Pick<Page, "title" | "scene"> | undefined;
    if (
      shell &&
      (typeof shell.title !== "string" || !whiteboardRecord(shell.scene) || "elements" in shell.scene || "files" in shell.scene || "quirekitWorkshop" in shell.scene)
    )
      throw new Error("malformed page");
    if (!shell && !original) continue;
    const elements = new Map(((original?.scene as Scene | undefined)?.elements ?? []).map((e) => [e.id, e]));
    const files = new Map(Object.entries(original?.scene.files ?? {}));
    const review = new Map(Object.entries(original?.scene.quirekitWorkshop ?? {}));
    for (const entry of entries) {
      if (entry.kind === "item") {
        if (entry.value === null) elements.delete(entry.id);
        else {
          const item = entry.value as Item;
          if (item.id !== entry.id) throw new Error("identity");
          elements.set(entry.id, item);
        }
      } else if (entry.kind === "workshop") {
        if (entry.value === null) review.delete(entry.id);
        else if (validEntry(entry.id,entry.value)) review.set(entry.id,entry.value);
        else throw new Error("discussion");
      } else if (entry.kind === "file") {
        if (entry.value === null) files.delete(entry.id);
        else files.set(entry.id, entry.value as Scene["files"][string]);
      }
    }
    const order = versions.get(key({ page: id, kind: "stack", id: "", value: null }))?.value ?? [...elements.keys()];
    const scene = {
      ...(shell ?? original)!.scene,
      files: Object.fromEntries(files),
      elements: ordered(elements, order)
    } as Scene;
    pages.set(id, { id, title: (shell ?? original)!.title, scene: withRecords(scene, Object.fromEntries(review)) });
  }
  const order = versions.get(key({ page: "", id: "", kind: "order", value: null }))?.value ?? [...pages.keys()];
  const next = ordered(pages, order);
  return {
    pages: next,
    active: Math.max(
      0,
      next.findIndex((p) => p.id === base.pages[base.active]?.id)
    )
  };
}

/** @param state - Complete candidate. Reject oversized documents or invalid external resources before publishing any change. */
export function check(state: PageState): void {
  const source = joinWhiteboardPages(state.pages);
  if (new Blob([JSON.stringify(source)]).size > whiteboardMaximumBytes) throw new Error("capacity");
  validated(source);
}

/** @param known - Current register versions. @param incoming - Untrusted room data. @returns Deterministic winners and a detached candidate version table. */
export function winners(known: Map<string, Versioned>, incoming: Versioned[]) {
  if (!Array.isArray(incoming) || incoming.length > 25000) throw new Error("changes");
  const next = new Map(known),
    accepted = new Map<string, Versioned>();
  for (const change of incoming) {
    if (
      !Number.isSafeInteger(change.clock) ||
      change.clock < 0 ||
      change.clock >= Number.MAX_SAFE_INTEGER - 1 ||
      typeof change.actor !== "string" ||
      typeof change.id !== "string" ||
      typeof change.page !== "string" ||
      !["page", "order", "stack", "item", "file", "workshop"].includes(change.kind) ||
      !change.page !== (change.kind === "order")
    )
      throw new Error("change");
    if (change.kind === "workshop" && change.value !== null && !validEntry(change.id, change.value)) throw new Error("discussion");
    const resource = change.kind === "item" || change.kind === "file" || change.kind === "workshop";
    if (resource !== !!change.id || !Object.hasOwn(change, "value")) throw new Error("register");
    if (
      (change.kind === "stack" || change.kind === "order") &&
      (!Array.isArray(change.value) ||
        change.value.some((id) => typeof id !== "string") ||
        new Set(change.value).size !== change.value.length)
    )
      throw new Error("order");
    const id = key(change),
      previous = next.get(id);
    if (previous && (previous.clock > change.clock || (previous.clock === change.clock && previous.actor >= change.actor)))
      continue;
    next.set(id, change);
    accepted.set(id, change);
  }
  return { next, delta: [...accepted.values()] };
}
