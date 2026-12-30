/** Exact identity inside one page. */
export type SearchReference = { id: string; version: number; nonce: number };
/** Evidence from a local note or a visible object. */
export type SearchText = { text: string; items: readonly SearchReference[] };
export type SearchRow = SearchText & {
  origin: "text" | "linked" | "note" | "ink" | "corrected";
  /** Bounded PNG made solely from the verified handwriting. */
  preview?: string;
};
export type SearchPage = {
  id: string;
  stamp: string;
  notes: string;
  rows: readonly SearchRow[];
  /** Still contains handwriting which has never been transcribed. */
  pending: boolean;
};
export type BookSearchIndex = {
  id: string;
  token: string;
  mode: "local" | "auto" | "paused";
  pages: readonly SearchPage[];
};
/** Scope is always constructed locally, never chosen by a remote reader. */
export type SearchPlan = { page: SearchPage; pending: readonly SearchReference[] };
export type InkReading = { text: string; sources: readonly number[] };
export type BookSearchHit = SearchRow & {
  book: string;
  page: string;
  index: number;
  stamp: string;
  row: number;
  token: string;
  excerpt: string;
};
