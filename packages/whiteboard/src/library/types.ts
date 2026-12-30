import type { WhiteboardPageInfo, WhiteboardScene, WhiteboardJson } from "../types";

/** File identity stays local. Only user-visible metadata travels in this header. */
export type BookHeader = {
  readonly title: string;
  readonly count: number;
  readonly collection?: Readonly<Record<string, WhiteboardJson>>;
};
/** One standalone original in the order established by the book. */
export type BookPage = {
  readonly info: WhiteboardPageInfo;
  readonly scene: WhiteboardScene;
};
/** A materialized collection for legacy exchanges and small inputs. */
export type WhiteboardBook = Omit<BookHeader, "count"> & { readonly pages: readonly BookPage[] };
/** The loader owns no board state. It may discard the last page before loading the next one. */
export type PagedBook = BookHeader & { readonly load: (index: number) => Promise<BookPage> };
/** Byte chunks may split a scalar, number or record anywhere. */
export type BookInput = Iterable<Uint8Array> | AsyncIterable<Uint8Array>;

/** Only the lifetime check is required from a host's AbortSignal. */
export type BookAccess = { readonly aborted: boolean; throwIfAborted(): void };
/** An immutable object in one book directory. */
export type BookRef = { readonly key: string; readonly bytes: number; readonly check: number };
/** Public page identity remains independent of the version of its ink and images. */
export type Leaf = {
  readonly info: WhiteboardPageInfo;
  readonly stamp: string;
  readonly body: BookRef;
  readonly images: readonly { readonly name: string; readonly ref: BookRef }[];
};
export type BookSnapshot = Omit<BookHeader, "count"> & { readonly pages: readonly Leaf[] };
export type Head = {
  version: 1;
  id: string;
  revision: string;
  updated: number;
  current: BookSnapshot;
  previous?: BookSnapshot;
  draft?: BookSnapshot;
};
export type BookVersion = "current" | "draft" | "previous";
/** A light, detached catalog entry. Revisions are compared on every publication. */
export type WhiteboardBookEntry = {
  id: string;
  revision: string;
  updated: number;
  title: string;
  pages: readonly (WhiteboardPageInfo & { readonly stamp: string })[];
  draft: boolean;
  previous: boolean;
};
/** A page edit changes neither sibling scenes nor the contents of the source image files. */
export type WhiteboardBookEdit = {
  title?: string;
  page?: { id: string; scene: WhiteboardScene };
  append?: BookPage;
  rename?: { id: string; title: string };
};
/** Atomic update of a single book. A missing head is a deletion. */
export type BookUpdate = {
  id: string;
  expected: string | undefined;
  head: string | undefined;
  put: ReadonlyMap<string, string>;
  drop: readonly string[];
};
/** Scoped store. Keep the head and immutable data under separate keys. */
export interface WhiteboardBookStore {
  /** @returns Fresh UUID v4 provided by the host. */
  allocate(): string;
  /** @returns IDs in this workspace only. */
  ids(): Promise<string[]>;
  /** @param id - Local book. @param key - Immutable resource or page, omitted for the head. @returns Exact stored string. */
  get(id: string, key?: string): Promise<string | undefined>;
  /** @param update - New resources and directory, made visible together.
   * @returns False if the expected head no longer matches. Errors must leave the previous book readable. */
  commit(update: BookUpdate): Promise<boolean>;
}
